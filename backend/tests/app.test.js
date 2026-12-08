const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');

const frontendOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
process.env.NODE_ENV = 'test';
delete process.env.FRONTEND_ORIGIN;

const app = require('../app');

describe('Express application', () => {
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

  it('returns a successful JSON health response', async () => {
    const response = await fetch(`${baseUrl}/api/health`);

    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      message: 'MarketPulse API is running',
    });
  });

  it('returns a centralized JSON 404 without reflecting the requested query string', async () => {
    const response = await fetch(`${baseUrl}/api/not-found?token=private-value`);

    assert.equal(response.status, 404);
    const body = await response.json();
    assert.deepEqual(body, {
      status: 'error',
      message: 'Route not found.',
    });
    assert.equal(JSON.stringify(body).includes('private-value'), false);
  });

  it('allows only the local Vite development origins through CORS by default', async () => {
    for (const frontendOrigin of frontendOrigins) {
      const response = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: frontendOrigin },
      });

      assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin);
    }

    const disallowedResponse = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://example.invalid' },
    });
    assert.equal(disallowedResponse.headers.get('access-control-allow-origin'), null);
  });

  it('handles the JSON and bearer-token preflight for the login route', async () => {
    for (const frontendOrigin of frontendOrigins) {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: frontendOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization,content-type',
        },
      });

      assert.equal(response.status, 204);
      assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin);
      assert.match(response.headers.get('access-control-allow-methods'), /POST/);
      assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
      assert.match(response.headers.get('access-control-allow-headers'), /content-type/i);
    }
  });

  it('returns a centralized client error for malformed JSON', async () => {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });

    assert.equal(response.status, 400);
    assert.equal((await response.json()).status, 'error');
  });
});
