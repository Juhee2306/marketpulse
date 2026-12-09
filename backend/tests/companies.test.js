const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

const app = require('../app');
const Company = require('../models/Company');
const User = require('../models/User');

function makeUser(role, overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: `${role} User`,
    email: `${role.toLowerCase().replace(/\s+/g, '.')}@example.com`,
    role,
    isActive: true,
    ...overrides,
  };
}

function makeCompany(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    companyName: 'Aurum Jewellery',
    website: 'https://aurum.example',
    industry: 'Jewellery',
    location: 'Mumbai',
    employeeCount: 45,
    annualRevenue: 25000000,
    companySize: 'Medium',
    status: 'Prospect',
    intentScore: 0,
    intentClassification: 'Low Intent',
    assignedTo: null,
    isArchived: false,
    ...overrides,
  };
}

function createToken(user) {
  return jwt.sign(
    { sub: String(user._id) },
    TEST_SECRET,
    { algorithm: 'HS256', expiresIn: '15m' }
  );
}

function createQuery(value, record = {}) {
  const query = {
    sort(sort) {
      record.sort = sort;
      return query;
    },
    skip(skip) {
      record.skip = skip;
      return query;
    },
    limit(limit) {
      record.limit = limit;
      return query;
    },
    populate(path, selection) {
      record.populate = { path, selection };
      return query;
    },
    select(selection) {
      record.select = selection;
      return query;
    },
    lean() {
      return Promise.resolve(value);
    },
  };
  return query;
}

