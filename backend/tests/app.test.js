const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');

const frontendOrigin = 'http://localhost:3000';
process.env.FRONTEND_ORIGIN = frontendOrigin;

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

  it('returns a centralized JSON 404 response for unknown routes', async () => {
    const response = await fetch(`${baseUrl}/api/not-found`);

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), {
      status: 'error',
      message: 'Route not found: GET /api/not-found',
    });
  });

  it('allows the configured frontend origin through CORS', async () => {
    const response = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: frontendOrigin },
    });

    assert.equal(response.headers.get('access-control-allow-origin'), frontendOrigin);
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
