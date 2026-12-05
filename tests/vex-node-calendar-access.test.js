import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import calendarHandler from '../api-handlers/vex-node/calendar.js';
import { getVexNodeConfig, setSessionCookie } from '../lib/vex-node-auth.js';

const configNames = [
  'VEX_NODE_DISCORD_CLIENT_ID',
  'VEX_NODE_DISCORD_CLIENT_SECRET',
  'VEX_NODE_DISCORD_REDIRECT_URI',
  'VEX_NODE_ALLOWED_ROLE_IDS',
  'VEX_NODE_CALENDAR_MANAGER_ROLE_IDS',
  'VEX_NODE_PLANNER_USER_IDS',
  'VEX_NODE_SESSION_SECRET',
  'DISCORD_GUILD_ID',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
];
const originalEnv = Object.fromEntries(configNames.map((name) => [name, process.env[name]]));
const originalFetch = globalThis.fetch;
const managerRoleIds = [
  '866528537494421545',
  '1537649684380909649',
  '1489403798865580133',
];

const configureAuth = () => {
  process.env.VEX_NODE_DISCORD_CLIENT_ID = 'oauth-client-id';
  process.env.VEX_NODE_DISCORD_CLIENT_SECRET = 'oauth-client-secret';
  process.env.VEX_NODE_DISCORD_REDIRECT_URI = 'https://www.vexonstudios.net/api/vex-node/callback';
  process.env.VEX_NODE_ALLOWED_ROLE_IDS = '999999999999999999';
  process.env.VEX_NODE_CALENDAR_MANAGER_ROLE_IDS = managerRoleIds.join(',');
  delete process.env.VEX_NODE_PLANNER_USER_IDS;
  process.env.VEX_NODE_SESSION_SECRET = 'test-session-secret-with-at-least-thirty-two-bytes';
  process.env.DISCORD_GUILD_ID = '987654321098765432';
  process.env.SUPABASE_URL = 'https://supabase.example';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
};

const createResponse = () => ({
  headers: {},
  statusCode: 200,
  setHeader(name, value) {
    this.headers[name] = value;
    return this;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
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

test('a configured calendar manager role can load events without a planner user ID', async () => {
  configureAuth();
  const config = getVexNodeConfig();
  const sessionResponse = createResponse();
  setSessionCookie(sessionResponse, {
    userId: '11111111111111111',
    username: 'calendar-manager',
    accessToken: 'unique-calendar-manager-access-token',
    expiresAt: Date.now() + 60_000,
  }, config);
  const sessionCookie = sessionResponse.headers['Set-Cookie'][0].split(';', 1)[0];
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/users/@me/guilds/')) {
      return new Response(JSON.stringify({ roles: [managerRoleIds[1]] }), { status: 200 });
    }
    if (url.includes('/rest/v1/calendar_events')) {
      return new Response('[]', { status: 200 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  const response = createResponse();

  await calendarHandler({
    method: 'GET',
    url: '/api/vex-node/calendar',
    headers: { cookie: sessionCookie },
    query: {},
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.events, []);
  assert.equal(response.body.user.id, '11111111111111111');
});
