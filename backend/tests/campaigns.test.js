const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const app = require('../app');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const Lead = require('../models/Lead');
const User = require('../models/User');
const contactLeadService = require('../services/contactLeadService');
const service = require('../services/campaignService');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

function query(value) {
  const result = {
    sort() { return result; },
    skip() { return result; },
    limit() { return result; },
    populate() { return result; },
    lean() { return Promise.resolve(value); },
  };
  return result;
}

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

function campaignInput(overrides = {}) {
  return {
    campaignName: 'West India Growth',
    description: 'Reach manufacturing accounts.',
    targetIndustry: 'Manufacturing',
    targetLocation: 'Pune',
    targetCompanySizes: ['Small', 'Medium'],
    minimumIntentScore: 40,
    conversionTarget: 5,
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    status: 'Active',
    ...overrides,
  };
}

function createCampaignRecord(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    ...campaignInput(),
    isArchived: false,
    ...overrides,
  };
}

async function request(baseUrl, path, { method = 'GET', user, body } = {}) {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${createToken(user)}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Campaign module', () => {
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

  it('validates campaign inputs and rejects client-supplied metrics', () => {
    assert.throws(() => service.validateCampaignInput(campaignInput({ minimumIntentScore: 101 })), /0 to 100/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ endDate: '2025-12-31' })), /on or after/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ startDate: '2026-02-31' })), /valid calendar date/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ status: 'Paused' })), /Invalid|status must be/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ targetCompanySizes: ['Small', 'Small'] })), /cannot contain duplicates/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ conversionCount: 99 })), /Unsupported campaign field/);
    assert.throws(() => service.validateCampaignInput(campaignInput({ conversionTarget: 1.5 })), /whole number/);
    assert.throws(() => service.validateTargetCompanyInput({ companyId: '507f1f77bcf86cd799439011', enquiryCount: 9 }), /Unsupported target company field/);
    assert.equal(service.validateCampaignInput(campaignInput()).campaignName, 'West India Growth');
  });

  it('excludes archived campaigns from the normal list and validates filters', () => {
    assert.deepEqual(service.validateListQuery({ status: 'Active' }).filter, {
      isArchived: false,
      status: 'Active',
    });
    assert.throws(() => service.validateListQuery({ archived: 'true' }), /Unsupported query parameter/);
    assert.throws(() => service.validateListQuery({ status: 'Paused' }), /Invalid campaign status/);
  });

  it('matches campaign audience criteria against active company records', () => {
    const campaign = createCampaignRecord();
    const eligible = {
      industry: 'manufacturing',
      location: 'PUNE',
      companySize: 'Medium',
      intentScore: 40,
      isArchived: false,
    };
    assert.equal(service.isCompanyEligible(eligible, campaign), true);
    assert.equal(service.isCompanyEligible({ ...eligible, intentScore: 39 }, campaign), false);
    assert.equal(service.isCompanyEligible({ ...eligible, companySize: 'Large' }, campaign), false);
    assert.equal(service.isCompanyEligible({ ...eligible, isArchived: true }, campaign), false);
  });

  it('lets Marketing Managers create campaigns and assigns the creator server-side', async (t) => {
    const manager = createUser('Marketing Manager');
    const campaign = createCampaignRecord({ createdBy: manager._id });
    let created;
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));
    t.mock.method(Campaign, 'create', async (data) => {
      created = data;
      return { _id: campaign._id };
    });
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(CampaignAccount, 'find', () => query([]));
    t.mock.method(CampaignAccount, 'aggregate', async () => []);
    t.mock.method(Lead, 'aggregate', async () => []);

    const response = await request(baseUrl, '/api/campaigns', {
      method: 'POST',
      user: manager,
      body: campaignInput(),
    });
    const result = await response.json();

    assert.equal(response.status, 201);
    assert.equal(String(created.createdBy), String(manager._id));
    assert.equal(Object.hasOwn(created, 'conversionCount'), false);
    assert.equal(result.data.campaign.campaignName, campaign.campaignName);
  });

  it('updates validated campaign fields and returns freshly derived counts', async (t) => {
    const manager = createUser('Marketing Manager');
    const campaign = createCampaignRecord();
    const updated = { ...campaign, status: 'Completed' };
    const update = t.mock.method(Campaign, 'findOneAndUpdate', () => query(updated));
    t.mock.method(Campaign, 'findOne', () => query(updated));
    t.mock.method(CampaignAccount, 'find', () => query([]));
    t.mock.method(CampaignAccount, 'aggregate', async () => []);
    t.mock.method(Lead, 'aggregate', async () => []);

    const result = await service.updateCampaign(
      String(campaign._id),
      { status: 'Completed' },
      manager
    );

    assert.equal(result.status, 'Completed');
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { status: 'Completed' } });
    assert.equal(result.enquiryCount, 0);
    assert.equal(result.conversionCount, 0);
  });

  it('forbids Sales Managers from creating or editing campaigns', async (t) => {
    const manager = createUser('Sales Manager');
    const create = t.mock.method(Campaign, 'create', async () => {
      throw new Error('Forbidden campaign creation reached the database.');
    });
    const update = t.mock.method(Campaign, 'findOneAndUpdate', async () => {
      throw new Error('Forbidden campaign update reached the database.');
    });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));

    const createResponse = await request(baseUrl, '/api/campaigns', {
      method: 'POST',
      user: manager,
      body: campaignInput(),
    });
    const updateResponse = await request(baseUrl, `/api/campaigns/${new mongoose.Types.ObjectId()}`, {
      method: 'PATCH',
      user: manager,
      body: { status: 'Completed' },
    });

    assert.equal(createResponse.status, 403);
    assert.equal(updateResponse.status, 403);
    assert.equal(create.mock.callCount(), 0);
    assert.equal(update.mock.callCount(), 0);
  });

  it('allows Sales Managers to view active campaigns', async (t) => {
    const manager = createUser('Sales Manager');
    let queryFilter;
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));
    t.mock.method(Campaign, 'find', (filter) => {
      queryFilter = filter;
      return query([]);
    });
    t.mock.method(Campaign, 'countDocuments', async () => 0);
    t.mock.method(CampaignAccount, 'aggregate', async () => []);
    t.mock.method(Lead, 'aggregate', async () => []);

    const response = await request(baseUrl, '/api/campaigns', { user: manager });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(queryFilter, { isArchived: false });
    assert.deepEqual(result.data.campaigns, []);
  });

  it('rejects duplicate campaign-company associations', async (t) => {
    const manager = createUser('Sales Manager');
    const campaign = createCampaignRecord();
    const company = {
      _id: new mongoose.Types.ObjectId(),
      industry: 'Manufacturing',
      location: 'Pune',
      companySize: 'Small',
      intentScore: 80,
      isArchived: false,
    };
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(Company, 'findOne', () => query(company));
    t.mock.method(CampaignAccount, 'exists', async () => ({ _id: new mongoose.Types.ObjectId() }));
    const create = t.mock.method(CampaignAccount, 'create', async () => {
      throw new Error('Duplicate association must be rejected before insertion.');
    });

    await assert.rejects(
      () => service.addTargetCompany(String(campaign._id), { companyId: String(company._id) }, manager),
      (error) => error.status === 409 && /already targeted/.test(error.message)
    );
    assert.equal(create.mock.callCount(), 0);
  });

  it('allows Sales Managers to target eligible companies and derives metrics from linked leads', async (t) => {
    const manager = createUser('Sales Manager');
    const campaign = createCampaignRecord();
    const company = {
      _id: new mongoose.Types.ObjectId(),
      companyName: 'Pune Manufacturing',
      industry: 'Manufacturing',
      location: 'Pune',
      companySize: 'Small',
      intentScore: 62,
      isArchived: false,
    };
    let association;
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(Company, 'findOne', () => query(company));
    t.mock.method(CampaignAccount, 'exists', async () => null);
    t.mock.method(CampaignAccount, 'create', async (data) => {
      association = data;
      return { _id: new mongoose.Types.ObjectId(), ...data };
    });
    t.mock.method(CampaignAccount, 'find', () => query([{
      _id: new mongoose.Types.ObjectId(),
      company,
      campaign: campaign._id,
    }]));
    t.mock.method(CampaignAccount, 'aggregate', async () => [{
      _id: campaign._id,
      targetedCompanyCount: 1,
    }]);
    t.mock.method(Lead, 'aggregate', async (pipeline) => {
      assert.deepEqual(pipeline[0].$match, { campaign: { $in: [campaign._id] } });
      return [{
        _id: campaign._id,
        enquiryCount: 3,
        conversionCount: 1,
      }];
    });

    const response = await request(baseUrl, `/api/campaigns/${campaign._id}/companies`, {
      method: 'POST',
      user: manager,
      body: { companyId: String(company._id) },
    });
    const payload = await response.json();
    const result = payload.data.campaign;

    assert.equal(response.status, 201);
    assert.equal(String(association.addedBy), String(manager._id));
    assert.equal(result.targetedCompanyCount, 1);
    assert.equal(result.enquiryCount, 3);
    assert.equal(result.conversionCount, 1);
    assert.ok(Math.abs(result.conversionRate - (100 / 3)) < 1e-10);
    assert.equal(result.targetCompanies.length, 1);
  });

  it('rejects companies that do not meet campaign targeting rules', async (t) => {
    const manager = createUser('Admin');
    const campaign = createCampaignRecord();
    const company = {
      _id: new mongoose.Types.ObjectId(),
      industry: 'Retail',
      location: 'Pune',
      companySize: 'Small',
      intentScore: 80,
      isArchived: false,
    };
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(Company, 'findOne', () => query(company));
    const create = t.mock.method(CampaignAccount, 'create', async () => {
      throw new Error('Ineligible company must not be added.');
    });

    await assert.rejects(
      () => service.addTargetCompany(String(campaign._id), { companyId: String(company._id) }, manager),
      (error) => error.status === 400 && /targeting criteria/.test(error.message)
    );
    assert.equal(create.mock.callCount(), 0);
  });

  it('prevents targeting criteria edits from invalidating existing target companies', async (t) => {
    const manager = createUser('Marketing Manager');
    const campaign = createCampaignRecord();
    const targetCompany = {
      industry: 'Manufacturing',
      location: 'Pune',
      companySize: 'Small',
      intentScore: 60,
      isArchived: false,
    };
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(CampaignAccount, 'find', () => query([{ company: targetCompany }]));
    const update = t.mock.method(Campaign, 'findOneAndUpdate', async () => {
      throw new Error('Invalid targeting update must not reach the database.');
    });

    await assert.rejects(
      () => service.updateCampaign(String(campaign._id), { targetIndustry: 'Retail' }, manager),
      (error) => error.status === 409 && /Remove companies/.test(error.message)
    );
    assert.equal(update.mock.callCount(), 0);
  });

  it('allows only campaign managers to archive and excludes archived records from lists', async (t) => {
    const manager = createUser('Admin');
    const campaign = createCampaignRecord();
    const update = t.mock.method(Campaign, 'findOneAndUpdate', () => query({
      ...campaign,
      isArchived: true,
    }));

    const archived = await service.archiveCampaign(String(campaign._id), manager);

    assert.equal(archived.isArchived, true);
    assert.deepEqual(update.mock.calls[0].arguments[0], {
      _id: String(campaign._id),
      isArchived: false,
    });
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { isArchived: true } });
  });

  it('supports campaign attribution for leads so campaign outcomes come from linked leads', async (t) => {
    const manager = createUser('Sales Manager');
    const campaign = createCampaignRecord();
    const companyId = new mongoose.Types.ObjectId();
    const leadId = new mongoose.Types.ObjectId();
    const company = { _id: companyId, assignedTo: null, isArchived: false };
    let createdLead;
    t.mock.method(Company, 'findOne', () => query(company));
    t.mock.method(Campaign, 'findOne', () => query(campaign));
    t.mock.method(Lead, 'create', async (data) => {
      createdLead = data;
      return { _id: leadId };
    });
    t.mock.method(Lead, 'findById', () => query({
      _id: leadId,
      title: 'Campaign enquiry',
      company: { _id: companyId, isArchived: false },
      campaign: { _id: campaign._id, campaignName: campaign.campaignName },
      status: 'New',
      assignedTo: null,
    }));

    await contactLeadService.createLead({
      title: 'Campaign enquiry',
      company: String(companyId),
      campaign: String(campaign._id),
    }, manager);

    assert.equal(String(createdLead.campaign), String(campaign._id));
  });

  it('prevents Sales Representatives from assigning a lead to a campaign', async (t) => {
    const representative = createUser('Sales Representative');
    const companyId = new mongoose.Types.ObjectId();
    const campaignId = new mongoose.Types.ObjectId();
    t.mock.method(Company, 'findOne', () => query({
      _id: companyId,
      assignedTo: representative._id,
      isArchived: false,
    }));
    const campaignLookup = t.mock.method(Campaign, 'findOne', () => query({ _id: campaignId }));
    const create = t.mock.method(Lead, 'create', async () => {
      throw new Error('Forbidden campaign attribution must not create a lead.');
    });

    await assert.rejects(
      () => contactLeadService.createLead({
        title: 'Campaign enquiry',
        company: String(companyId),
        campaign: String(campaignId),
      }, representative),
      (error) => error.status === 403 && /cannot assign leads to campaigns/.test(error.message)
    );
    assert.equal(campaignLookup.mock.callCount(), 0);
    assert.equal(create.mock.callCount(), 0);
  });
});
