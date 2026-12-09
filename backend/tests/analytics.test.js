const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const app = require('../app');
const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const User = require('../models/User');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

function createUser(role) {
  return {
    _id: new mongoose.Types.ObjectId(),
    role,
    isActive: true,
  };
}

function createToken(user) {
  return jwt.sign({ sub: String(user._id) }, TEST_SECRET, {
    algorithm: 'HS256',
    expiresIn: '15m',
  });
}

async function request(baseUrl, user) {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${createToken(user)}`;
  return fetch(`${baseUrl}/api/analytics/dashboard`, { headers });
}

describe('Dashboard analytics API', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  it('requires authentication before running analytics aggregations', async (t) => {
    const aggregate = t.mock.method(Company, 'aggregate', async () => {
      throw new Error('Unauthenticated dashboard requests must not query analytics.');
    });

    const response = await request(baseUrl);

    assert.equal(response.status, 401);
    assert.equal(aggregate.mock.callCount(), 0);
  });

  it('returns live metric shapes from aggregations and excludes archived data', async (t) => {
    const admin = createUser('Admin');
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(admin._id) ? admin : null
    ));
    const companyAggregate = t.mock.method(Company, 'aggregate', async () => [{
      totals: [{ activeCompanies: 3 }],
      intentDistribution: [
        { _id: 'Low Intent', count: 1 },
        { _id: 'Medium Intent', count: 1 },
        { _id: 'High Intent', count: 1 },
      ],
      highIntentCompanies: [{
        _id: new mongoose.Types.ObjectId(),
        companyName: 'Aurum Works',
        industry: 'Manufacturing',
        location: 'Jaipur',
        intentScore: 80,
        intentClassification: 'High Intent',
      }],
    }]);
    const contactAggregate = t.mock.method(Contact, 'aggregate', async () => [{ totalContacts: 4 }]);
    const leadAggregate = t.mock.method(Lead, 'aggregate', async () => [{
      totals: [{ totalLeads: 5, convertedLeads: 1, openPipelineValue: 125000 }],
      statusDistribution: [{ _id: 'New', count: 2 }, { _id: 'Converted', count: 1 }],
    }]);
    const activityPipelines = [];
    t.mock.method(Activity, 'aggregate', async (pipeline) => {
      activityPipelines.push(pipeline);
      if (pipeline[0].$match.timestamp) {
        return [{ _id: new Date().toISOString().slice(0, 10), count: 2 }];
      }
      return [{
        _id: new mongoose.Types.ObjectId(),
        eventType: 'PRICING_PAGE_VISIT',
        visitedPage: '/pricing',
        timestamp: new Date(),
        company: { _id: new mongoose.Types.ObjectId(), companyName: 'Aurum Works' },
      }];
    });
    const campaignAggregate = t.mock.method(Campaign, 'aggregate', async () => [{
      activeCampaigns: [{ count: 2 }],
      performance: [{
        campaignId: new mongoose.Types.ObjectId(),
        campaignName: 'Manufacturing Growth',
        status: 'Active',
        conversionTarget: 3,
        enquiryCount: 4,
        conversionCount: 1,
        conversionRate: 25,
      }],
    }]);

    const response = await request(baseUrl, admin);
    const payload = await response.json();
    const dashboard = payload.data.dashboard;

    assert.equal(response.status, 200);
    assert.deepEqual(dashboard.metrics, {
      activeCompanies: 3,
      highIntentCompanies: 1,
      mediumIntentCompanies: 1,
      lowIntentCompanies: 1,
      totalContacts: 4,
      totalLeads: 5,
      openPipelineValue: 125000,
      convertedLeads: 1,
      conversionRate: 20,
      activeCampaigns: 2,
    });
    assert.equal(dashboard.activityTrend.length, 30);
    assert.equal(dashboard.activityTrend.at(-1).eventCount, 2);
    assert.deepEqual(dashboard.leadStatusDistribution[0], { status: 'New', count: 2 });
    assert.equal(dashboard.campaignPerformance[0].enquiryCount, 4);
    assert.equal(dashboard.recentActivity[0].company.companyName, 'Aurum Works');

    const companyPipeline = companyAggregate.mock.calls[0].arguments[0];
    assert.equal(companyPipeline[0].$match.isArchived, false);
    assert.deepEqual(companyPipeline[0].$match.status, { $in: ['Prospect', 'Customer'] });
    assert.equal(contactAggregate.mock.calls[0].arguments[0][2].$match['companyRecord.isArchived'], false);
    assert.equal(leadAggregate.mock.calls[0].arguments[0][3].$match['companyRecord.isArchived'], false);
    assert.equal(activityPipelines.length, 2);
    assert.ok(activityPipelines.every((pipeline) => (
      pipeline[3].$match['companyRecord.isArchived'] === false
    )));
    assert.equal(campaignAggregate.mock.calls[0].arguments[0][0].$match.isArchived, false);
    const campaignLookup = campaignAggregate.mock.calls[0].arguments[0][1].$facet.performance[2].$lookup;
    assert.equal(campaignLookup.from, Lead.collection.name);
    assert.ok(campaignLookup.pipeline.some((stage) => stage.$group?.enquiryCount));
    assert.ok(campaignLookup.pipeline.some((stage) => stage.$match?.['companyRecord.isArchived'] === false));
  });

  it('scopes Sales Representative aggregates to assigned companies and leads', async (t) => {
    const representative = createUser('Sales Representative');
    let companyPipeline;
    let contactPipeline;
    let leadPipeline;
    const activityPipelines = [];

    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(representative._id) ? representative : null
    ));
    t.mock.method(Company, 'aggregate', async (pipeline) => {
      companyPipeline = pipeline;
      return [{ totals: [{ activeCompanies: 1 }], intentDistribution: [], highIntentCompanies: [] }];
    });
    t.mock.method(Contact, 'aggregate', async (pipeline) => {
      contactPipeline = pipeline;
      return [{ totalContacts: 2 }];
    });
    t.mock.method(Lead, 'aggregate', async (pipeline) => {
      leadPipeline = pipeline;
      return [{ totals: [{ totalLeads: 1, convertedLeads: 0, openPipelineValue: 4000 }], statusDistribution: [] }];
    });
    t.mock.method(Activity, 'aggregate', async (pipeline) => {
      activityPipelines.push(pipeline);
      return [];
    });
    const campaignAggregate = t.mock.method(Campaign, 'aggregate', async () => {
      throw new Error('Sales Representatives must not query campaign analytics.');
    });

    const response = await request(baseUrl, representative);
    const dashboard = (await response.json()).data.dashboard;

    assert.equal(response.status, 200);
    assert.equal(dashboard.availability.campaignAnalytics, false);
    assert.equal(dashboard.metrics.activeCampaigns, null);
    assert.equal(dashboard.campaignPerformance, null);
    assert.equal(String(companyPipeline[0].$match.assignedTo), String(representative._id));
    assert.equal(String(contactPipeline[2].$match['companyRecord.assignedTo']), String(representative._id));
    assert.equal(String(leadPipeline[0].$match.assignedTo), String(representative._id));
    assert.equal(String(leadPipeline[3].$match['companyRecord.assignedTo']), String(representative._id));
    assert.equal(activityPipelines.length, 2);
    assert.ok(activityPipelines.every((pipeline) => (
      String(pipeline[3].$match['companyRecord.assignedTo']) === String(representative._id)
    )));
    assert.equal(campaignAggregate.mock.callCount(), 0);
  });

  it('does not expose general lead analytics to Marketing Managers', async (t) => {
    const marketingManager = createUser('Marketing Manager');
    const leadAggregate = t.mock.method(Lead, 'aggregate', async () => {
      throw new Error('Marketing Managers must not query general lead analytics.');
    });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(marketingManager._id) ? marketingManager : null
    ));
    t.mock.method(Company, 'aggregate', async () => [{
      totals: [{ activeCompanies: 1 }],
      intentDistribution: [{ _id: 'Low Intent', count: 1 }],
      highIntentCompanies: [],
    }]);
    t.mock.method(Contact, 'aggregate', async () => [{ totalContacts: 0 }]);
    t.mock.method(Activity, 'aggregate', async () => []);
    t.mock.method(Campaign, 'aggregate', async () => [{
      activeCampaigns: [{ count: 1 }],
      performance: [],
    }]);

    const response = await request(baseUrl, marketingManager);
    const dashboard = (await response.json()).data.dashboard;

    assert.equal(response.status, 200);
    assert.equal(dashboard.availability.leadAnalytics, false);
    assert.equal(dashboard.metrics.totalLeads, null);
    assert.equal(dashboard.metrics.openPipelineValue, null);
    assert.equal(dashboard.leadStatusDistribution, null);
    assert.equal(dashboard.availability.campaignAnalytics, true);
    assert.equal(dashboard.metrics.activeCampaigns, 1);
    assert.equal(leadAggregate.mock.callCount(), 0);
  });
});