async function sendRequest(baseUrl, path, { method = 'GET', user, body } = {}) {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${createToken(user)}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Company API', () => {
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

  it('requires authentication before listing companies', async (t) => {
    const find = t.mock.method(Company, 'find', () => {
      throw new Error('Unauthenticated requests must not query companies.');
    });

    const response = await sendRequest(baseUrl, '/api/companies');

    assert.equal(response.status, 401);
    assert.equal(find.mock.callCount(), 0);
  });

  it('scopes Sales Representative lists and applies pagination and filters', async (t) => {
    const representative = makeUser('Sales Representative');
    const record = {};
    const company = makeCompany({ assignedTo: representative._id });
    const find = t.mock.method(Company, 'find', (filter) => {
      record.filter = filter;
      return createQuery([company], record);
    });
    const countDocuments = t.mock.method(Company, 'countDocuments', async (filter) => {
      assert.deepEqual(filter, record.filter);
      return 1;
    });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(representative._id) ? representative : null
    ));

    const response = await sendRequest(
      baseUrl,
      '/api/companies?page=2&limit=5&search=ring&companySize=Medium',
      { user: representative }
    );
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(record.filter.isArchived, false);
    assert.equal(String(record.filter.assignedTo), String(representative._id));
    assert.equal(record.filter.companySize, 'Medium');
    assert.equal(record.skip, 5);
    assert.equal(record.limit, 5);
    assert.equal(record.populate.path, 'assignedTo');
    assert.equal(find.mock.callCount(), 1);
    assert.equal(countDocuments.mock.callCount(), 1);
    assert.deepEqual(result.data.pagination, { page: 2, limit: 5, total: 1, pages: 1 });
    assert.equal(result.data.companies.length, 1);
  });

  it('hides an unassigned company from a Sales Representative detail request', async (t) => {
    const representative = makeUser('Sales Representative');
    const otherRepresentative = makeUser('Sales Representative');
    const company = makeCompany({ assignedTo: otherRepresentative._id });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(representative._id) ? representative : null
    ));
    t.mock.method(Company, 'findById', () => createQuery(company));

    const response = await sendRequest(
      baseUrl,
      `/api/companies/${company._id}`,
      { user: representative }
    );
    const result = await response.json();

    assert.equal(response.status, 404);
    assert.equal(result.message, 'Company not found.');
  });

  it('lets Marketing Managers view active companies but blocks archived listings', async (t) => {
    const manager = makeUser('Marketing Manager');
    const record = {};
    const find = t.mock.method(Company, 'find', () => createQuery([], record));
    const countDocuments = t.mock.method(Company, 'countDocuments', async () => 0);
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));

    const activeResponse = await sendRequest(baseUrl, '/api/companies', { user: manager });
    const archivedResponse = await sendRequest(baseUrl, '/api/companies?archived=true', { user: manager });

    assert.equal(activeResponse.status, 200);
    assert.equal(archivedResponse.status, 403);
    assert.deepEqual(find.mock.calls[0].arguments[0], { isArchived: false });
    assert.equal(countDocuments.mock.callCount(), 1);
  });

  it('allows Admins to query archived companies explicitly', async (t) => {
    const admin = makeUser('Admin');
    const archivedCompany = makeCompany({ isArchived: true });
    const record = {};
    t.mock.method(Company, 'find', (filter) => {
      record.filter = filter;
      return createQuery([archivedCompany], record);
    });
    t.mock.method(Company, 'countDocuments', async () => 1);
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(admin._id) ? admin : null
    ));

    const response = await sendRequest(
      baseUrl,
      '/api/companies?archived=true',
      { user: admin }
    );
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(record.filter, { isArchived: true });
    assert.equal(result.data.companies[0].isArchived, true);
  });

  it('forbids Sales Representatives from creating companies', async (t) => {
    const representative = makeUser('Sales Representative');
    const create = t.mock.method(Company, 'create', async () => {
      throw new Error('Sales Representatives must not create companies.');
    });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(representative._id) ? representative : null
    ));

    const response = await sendRequest(baseUrl, '/api/companies', {
      method: 'POST',
      user: representative,
      body: {},
    });

    assert.equal(response.status, 403);
    assert.equal(create.mock.callCount(), 0);
  });

  it('rejects clients attempting to set calculated intent fields', async (t) => {
    const admin = makeUser('Admin');
    const create = t.mock.method(Company, 'create', async () => {
      throw new Error('Calculated intent fields must not reach Company.create.');
    });
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(admin._id) ? admin : null
    ));

    const response = await sendRequest(baseUrl, '/api/companies', {
      method: 'POST',
      user: admin,
      body: {
        companyName: 'Aurum Jewellery',
        industry: 'Jewellery',
        location: 'Mumbai',
        companySize: 'Medium',
        intentScore: 100,
      },
    });

    assert.equal(response.status, 400);
    assert.equal(create.mock.callCount(), 0);
  });

  it('requires assignment targets to be active Sales Representatives', async (t) => {
    const manager = makeUser('Sales Manager');
    const wrongRole = makeUser('Marketing Manager');
    const inactiveRepresentative = makeUser('Sales Representative', { isActive: false });
    const missingRepresentativeId = new mongoose.Types.ObjectId();
    const create = t.mock.method(Company, 'create', async () => {
      throw new Error('Invalid assignment must not create a company.');
    });
    t.mock.method(User, 'findById', async (id) => {
      if (String(id) === String(manager._id)) return manager;
      if (String(id) === String(wrongRole._id)) return wrongRole;
      if (String(id) === String(inactiveRepresentative._id)) return inactiveRepresentative;
      return null;
    });

    for (const invalidTarget of [wrongRole, inactiveRepresentative, { _id: missingRepresentativeId }]) {
      const response = await sendRequest(baseUrl, '/api/companies', {
        method: 'POST',
        user: manager,
        body: {
          companyName: 'Aurum Jewellery',
          industry: 'Jewellery',
          location: 'Mumbai',
          companySize: 'Medium',
          assignedTo: String(invalidTarget._id),
        },
      });

      assert.equal(response.status, 400);
    }
    assert.equal(create.mock.callCount(), 0);
  });

  it('creates a company with server-controlled intent defaults and populated assignee', async (t) => {
    const manager = makeUser('Sales Manager');
    const representative = makeUser('Sales Representative');
    const createdId = new mongoose.Types.ObjectId();
    const populatedCompany = makeCompany({
      _id: createdId,
      assignedTo: {
        _id: representative._id,
        name: representative.name,
        email: representative.email,
        role: representative.role,
      },
    });
    let createdData;
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : representative
    ));
    t.mock.method(Company, 'create', async (data) => {
      createdData = data;
      return { _id: createdId };
    });
    t.mock.method(Company, 'findById', () => createQuery(populatedCompany));

    const response = await sendRequest(baseUrl, '/api/companies', {
      method: 'POST',
      user: manager,
      body: {
        companyName: 'Aurum Jewellery',
        industry: 'Jewellery',
        location: 'Mumbai',
        companySize: 'Medium',
        assignedTo: String(representative._id),
      },
    });
    const result = await response.json();

    assert.equal(response.status, 201);
    assert.equal(createdData.assignedTo, representative._id);
    assert.equal(Object.hasOwn(createdData, 'intentScore'), false);
    assert.equal(Object.hasOwn(createdData, 'intentClassification'), false);
    assert.equal(result.data.company.intentScore, 0);
    assert.equal(result.data.company.intentClassification, 'Low Intent');
    assert.equal(result.data.company.assignedTo.name, representative.name);
  });

  it('updates companies with validators and rejects invalid business values', async (t) => {
    const manager = makeUser('Sales Manager');
    const company = makeCompany();
    const update = t.mock.method(Company, 'findOneAndUpdate', () => createQuery(company));
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));

    const invalidResponse = await sendRequest(baseUrl, `/api/companies/${company._id}`, {
      method: 'PATCH',
      user: manager,
      body: { annualRevenue: -1 },
    });
    const validResponse = await sendRequest(baseUrl, `/api/companies/${company._id}`, {
      method: 'PATCH',
      user: manager,
      body: { status: 'Customer' },
    });

    assert.equal(invalidResponse.status, 400);
    assert.equal(validResponse.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[0], { _id: String(company._id), isArchived: false });
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { status: 'Customer' } });
    assert.equal(update.mock.calls[0].arguments[2].runValidators, true);
    assert.equal(update.mock.callCount(), 1);
  });

  it('archives for Sales Managers and restricts restore to Admins', async (t) => {
    const manager = makeUser('Sales Manager');
    const company = makeCompany({ isArchived: true });
    const update = t.mock.method(Company, 'findOneAndUpdate', () => createQuery(company));
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(manager._id) ? manager : null
    ));

    const archiveResponse = await sendRequest(
      baseUrl,
      `/api/companies/${company._id}/archive`,
      { method: 'PATCH', user: manager }
    );
    const restoreResponse = await sendRequest(
      baseUrl,
      `/api/companies/${company._id}/restore`,
      { method: 'PATCH', user: manager }
    );

    assert.equal(archiveResponse.status, 200);
    assert.equal(restoreResponse.status, 403);
    assert.equal(update.mock.callCount(), 1);
    assert.deepEqual(update.mock.calls[0].arguments[0], { _id: String(company._id), isArchived: false });
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { isArchived: true } });
  });

  it('allows only Admins to restore archived companies', async (t) => {
    const admin = makeUser('Admin');
    const company = makeCompany({ isArchived: false });
    const update = t.mock.method(Company, 'findOneAndUpdate', () => createQuery(company));
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(admin._id) ? admin : null
    ));

    const response = await sendRequest(
      baseUrl,
      `/api/companies/${company._id}/restore`,
      { method: 'PATCH', user: admin }
    );

    assert.equal(response.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[0], { _id: String(company._id), isArchived: true });
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { isArchived: false } });
  });

  it('returns active Sales Representatives for company assignment forms', async (t) => {
    const admin = makeUser('Admin');
    const representative = makeUser('Sales Representative');
    const safeRepresentative = {
      _id: String(representative._id),
      name: representative.name,
      email: representative.email,
    };
    const record = {};
    t.mock.method(User, 'findById', async (id) => (
      String(id) === String(admin._id) ? admin : null
    ));
    const find = t.mock.method(User, 'find', () => createQuery([safeRepresentative], record));

    const response = await sendRequest(baseUrl, '/api/companies/representatives', { user: admin });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(find.mock.calls[0].arguments[0], {
      role: 'Sales Representative',
      isActive: true,
    });
    assert.equal(record.select, '_id name email');
    assert.deepEqual(result.data.representatives, [safeRepresentative]);
  });
});
