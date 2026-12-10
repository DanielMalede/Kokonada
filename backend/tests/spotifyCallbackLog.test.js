'use strict';

// BE-375 (the security-auditor on #365 at 4df7b53): the Spotify OAuth callback's catch logged
// `err.response.data` (Spotify's answer body) and `err.stack` on every failed connect. The line now carries
// the HTTP status and the error's name only.
//
// Real MongoDB, the real OAuth callback and the real spotify service. Faked: Spotify's token endpoint
// (axios), Redis (a stateful key map), the background profile build.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'j'.repeat(40);
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/services/musicProfileService', () => ({ buildProfile: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../app/config/redis', () => {
  const keys = new Map();
  const fake = {
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v) => { keys.set(k, v); return 'OK'; },
    scan: async () => ['0', []],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  return { getRedis: () => fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const { signOauthState } = require('../app/utils/jwt');
const { spotifyCallback } = require('../app/controllers/integrationsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_callback_log' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const BODY_SECRET = 'spotify-body-detail-7f3a';
const STACK_MARK = 'at secretFrame (/srv/app/hidden.js:1:1)';

let lines;
beforeEach(async () => {
  await User.deleteMany({});
  axios.post.mockReset();
  axios.get.mockReset();
  lines = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug']) {
    jest.spyOn(console, m).mockImplementation((...args) => {
      lines.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    });
  }
});
afterEach(() => jest.restoreAllMocks());

function res() {
  return { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn(), send: jest.fn() };
}

it('a failed code exchange logs the status and the error name only — no answer body, no stack', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'c@example.test' });
  const err = Object.assign(new Error(`Request failed ${BODY_SECRET}`), {
    name: 'AxiosError',
    isAxiosError: true,
    response: { status: 400, data: { error: 'invalid_grant', error_description: BODY_SECRET } },
  });
  err.stack = `AxiosError: boom\n    ${STACK_MARK}`;
  axios.post.mockRejectedValue(err);

  const r = res();
  await spotifyCallback({ query: { code: 'c0de', state: signOauthState(String(user._id), 'spotify') }, cookies: {} }, r);

  expect(r.redirect).toHaveBeenCalledWith(expect.stringContaining('spotify_failed'));
  const line = lines.find((l) => l.includes('[Spotify Callback Catch]'));
  expect(line).toBeDefined();
  expect(line).toContain('400');
  expect(line).toContain('AxiosError');
  for (const l of lines) {
    expect(l).not.toContain(BODY_SECRET);
    expect(l).not.toContain('secretFrame');
    expect(l).not.toContain('invalid_grant');
    expect(l).not.toContain(String(user._id));
  }
});

it('a failure with no HTTP answer logs the error name and no status', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'c@example.test' });
  const err = Object.assign(new Error(`socket hang up ${BODY_SECRET}`), { name: 'Error', code: 'ECONNRESET' });
  err.stack = `Error: x\n    ${STACK_MARK}`;
  axios.post.mockRejectedValue(err);

  const r = res();
  await spotifyCallback({ query: { code: 'c0de', state: signOauthState(String(user._id), 'spotify') }, cookies: {} }, r);

  expect(r.redirect).toHaveBeenCalledWith(expect.stringContaining('spotify_failed'));
  const line = lines.find((l) => l.includes('[Spotify Callback Catch]'));
  expect(line).toMatch(/name=Error/);
  for (const l of lines) {
    expect(l).not.toContain(BODY_SECRET);
    expect(l).not.toContain('secretFrame');
  }
});
