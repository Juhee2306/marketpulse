const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

const app = require('../app');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const User = require('../models/User');
const service = require('../services/contactLeadService');

function makeUser(role, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: `${role} User`,
    email: 'user@example.com',
    role,
    isActive: true,
    ...overrides,
  };
}

function query(value) {
  const result = {
    populate() { return result; },
    select() { return result; },
    sort() { return result; },
    skip() { return result; },
    limit() { return result; },
    lean() { return Promise.resolve(value); },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return result;
}

function createToken(user) {
  return jwt.sign({ sub: String(user._id) }, TEST_SECRET, { algorithm: 'HS256', expiresIn: '15m' });
}

async function request(baseUrl, path, user) {
  const headers = user ? { Authorization: `Bearer ${createToken(user)}` } : {};
  return fetch(`${baseUrl}${path}`, { headers });
}

describe('Contacts and Leads business rules', () => {
  it('requires authentication and blocks Marketing Managers from lead records', async (t) => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

    const manager = makeUser('Marketing Manager');
    t.mock.method(User, 'findById', async (id) => (String(id) === String(manager._id) ? manager : null));
    const findLeads = t.mock.method(Lead, 'find', () => {
      throw new Error('Forbidden lead requests must not access the database.');
    });

    const unauthenticated = await request(`http://127.0.0.1:${server.address().port}`, '/api/contacts');
    const forbidden = await request(`http://127.0.0.1:${server.address().port}`, '/api/leads', manager);

    assert.equal(unauthenticated.status, 401);
    assert.equal(forbidden.status, 403);
    assert.equal(findLeads.mock.callCount(), 0);
  });

  it('rejects deleting a contact referenced by a lead', async (t) => {
    const admin = makeUser('Admin');
    const contactId = new mongoose.Types.ObjectId();
    const contact = { _id: contactId };
    const leadId = new mongoose.Types.ObjectId();
    t.mock.method(Contact, 'findById', async () => contact);
    const exists = t.mock.method(Lead, 'exists', async (filter) => {
      assert.deepEqual(filter, { contact: String(contactId) });
      return { _id: leadId };
    });
    const remove = t.mock.method(Contact, 'findByIdAndDelete', async () => null);

    await assert.rejects(
      () => service.deleteContact(String(contactId), admin),
      (error) => error.status === 409 && /referenced by a lead/.test(error.message)
    );
    assert.equal(exists.mock.callCount(), 1);
    assert.equal(remove.mock.callCount(), 0);
  });

  it('validates lead stages, INR value, and non-empty notes server-side', () => {
    assert.throws(() => service.validateLeadInput({ title: 'Opportunity', company: '507f1f77bcf86cd799439011', status: 'Closed' }), /Invalid lead status/);
    assert.throws(() => service.validateLeadInput({ title: 'Opportunity', company: '507f1f77bcf86cd799439011', estimatedValue: -1 }), /non-negative INR/);
    assert.throws(() => service.validateLeadInput({ title: 'Opportunity', company: '507f1f77bcf86cd799439011', note: '   ' }), /note cannot be empty/);
    assert.equal(service.validateLeadInput({
      title: 'Opportunity',
      company: '507f1f77bcf86cd799439011',
      status: 'Qualified',
      estimatedValue: 250000,
      note: 'Follow up next week',
    }).estimatedValue, 250000);
  });

  it('rejects a lead contact that belongs to a different company', async (t) => {
    const admin = makeUser('Admin');
    const companyId = new mongoose.Types.ObjectId();
    const otherCompanyId = new mongoose.Types.ObjectId();
    const contactId = new mongoose.Types.ObjectId();
    t.mock.method(Company, 'findOne', () => query({ _id: companyId, assignedTo: null }));
    t.mock.method(Contact, 'findById', () => query({ _id: contactId, company: otherCompanyId }));
    const create = t.mock.method(Lead, 'create', async () => {
      throw new Error('Lead with a mismatched contact must not be created.');
    });

    await assert.rejects(
      () => service.createLead({
        title: 'Opportunity',
        company: String(companyId),
        contact: String(contactId),
        status: 'New',
        estimatedValue: 50000,
      }, admin),
      (error) => error.status === 400 && /must belong to the selected company/.test(error.message)
    );
    assert.equal(create.mock.callCount(), 0);
  });

  it('forces Sales Representative lead assignment to the authenticated representative', async (t) => {
    const representative = makeUser('Sales Representative');
    const companyId = new mongoose.Types.ObjectId();
    const leadId = new mongoose.Types.ObjectId();
    const expectedLead = {
      _id: leadId,
      title: 'Opportunity',
      company: { _id: companyId, companyName: 'Aurum' },
      assignedTo: { _id: representative._id, name: representative.name },
      contact: null,
      status: 'New',
      estimatedValue: 40000,
      notes: [{ text: 'Intro call', createdBy: representative._id }],
    };
    t.mock.method(Company, 'findOne', () => query({ _id: companyId, assignedTo: representative._id }));
    const create = t.mock.method(Lead, 'create', async (data) => {
      assert.equal(String(data.assignedTo), String(representative._id));
      assert.equal(data.notes[0].text, 'Intro call');
      return { _id: leadId };
    });
    t.mock.method(Lead, 'findById', () => query(expectedLead));

    const lead = await service.createLead({
      title: 'Opportunity',
      company: String(companyId),
      assignedTo: String(representative._id),
      status: 'New',
      estimatedValue: 40000,
      note: 'Intro call',
    }, representative);

    assert.equal(String(lead._id), String(leadId));
    assert.equal(create.mock.callCount(), 1);
  });
});
