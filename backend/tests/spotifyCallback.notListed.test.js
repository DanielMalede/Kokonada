'use strict';

// MB-809 (item 2) — a Spotify app in development mode lets only the people added to its dashboard use it. A person who was not
// added signs in at Spotify and the code exchange WORKS; the first API call (GET /me) answers 403 "User not registered in the
// Developer Dashboard". The callback answers that as its own closed code, `spotify_not_listed` (the prototype's `spNotListed`
// sheet), stores no token for that person, settles and erases nothing, and logs no Spotify text and no personal data. The
// detection is the status 403 on the FIRST call plus the dashboard wording; a wording alone, or a 403 that says something else
// (a missing scope, an endpoint refusal), is the ordinary spotify_failed.
//
// Real MongoDB and the real OAuth callback. Faked: Spotify's token and /me endpoints (axios), Redis, the background profile build.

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
const ServeEvent = require('../app/models/ServeEvent');
const { signOauthState } = require('../app/utils/jwt');
const { spotifyCallback } = require('../app/controllers/integrationsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_not_listed_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const spotifyError = (status, message) => Object.assign(new Error(`Request failed with status code ${status}`), {
  response: { status, data: { error: { status, message } }, headers: {} },
});
let logged;
beforeEach(async () => {
  await Promise.all([User, ServeEvent].map((M) => M.deleteMany({})));
  axios.post.mockReset();
  axios.get.mockReset();
  axios.post.mockResolvedValue({ data: { access_token: 'new-at-secret', refresh_token: 'new-rt-secret', expires_in: 3600, scope: 'streaming' } });
  logged = [];
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation((...a) => { logged.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); });
});
afterEach(() => jest.restoreAllMocks());

async function person(over = {}) {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'listed-or-not@example.test', displayName: 'Dana Example', ...over });
  return user._id;
}
const callback = async (userId, query = {}) => {
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  await spotifyCallback({ query: { code: 'c', state: signOauthState(String(userId), 'spotify', { returnTo: 'app' }), ...query } }, res);
  return res;
};

describe('a person who is not on the tester list', () => {
  it.each([
    ['the dashboard wording', 'User not registered in the Developer Dashboard'],
    ['Spotify\'s older wording', 'Check settings on developer.spotify.com/dashboard, the user may not be registered.'],
  ])('403 on the first call with %s: spotify_not_listed, no token stored, nothing else written', async (_n, message) => {
    const id = await person();
    axios.get.mockRejectedValue(spotifyError(403, message));

    const res = await callback(id);

    expect(res.redirect).toHaveBeenCalledTimes(1);
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_not_listed');
    const u = await User.findById(id).lean();
    expect(u.spotifyToken).toBeNull();
    expect(u.musicProvider).toBeNull();
    expect(u.spotifyScopes).toBe('');
    expect(u.spotifyErasurePendingAt).toBeNull();
    expect(u.spotifyRevocationSuspectedAt).toBeNull();
    expect(u.spotifyRevocationErasedAt).toBeNull();
  });

  it('a person with an owed erasure or a revocation mark is not settled by a link that never happened: nothing is purged, the marks stay', async () => {
    const id = await person({ spotifyRevocationSuspectedAt: new Date(Date.now() - 86400e3), spotifyErasurePendingAt: new Date(Date.now() - 3600e3) });
    await ServeEvent.create({ userId: id, canonicalKey: 'isrc:AAA', servedAt: new Date() });
    axios.get.mockRejectedValue(spotifyError(403, 'User not registered in the Developer Dashboard'));

    const res = await callback(id);

    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_not_listed');
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(1);
    const u = await User.findById(id).lean();
    expect(u.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
    expect(u.spotifyErasurePendingAt).toBeInstanceOf(Date);
  });

  it('the log holds one fixed line: no token, no Spotify text, no email, no name, no id', async () => {
    const id = await person();
    axios.get.mockRejectedValue(spotifyError(403, 'User not registered in the Developer Dashboard'));

    await callback(id);

    const text = logged.join('\n');
    expect(logged.length).toBeGreaterThan(0);
    expect(text).toMatch(/not on the developer-mode list/);
    for (const secret of ['new-at-secret', 'new-rt-secret', 'not registered', 'Developer Dashboard', 'listed-or-not', 'example.test', 'Dana', String(id)]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe('everything else stays the ordinary failure', () => {
  it.each([
    ['a 403 that names a scope', 403, 'Insufficient client scope'],
    ['a 403 with no message', 403, undefined],
    ['the dashboard wording on another status (a message alone is no proof)', 400, 'User not registered in the Developer Dashboard'],
    ['the dashboard wording on a 401', 401, 'User not registered in the Developer Dashboard'],
    ['a 500', 500, 'Server error'],
  ])('%s: spotify_failed, no token', async (_n, status, message) => {
    const id = await person();
    axios.get.mockRejectedValue(spotifyError(status, message));
    const res = await callback(id);
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_failed');
    expect((await User.findById(id).lean()).spotifyToken).toBeNull();
  });

  it('a 403 on the code exchange itself is not "not listed" (only the first API call after a working login is)', async () => {
    const id = await person();
    axios.post.mockRejectedValue(spotifyError(403, 'User not registered in the Developer Dashboard'));
    const res = await callback(id);
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_failed');
  });

  it('a person who is on the list links as before', async () => {
    const id = await person();
    axios.get.mockResolvedValue({ data: { id: 'sp', display_name: 'X' } });
    const res = await callback(id);
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    expect((await User.findById(id)).getToken('spotifyToken').refreshToken).toBe('new-rt-secret');
  });
});
