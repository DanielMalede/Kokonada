'use strict';

// BE-053 S5 / BE-064 (server half) — purge before link (the owner, 2026-12-09, F5). A Spotify reconnect
// that arrives while a revocation marker or an owed erasure is set finishes the purge FIRST, then
// stores the new token. A purge that throws stores no token and redirects with spotify_failed (fail
// closed); the erasure stays owed for the daily sweep. A clean user is untouched.
//
// Real MongoDB, the real OAuth callback, the real purge. Faked: Spotify's token and /me endpoints
// (axios), Redis (a stateful key set), the background profile build.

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
  const globToRegex = (glob) => new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  const fake = {
    __keys: keys,
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v) => { keys.set(k, v); return 'OK'; },
    scan: async (_c, _m, pattern) => ['0', [...keys.keys()].filter((k) => globToRegex(pattern).test(k))],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  return { getRedis: () => fake, __fake: fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const PlaylistSession = require('../app/models/PlaylistSession');
const ServeEvent = require('../app/models/ServeEvent');
const MusicProfile = require('../app/models/MusicProfile');
const UnclassifiedTrack = require('../app/models/UnclassifiedTrack');
const { __fake: redis } = require('../app/config/redis');
const { signOauthState } = require('../app/utils/jwt');
const { spotifyCallback } = require('../app/controllers/integrationsController');
const { settleSpotifyBeforeLink } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_reconnect_settle_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User, PlaylistSession, ServeEvent, MusicProfile, UnclassifiedTrack].map((M) => M.deleteMany({})));
  redis.__keys.clear();
  axios.post.mockReset();
  axios.get.mockReset();
  axios.post.mockResolvedValue({ data: { access_token: 'new-at', refresh_token: 'new-rt', expires_in: 3600, scope: 'streaming' } });
  axios.get.mockResolvedValue({ data: { id: 'sp-user', display_name: 'X' } });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function seed({ linked, marker = false, pending = false }) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 's@example.test',
    musicProvider: linked ? 'spotify' : null,
    spotifyErasurePendingAt: pending ? new Date(Date.now() - 3600e3) : null,
    spotifyRevocationSuspectedAt: marker ? new Date(Date.now() - 2 * 24 * 3600e3) : null,
  });
  if (linked) user.setToken('spotifyToken', { accessToken: 'old-at', refreshToken: 'old-rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  const userId = user._id;
  await PlaylistSession.create({
    userId, emotionTaps: [{ x: 0, y: 0 }], musicProvider: 'spotify',
    trackIds: ['trk1'], trackSummary: [{ id: 'trk1', title: 'Song A', artist: 'Artist A' }],
  });
  await ServeEvent.create({ userId, canonicalKey: 'isrc:AAA', servedAt: new Date() });
  await MusicProfile.create({ userId, library: [{ id: 'trk1', provider: 'spotify' }] });
  return userId;
}

const rowsOf = async (userId) => ({
  sessions: await PlaylistSession.countDocuments({ userId, 'trackIds.0': { $exists: true } }),
  serveEvents: await ServeEvent.countDocuments({ userId }),
  profiles: await MusicProfile.countDocuments({ userId }),
});
const callback = async (userId) => {
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  await spotifyCallback({ query: { code: 'c', state: signOauthState(String(userId), 'spotify', { returnTo: 'app' }) } }, res);
  return res;
};
// What the store holds for the user at the moment the purge deletes its serve rows.
function tokenAtPurge(userId) {
  const seen = [];
  const real = ServeEvent.deleteMany.bind(ServeEvent);
  jest.spyOn(ServeEvent, 'deleteMany').mockImplementation(async (...args) => {
    const u = await User.findById(userId);
    seen.push(u.spotifyToken ? u.getToken('spotifyToken').refreshToken : null);
    return real(...args);
  });
  return seen;
}

describe.each([
  ['a revocation marker (still linked)', { linked: true, marker: true }],
  ['an owed erasure (unlinked, purge unfinished)', { linked: false, pending: true }],
  ['both', { linked: true, marker: true, pending: true }],
])('a reconnect over %s', (_name, state) => {
  it('purges first, then stores the new token and clears both markers', async () => {
    const userId = await seed(state);
    const seen = tokenAtPurge(userId);

    const res = await callback(userId);

    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    expect(seen).toEqual([null]); // the purge ran once, before the new token was stored
    expect(await rowsOf(userId)).toEqual({ sessions: 0, serveEvents: 0, profiles: 0 });
    const user = await User.findById(userId);
    expect(user.getToken('spotifyToken')).toMatchObject({ accessToken: 'new-at', refreshToken: 'new-rt' });
    expect(user.musicProvider).toBe('spotify');
    expect(user.spotifyErasurePendingAt).toBeNull();
    expect(user.spotifyRevocationSuspectedAt).toBeNull();
  });
});

it('a purge that throws stores no token and redirects with spotify_failed; the erasure stays owed', async () => {
  const userId = await seed({ linked: true, marker: true });
  jest.spyOn(ServeEvent, 'deleteMany').mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'MongoNetworkError' }));

  const res = await callback(userId);

  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_failed');
  const user = await User.findById(userId).lean();
  expect(user.spotifyToken).toBeNull(); // neither the old grant nor the new one
  expect(user.spotifyErasurePendingAt).toBeInstanceOf(Date);
  expect(await ServeEvent.countDocuments({ userId })).toBe(1);
});

