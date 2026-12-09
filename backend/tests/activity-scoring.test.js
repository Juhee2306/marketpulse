const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const Activity = require('../models/Activity');
const Company = require('../models/Company');
const User = require('../models/User');
const app = require('../app');
const service = require('../services/activityService');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

function query(value) {
  const result = {
    populate() { return result; },
    select() { return result; },
    sort() { return result; },
    limit() { return result; },
    lean() { return Promise.resolve(value); },
  };
  return result;
}

function hasIndex(schema, expected) {
  return schema.indexes().some(([spec]) => (
    Object.entries(expected).every(([key, value]) => spec[key] === value)
  ));
}

describe('Buying intent scoring', () => {
  it('uses the exact activity points and classification boundaries', () => {
    assert.deepEqual(service.EVENT_POINTS, {
      HOMEPAGE_VISIT: 5,
      PRODUCT_PAGE_VISIT: 10,
      PRICING_PAGE_VISIT: 20,
      BROCHURE_DOWNLOAD: 15,
      CONTACT_FORM_SUBMISSION: 30,
    });
    assert.equal(service.REPEAT_VISIT_POINTS, 10);
    assert.equal(service.classifyIntentScore(0), 'Low Intent');
    assert.equal(service.classifyIntentScore(39), 'Low Intent');
    assert.equal(service.classifyIntentScore(40), 'Medium Intent');
    assert.equal(service.classifyIntentScore(69), 'Medium Intent');
    assert.equal(service.classifyIntentScore(70), 'High Intent');
    assert.equal(service.classifyIntentScore(100), 'High Intent');
  });

  it('caps scores at 100 and updates score and classification together', async (t) => {
    const companyId = new mongoose.Types.ObjectId();
    let updatedFields;
    const current = { _id: companyId, isArchived: false, intentScore: 95, intentClassification: 'High Intent' };
    t.mock.method(Company, 'findOne', () => query(current));
    t.mock.method(Company, 'findOneAndUpdate', (filter, update) => {
      updatedFields = update.$set;
      return query({ ...current, ...updatedFields });
    });

    const company = await service.applyScorePoints(companyId, 30);

    assert.equal(updatedFields.intentScore, 100);
    assert.equal(updatedFields.intentClassification, 'High Intent');
    assert.equal(company.intentScore, 100);
  });

  it('adds a repeat bonus for distinct sessions once within the 30-day window', async (t) => {
    const companyId = new mongoose.Types.ObjectId();
    const user = { _id: new mongoose.Types.ObjectId(), role: 'Admin' };
    const priorTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const currentCompany = {
      _id: companyId,
      companyName: 'Aurum',
      isArchived: false,
      intentScore: 5,
      intentClassification: 'Low Intent',
      lastRepeatVisitBonusAt: null,
    };
    const records = [{
      eventId: 'earlier-event',
      company: companyId,
      sessionId: 'session-one',
      timestamp: priorTime,
      scorePoints: 5,
    }];
    const capturedActivityUpdates = [];

    t.mock.method(Company, 'findById', () => query(currentCompany));
    t.mock.method(Company, 'findOne', () => query(currentCompany));
    t.mock.method(Company, 'findOneAndUpdate', (filter, update) => {
      Object.assign(currentCompany, update.$set);
      return query({ ...currentCompany });
    });
    t.mock.method(Activity, 'create', async (event) => {
      const created = { _id: new mongoose.Types.ObjectId(), ...event };
      records.push(created);
      return created;
    });
    t.mock.method(Activity, 'distinct', async (field, filter) => {
      assert.equal(field, 'sessionId');
      assert.ok(filter.timestamp.$gte instanceof Date);
      return [...new Set(records.map((record) => record.sessionId))];
    });
    t.mock.method(Activity, 'findOneAndUpdate', (filter, update) => {
      capturedActivityUpdates.push(update.$set);
      const activity = records.find((record) => record.eventId === filter.eventId);
      Object.assign(activity, update.$set);
      return query(activity);
    });

    const first = await service.recordActivity({
      eventId: 'current-event',
      companyId: String(companyId),
      visitorId: 'visitor-1',
      sessionId: 'session-two',
      eventType: 'HOMEPAGE_VISIT',
      visitedPage: '/',
    }, user);
    const second = await service.recordActivity({
      eventId: 'later-event',
      companyId: String(companyId),
      visitorId: 'visitor-1',
      sessionId: 'session-three',
      eventType: 'HOMEPAGE_VISIT',
      visitedPage: '/',
    }, user);

    assert.equal(first.repeatBonusApplied, true);
    assert.equal(first.activity.scorePoints, 15);
    assert.equal(first.activity.metadata.repeatVisitBonus, true);
    assert.equal(second.repeatBonusApplied, false);
    assert.equal(second.activity.scorePoints, 5);
    assert.equal(currentCompany.intentScore, 25);
    assert.equal(capturedActivityUpdates.length, 2);
  });

  it('does not score a duplicate eventId', async (t) => {
    const companyId = new mongoose.Types.ObjectId();
    const user = { _id: new mongoose.Types.ObjectId(), role: 'Admin' };
    const company = { _id: companyId, companyName: 'Aurum', isArchived: false };
    const create = t.mock.method(Activity, 'create', async () => {
      const error = new Error('Duplicate eventId');
      error.code = 11000;
      throw error;
    });
    const distinct = t.mock.method(Activity, 'distinct', async () => {
      throw new Error('Duplicate events must not be scored.');
    });
    t.mock.method(Company, 'findById', () => query(company));

    const result = await service.recordActivity({
      eventId: 'already-recorded',
      companyId: String(companyId),
      visitorId: 'visitor-1',
      sessionId: 'session-1',
      eventType: 'PRODUCT_PAGE_VISIT',
      visitedPage: '/products',
    }, user);

    assert.equal(result.duplicate, true);
    assert.equal(result.activity, null);
    assert.equal(create.mock.callCount(), 1);
    assert.equal(distinct.mock.callCount(), 0);
  });

  it('rejects spoofed score fields and unsupported events', () => {
    const base = {
      eventId: 'event-1',
      visitorId: 'visitor-1',
      sessionId: 'session-1',
      eventType: 'HOMEPAGE_VISIT',
      visitedPage: '/',
    };
    assert.throws(() => service.validateEventInput({ ...base, intentScore: 100 }), /Unsupported activity field/);
    assert.throws(() => service.validateEventInput({ ...base, eventType: 'REPEATED_VISIT' }), /Invalid activity event type/);
    assert.throws(() => service.validateEventInput({ ...base, visitorId: '' }), /companyId or visitorId is required/);
  });

  it('keeps unique event IDs and the recent-session lookup indexed', () => {
    assert.ok(hasIndex(Activity.schema, { eventId: 1 }));
    assert.ok(hasIndex(Activity.schema, { company: 1, timestamp: 1, sessionId: 1 }));
    assert.equal(Company.schema.path('lastRepeatVisitBonusAt').options.select, false);
  });

  it('authenticates activity requests and rejects client-supplied scores over HTTP', async (t) => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }));

    const user = { _id: new mongoose.Types.ObjectId(), role: 'Admin', isActive: true };
    t.mock.method(User, 'findById', async (id) => (String(id) === String(user._id) ? user : null));
    const create = t.mock.method(Activity, 'create', async () => {
      throw new Error('Rejected activity payloads must not be stored.');
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const unauthenticated = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const token = jwt.sign({ sub: String(user._id) }, TEST_SECRET, { algorithm: 'HS256', expiresIn: '15m' });
    const forbiddenField = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: 'event-over-http',
        visitorId: 'visitor-1',
        sessionId: 'session-1',
        eventType: 'HOMEPAGE_VISIT',
        visitedPage: '/',
        scorePoints: 100,
      }),
    });

    assert.equal(unauthenticated.status, 401);
    assert.equal(forbiddenField.status, 400);
    assert.equal(create.mock.callCount(), 0);
  });
});
