'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.APP_DEEPLINK_SCHEME = 'kokonada';
delete process.env.REDIS_URL;

// BE-923 (SEC-BP-35, RA-335): the connect token, the step-up token and the OAuth state are for one use, and each was checked in one step
// and marked in another. Two requests at once both passed the check, and a mark that was never made left the token good. The real
// guards, denylist and models, on real MongoDB; Redis keeps what it is given and can lose one write.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockStore = new Map();
let mockLoseWrites = 0;
const mockRedis = {
  async set(k, v, ...opts) {
    if (mockLoseWrites > 0) { mockLoseWrites -= 1; throw new Error('Command timed out'); }
    if (opts.includes('NX') && mockStore.has(k)) return null;
    mockStore.set(k, v);
    return 'OK';
  },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
  async del(...ks) { return ks.flat().filter((k) => mockStore.delete(k)).length; },
  async scan() { return ['0', []]; },
};
jest.mock('../app/config/redis', () => ({
  getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null, isCommandTimeout: (e) => e.message === 'Command timed out',
}));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), sentryErrorHandler: (e, q, s, n) => n(e) }));
jest.mock('../app/services/musicProfileService', () => ({ buildProfile: jest.fn(async () => {}) }));
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/services/spotify', () => ({ exchangeCode: jest.fn(), getProfile: jest.fn(), isNotRegisteredError: () => false, getAuthUrl: () => 'https://provider.test/' }));

const User = require('../app/models/User');
const spotify = require('../app/services/spotify');
const mail = require('../app/services/mail');
const auth = require('../app/middleware/auth');
const requireToken = require('../app/middleware/requireToken');
const { requireStepUp } = require('../app/services/auth/stepUp');
const { signTyped } = require('../app/services/auth/typedTokens');
const { signConnectToken, signOauthState } = require('../app/utils/jwt');
const { spotifyCallback } = require('../app/controllers/integrationsController');

jest.setTimeout(120000);
let mem;
let user;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_single_use' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  jest.spyOn(mail, 'isDeliverable').mockReturnValue(true);
  mockStore.clear();
  mockLoseWrites = 0;
  spotify.exchangeCode.mockReset().mockResolvedValue({ accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3, scope: '' });
  spotify.getProfile.mockReset().mockResolvedValue({ id: 'p' });
  await User.deleteMany({});
  user = await User.create({ ssoProvider: 'google', ssoId: crypto.randomUUID(), email: `${crypto.randomUUID()}@example.test` });
});
afterEach(() => jest.restoreAllMocks());

let acted = 0;
beforeEach(() => { acted = 0; });
const act = (req, res) => { acted += 1; res.status(200).json({}); };
const app = express();
app.get('/account/export', requireToken('access'), requireStepUp('export'), act);
app.get('/spotify/connect', auth, act);
app.get('/spotify/callback', spotifyCallback);
app.use(require('../app/middleware/errorHandler'));

const did = crypto.randomUUID(); // no Device row: a phone the account does not know yet
const stepUp = () => {
  const t = signTyped('stepup', { userId: String(user._id), ep: 0, did, act: 'export' }, 300);
  const access = signTyped('access', { userId: String(user._id), ep: 0, did }, 600);
  return () => request(app).get('/account/export').set({ Authorization: `Bearer ${access}`, 'X-Step-Up-Token': t });
};
const connect = () => { const ct = signConnectToken(String(user._id)); return () => request(app).get('/spotify/connect').query({ ct }); };

describe.each([['the step-up token', stepUp, 403], ['the connect token', connect, 401]])('%s', (_, make, refused) => {
  it('two requests at once: one acts, the other is refused', async () => {
    const send = make();
    const got = (await Promise.all([send(), send()])).map((r) => r.status).sort();
    expect([got, acted]).toEqual([[200, refused], 1]);
  });

  it('a mark that cannot be made: 503, nothing is done, and the token is still good for its one use', async () => {
    const send = make();
    mockLoseWrites = 1;
    expect([(await send()).status, acted]).toEqual([503, 0]);
    expect([(await send()).status, acted]).toEqual([200, 1]);
    expect([(await send()).status, acted]).toEqual([refused, 1]);
  });
});

describe('the OAuth state', () => {
  const callback = (state) => request(app).get('/spotify/callback').query({ code: 'c', state }).then((r) => r.headers.location);
  const linked = async () => Boolean((await User.findById(user._id)).getToken('spotifyToken'));
  const saves = () => jest.spyOn(User.prototype, 'save');

  it('two callbacks at once: one links', async () => {
    const state = signOauthState(String(user._id), 'spotify');
    const save = saves();
    const got = await Promise.all([callback(state), callback(state)]);
    expect(got.sort()).toEqual(['kokonada://integrations?error=spotify_state', 'kokonada://integrations?music=spotify']);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('a mark that cannot be made links nothing', async () => {
    const state = signOauthState(String(user._id), 'spotify');
    mockLoseWrites = 1;
    expect(await callback(state)).toBe('kokonada://integrations?error=spotify_failed');
    expect(await linked()).toBe(false);
  });

  it('a code exchange that fails does not use the state up', async () => {
    const state = signOauthState(String(user._id), 'spotify');
    spotify.exchangeCode.mockRejectedValueOnce(new Error('upstream'));
    expect(await callback(state)).toBe('kokonada://integrations?error=spotify_failed');
    expect(await callback(state)).toBe('kokonada://integrations?music=spotify');
    expect(await linked()).toBe(true);
    expect(await callback(state)).toBe('kokonada://integrations?error=spotify_state');
  });
});