it('a clean user is unaffected: no purge, the token is stored', async () => {
  const userId = await seed({ linked: false });
  const del = jest.spyOn(ServeEvent, 'deleteMany');

  const res = await callback(userId);

  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
  expect(del).not.toHaveBeenCalled();
  expect(await rowsOf(userId)).toEqual({ sessions: 1, serveEvents: 1, profiles: 1 });
  expect((await User.findById(userId)).getToken('spotifyToken').refreshToken).toBe('new-rt');
});

// Architect 2 / SEC365-3 (at 4df7b53): the callback loaded the user clean, then the daily run marked the
// OLD grant while the code exchange was in flight. The settle is decided on a fresh read made after
// getProfile and right before the token is stored, so the old grant's data is still purged first.
it('a mark that lands during the code exchange is settled: purge first, then the new token', async () => {
  const userId = await seed({ linked: true });
  axios.get.mockImplementationOnce(async () => {
    await User.updateOne({ _id: userId }, { $set: { spotifyRevocationSuspectedAt: new Date() } });
    return { data: { id: 'sp-user', display_name: 'X' } };
  });
  const seen = tokenAtPurge(userId);

  const res = await callback(userId);

  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
  expect(seen).toEqual([null]); // the purge ran once, before the new token was stored
  expect(await rowsOf(userId)).toEqual({ sessions: 0, serveEvents: 0, profiles: 0 });
  const user = await User.findById(userId);
  expect(user.getToken('spotifyToken').refreshToken).toBe('new-rt');
  expect(user.spotifyRevocationSuspectedAt).toBeNull();
  expect(user.spotifyErasurePendingAt).toBeNull();
});

// RA-5 (the resilience-auditor at d2ee81a): a mark that lands after that fresh read, before the save.
// Assigning null over the in-memory null is not a modification, so a plain save would leave that marker
// on the NEW link.
it('a marker written after the settle read is still cleared by the relink', async () => {
  const userId = await seed({ linked: true });
  const realFindById = User.findById.bind(User);
  jest.spyOn(User, 'findById').mockImplementation((id, projection, ...rest) => {
    const q = realFindById(id, projection, ...rest);
    if (projection === undefined) return q;
    return q.then(async (doc) => {
      await User.updateOne({ _id: userId }, { $set: { spotifyRevocationSuspectedAt: new Date() } });
      return doc;
    });
  });

  const res = await callback(userId);

  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
  User.findById.mockRestore();
  const user = await User.findById(userId);
  expect(user.getToken('spotifyToken').refreshToken).toBe('new-rt');
  expect(user.spotifyRevocationSuspectedAt).toBeNull();
});

describe('settleSpotifyBeforeLink', () => {
  it('does nothing for a clean user', async () => {
    const userId = await seed({ linked: true });
    await expect(settleSpotifyBeforeLink(userId)).resolves.toEqual({ settled: false });
    expect(await rowsOf(userId)).toEqual({ sessions: 1, serveEvents: 1, profiles: 1 });
    expect((await User.findById(userId).lean()).spotifyToken).not.toBeNull();
  });

  it('unlinks and purges a marked user, then reports it settled', async () => {
    const userId = await seed({ linked: true, marker: true });
    await expect(settleSpotifyBeforeLink(userId)).resolves.toMatchObject({ settled: true });
    const u = await User.findById(userId).lean();
    expect(u).toMatchObject({ spotifyToken: null, spotifyErasurePendingAt: null, spotifyRevocationSuspectedAt: null });
    expect(await rowsOf(userId)).toEqual({ sessions: 0, serveEvents: 0, profiles: 0 });
  });
});
