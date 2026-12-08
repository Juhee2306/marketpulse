const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');

const app = require('../app');

describe('Login rate limiting', () => {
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

  it('returns 429 after ten login attempts without limiting other routes', async () => {
    const loginResponses = [];

    for (let attempt = 0; attempt < 11; attempt += 1) {
      loginResponses.push(await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }));
    }

    assert.deepEqual(
      loginResponses.slice(0, 10).map((response) => response.status),
      Array(10).fill(400)
    );
    assert.equal(loginResponses[10].status, 429);
    assert.equal(loginResponses[10].headers.get('ratelimit-limit'), '10');
    assert.deepEqual(await loginResponses[10].json(), {
      status: 'error',
      message: 'Too many login attempts. Please try again later.',
    });

    const healthResponse = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthResponse.status, 200);
  });
});
