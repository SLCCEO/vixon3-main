import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import handler from '../api-handlers/vex-node/callback.js';

const configNames = [
  'VEX_NODE_DISCORD_CLIENT_ID',
  'VEX_NODE_DISCORD_CLIENT_SECRET',
  'VEX_NODE_DISCORD_REDIRECT_URI',
  'VEX_NODE_ALLOWED_ROLE_IDS',
  'VEX_NODE_SESSION_SECRET',
  'DISCORD_GUILD_ID',
];
const originalEnv = Object.fromEntries(configNames.map((name) => [name, process.env[name]]));
const originalFetch = globalThis.fetch;

const configureAuth = () => {
  process.env.VEX_NODE_DISCORD_CLIENT_ID = 'oauth-client-id';
  process.env.VEX_NODE_DISCORD_CLIENT_SECRET = 'oauth-client-secret';
  process.env.VEX_NODE_DISCORD_REDIRECT_URI = 'https://www.vexonstudios.net/api/vex-node/callback';
  process.env.VEX_NODE_ALLOWED_ROLE_IDS = '12345678901234567';
  process.env.VEX_NODE_SESSION_SECRET = 'test-session-secret-with-at-least-thirty-two-bytes';
  process.env.DISCORD_GUILD_ID = '987654321098765432';
};

const createResponse = () => ({
  headers: {},
  statusCode: 200,
  setHeader(name, value) {
    this.headers[name] = value;
    return this;
  },
  redirect(statusCode, location) {
    this.statusCode = statusCode;
    this.headers.Location = location;
    return this;
  },
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const name of configNames) {
    const value = originalEnv[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test('invalid OAuth state returns to the calendar manager with an error status', async () => {
  configureAuth();
  const response = createResponse();

  await handler({
    method: 'GET',
    url: '/api/vex-node/callback?state=invalid',
    headers: { cookie: 'vex-node-state=expected' },
  }, response);

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.Location, '/new-site/calendar/manage/?auth=failed');
});

test('successful OAuth callback returns to the calendar manager', async () => {
  configureAuth();
  globalThis.fetch = async (url, options) => {
    if (url === 'https://discord.com/api/v10/oauth2/token') {
      assert.equal(
        options.body.get('redirect_uri'),
        'https://www.vexonstudios.net/api/vex-node/callback',
      );
      return new Response(JSON.stringify({
        token_type: 'Bearer',
        access_token: 'unique-calendar-manager-token',
        expires_in: 3600,
      }), { status: 200 });
    }
    if (url === 'https://discord.com/api/v10/users/@me') {
      return new Response(JSON.stringify({ id: '11111111111111111', username: 'calendar-manager' }), {
        status: 200,
      });
    }
    if (url.endsWith('/member')) {
      return new Response(JSON.stringify({ roles: ['12345678901234567'] }), { status: 200 });
    }
    throw new Error(`Unexpected Discord API request: ${url}`);
  };
  const response = createResponse();

  await handler({
    method: 'GET',
    url: '/api/vex-node/callback?code=auth-code&state=valid-state',
    headers: { cookie: 'vex-node-state=valid-state' },
  }, response);

  assert.equal(response.statusCode, 302);
  assert.equal(response.headers.Location, '/new-site/calendar/manage/');
  assert.ok(response.headers['Set-Cookie'].some((cookie) => cookie.startsWith('vex-node-session=')));
});
