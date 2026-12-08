const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const TEST_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
const TEST_PASSWORD = 'correct-horse-battery';
const TEST_PASSWORD_HASH = bcrypt.hashSync(TEST_PASSWORD, 4);
const { validateJwtConfig } = require('../config/auth');
process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '15m';

const app = require('../app');
const User = require('../models/User');
const { USER_ROLES } = User;

function makeUser(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: 'Anita Rao',
    email: 'anita@example.com',
    role: 'Admin',
    isActive: true,
    passwordHash: TEST_PASSWORD_HASH,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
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

async function sendRequest(baseUrl, path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('Authentication and RBAC endpoints', () => {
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

  it('logs in with valid credentials and returns a JWT without password data', async (t) => {
    const user = makeUser();
    t.mock.method(User, 'findOne', () => ({
      select: async (selection) => {
        assert.equal(selection, '+passwordHash');
        return user;
      },
    }));

    const response = await sendRequest(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: ' ANITA@EXAMPLE.COM ', password: TEST_PASSWORD },
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.status, 'success');
    assert.equal(result.data.user.email, 'anita@example.com');
    assert.equal(result.data.user.role, 'Admin');
    assert.equal(result.data.user.id, String(user._id));
    assert.equal(Object.hasOwn(result.data.user, 'passwordHash'), false);
    assert.equal(JSON.stringify(result).includes(TEST_PASSWORD), false);
    assert.equal(JSON.stringify(result).includes(TEST_PASSWORD_HASH), false);

    const payload = jwt.verify(result.data.accessToken, TEST_SECRET, { algorithms: ['HS256'] });
    assert.equal(payload.sub, String(user._id));
    assert.equal(payload.exp - payload.iat, 15 * 60);
  });

  it('rejects an incorrect password with 401', async (t) => {
    const user = makeUser();
    t.mock.method(User, 'findOne', () => ({
      select: async () => user,
    }));

    const response = await sendRequest(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: user.email, password: 'incorrect-password' },
    });

    assert.equal(response.status, 401);
    assert.equal((await response.json()).message, 'Invalid email or password.');
  });

  it('compares nonexistent and inactive accounts against the same dummy hash', async (t) => {
    const inactiveUser = makeUser({ isActive: false });
    const lookupResults = [null, inactiveUser];
    t.mock.method(User, 'findOne', () => ({
      select: async () => lookupResults.shift(),
    }));
    const comparedHashes = [];
    t.mock.method(bcrypt, 'compare', async (password, passwordHash) => {
      assert.equal(password, TEST_PASSWORD);
      comparedHashes.push(passwordHash);
      return false;
    });

    const responses = [];
    for (const email of ['missing@example.com', inactiveUser.email]) {
      const response = await sendRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { email, password: TEST_PASSWORD },
      });
      responses.push({
        status: response.status,
        body: await response.json(),
      });
    }

    assert.deepEqual(responses[0], responses[1]);
    assert.equal(responses[0].status, 401);
    assert.equal(responses[0].body.message, 'Invalid email or password.');
    assert.equal(comparedHashes.length, 2);
    assert.match(comparedHashes[0], /^\$2[aby]\$12\$/);
    assert.equal(comparedHashes[1], comparedHashes[0]);
    assert.equal(JSON.stringify(responses).includes(comparedHashes[0]), false);
  });

  it('rejects malformed login input before querying the user model', async (t) => {
    const findOne = t.mock.method(User, 'findOne', () => {
      throw new Error('User lookup should not occur for invalid input.');
    });

    for (const body of [
      { email: 'not-an-email', password: TEST_PASSWORD },
      { email: 'anita@example.com', password: 'short' },
    ]) {
      const response = await sendRequest(baseUrl, '/api/auth/login', {
        method: 'POST',
        body,
      });
      assert.equal(response.status, 400);
    }

    assert.equal(findOne.mock.callCount(), 0);
  });

  it('does not authenticate an inactive user or accept their existing token', async (t) => {
    const inactiveUser = makeUser({ isActive: false });
    t.mock.method(User, 'findOne', () => ({
      select: async () => inactiveUser,
    }));
    t.mock.method(User, 'findById', async () => inactiveUser);

    const loginResponse = await sendRequest(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: inactiveUser.email, password: TEST_PASSWORD },
    });
    assert.equal(loginResponse.status, 401);

    const profileResponse = await sendRequest(baseUrl, '/api/auth/me', {
      token: createToken(inactiveUser),
    });
    assert.equal(profileResponse.status, 401);
  });

  it('rejects an invalid token on the profile endpoint', async (t) => {
    const findById = t.mock.method(User, 'findById', async () => {
      throw new Error('User lookup should not occur for an invalid token.');
    });

    const response = await sendRequest(baseUrl, '/api/auth/me', {
      token: 'not-a-valid-token',
    });

    assert.equal(response.status, 401);
    assert.equal(findById.mock.callCount(), 0);
  });

  it('rejects an expired JWT on the profile endpoint', async (t) => {
    const user = makeUser();
    const findById = t.mock.method(User, 'findById', async () => user);
    const expiredToken = jwt.sign(
      { sub: String(user._id) },
      TEST_SECRET,
      { algorithm: 'HS256', expiresIn: -1 }
    );

    const response = await sendRequest(baseUrl, '/api/auth/me', { token: expiredToken });

    assert.equal(response.status, 401);
    assert.equal(findById.mock.callCount(), 0);
  });

  it('rejects a JWT signed with an algorithm other than HS256', async (t) => {
    const user = makeUser();
    const findById = t.mock.method(User, 'findById', async () => user);
    const token = jwt.sign(
      { sub: String(user._id) },
      TEST_SECRET,
      { algorithm: 'HS384', expiresIn: '15m' }
    );

    const response = await sendRequest(baseUrl, '/api/auth/me', { token });

    assert.equal(response.status, 401);
    assert.equal(findById.mock.callCount(), 0);
  });

  it('rejects missing secrets and invalid JWT expiry configuration', () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalExpiresIn = process.env.JWT_EXPIRES_IN;

    try {
      delete process.env.JWT_SECRET;
      assert.throws(validateJwtConfig, /JWT_SECRET must be configured/);

      process.env.JWT_SECRET = 'too-short';
      assert.throws(validateJwtConfig, /JWT_SECRET must be configured with at least 32 bytes/);

      process.env.JWT_SECRET = TEST_SECRET;
      process.env.JWT_EXPIRES_IN = 'not-a-duration';
      assert.throws(validateJwtConfig, /JWT_EXPIRES_IN must be a valid positive JWT duration/);
    } finally {
      process.env.JWT_SECRET = originalSecret;
      process.env.JWT_EXPIRES_IN = originalExpiresIn;
    }
  });

  it('rejects a validly signed token with a malformed user ID', async (t) => {
    const findById = t.mock.method(User, 'findById', async () => {
      throw new Error('Malformed token subjects must not be queried.');
    });

    const response = await sendRequest(baseUrl, '/api/auth/me', {
      token: jwt.sign({ sub: 'not-an-object-id' }, TEST_SECRET, { expiresIn: '15m' }),
    });

    assert.equal(response.status, 401);
    assert.equal(findById.mock.callCount(), 0);
  });

  it('requires authentication before user registration', async (t) => {
    const findById = t.mock.method(User, 'findById', async () => {
      throw new Error('Missing token should be rejected before the database lookup.');
    });
    const create = t.mock.method(User, 'create', async () => {
      throw new Error('Unauthenticated registration must not create users.');
    });

    const response = await sendRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'New User',
        email: 'new@example.com',
        password: TEST_PASSWORD,
        role: 'Admin',
      },
    });

    assert.equal(response.status, 401);
    assert.equal(findById.mock.callCount(), 0);
    assert.equal(create.mock.callCount(), 0);
  });

  it('forbids non-admin roles from registering users', async (t) => {
    const nonAdmin = makeUser({
      _id: new mongoose.Types.ObjectId(),
      role: 'Sales Representative',
    });
    t.mock.method(User, 'findById', async () => nonAdmin);
    const create = t.mock.method(User, 'create', async () => {
      throw new Error('A non-admin must not create users.');
    });

    const response = await sendRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      token: createToken(nonAdmin),
      body: {
        name: 'New User',
        email: 'new@example.com',
        password: TEST_PASSWORD,
        role: 'Admin',
      },
    });

    assert.equal(response.status, 403);
    assert.equal(create.mock.callCount(), 0);
  });

  it('allows an Admin to register a supported role and returns no password data', async (t) => {
    const admin = makeUser();
    const createdUser = makeUser({
      _id: new mongoose.Types.ObjectId(),
      name: 'Sales User',
      email: 'sales@example.com',
      role: 'Sales Manager',
    });
    t.mock.method(User, 'findById', async () => admin);
    const create = t.mock.method(User, 'create', async (userData) => {
      Object.assign(createdUser, userData);
      return createdUser;
    });

    const response = await sendRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      token: createToken(admin),
      body: {
        name: 'Sales User',
        email: 'SALES@EXAMPLE.COM',
        password: TEST_PASSWORD,
        role: 'Sales Manager',
      },
    });
    const result = await response.json();
    const storedUser = create.mock.calls[0].arguments[0];

    assert.equal(response.status, 201);
    assert.equal(storedUser.email, 'sales@example.com');
    assert.equal(storedUser.role, 'Sales Manager');
    assert.notEqual(storedUser.passwordHash, TEST_PASSWORD);
    assert.equal(await bcrypt.compare(TEST_PASSWORD, storedUser.passwordHash), true);
    assert.equal(result.data.user.role, 'Sales Manager');
    assert.equal(Object.hasOwn(result.data.user, 'passwordHash'), false);
    assert.equal(JSON.stringify(result).includes(TEST_PASSWORD), false);
    assert.equal(JSON.stringify(result).includes(storedUser.passwordHash), false);
  });

  it('rejects unsupported roles and fields during Admin registration', async (t) => {
    const admin = makeUser();
    t.mock.method(User, 'findById', async () => admin);
    const create = t.mock.method(User, 'create', async () => {
      throw new Error('Invalid registration input must not create a user.');
    });

    const invalidRoleResponse = await sendRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      token: createToken(admin),
      body: {
        name: 'New User',
        email: 'new@example.com',
        password: TEST_PASSWORD,
        role: 'SuperAdmin',
      },
    });
    const extraFieldResponse = await sendRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      token: createToken(admin),
      body: {
        name: 'New User',
        email: 'new@example.com',
        password: TEST_PASSWORD,
        role: 'Admin',
        isActive: false,
      },
    });

    assert.deepEqual(USER_ROLES, [
      'Admin',
      'Sales Manager',
      'Sales Representative',
      'Marketing Manager',
    ]);
    assert.equal(invalidRoleResponse.status, 400);
    assert.equal(extraFieldResponse.status, 400);
    assert.equal(create.mock.callCount(), 0);
  });

  it('returns the authenticated user profile without a password hash', async (t) => {
    const user = makeUser();
    t.mock.method(User, 'findById', async () => user);

    const response = await sendRequest(baseUrl, '/api/auth/me', {
      token: createToken(user),
    });
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.data.user.id, String(user._id));
    assert.equal(result.data.user.email, user.email);
    assert.equal(Object.hasOwn(result.data.user, 'passwordHash'), false);
    assert.equal(JSON.stringify(result).includes(TEST_PASSWORD_HASH), false);
  });
});
