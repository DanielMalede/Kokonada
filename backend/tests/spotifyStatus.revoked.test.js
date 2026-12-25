'use strict';

// BE-864 (MB-809) — "revoked" is not "expired". GET /api/integrations/status (getIntegrationsStatus, the route the app reads)
// answers `spotifyRevoked`: Spotify refused the grant (a 400 invalid_grant on the refresh, BE-053), so the phone draws the
// prototype's `spRevoked` ("הגישה ל־Spotify בוטלה …") and not the ordinary "expired" row. True from the first refused refresh
// (the token is still stored, the erasure is days away: `spotifyRevocationSuspectedAt`) through the confirmed erasure (the token
// is gone, `spotifyRevocationErasedAt`), and false again after a new link, an in-app disconnect, a refresh that worked, and for
// every failure that is not a revocation (an expired access token, a wrong client id, a 5xx).
//
// Real MongoDB, the real controller, the real spotify service and the real revocation run. Faked: Spotify's endpoints (axios) and Redis.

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
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v) => { keys.set(k, v); return 'OK'; },
    scan: async (_c, _m, pattern) => ['0', [...keys.keys()].filter((k) => globToRegex(pattern).test(k))],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  return { getRedis: () => fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const spotify = require('../app/services/spotify');
const { signOauthState } = require('../app/utils/jwt');
const { getIntegrationsStatus, spotifyDisconnect, spotifyCallback } = require('../app/controllers/integrationsController');
const { runTokenHealth } = require('../app/services/privacy/spotifyRevocation');
const { sweepOwedSpotifyErasures } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_status_revoked_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

// What Spotify's token endpoint answers to a refresh: ok, or one refusal.
let refresh;
const refusal = (status, error) => Object.assign(new Error(String(status)), { response: { status, data: error ? { error } : {} } });
beforeEach(async () => {
  await User.deleteMany({});
  refresh = 'ok';
  axios.post.mockReset();
  axios.get.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    if (body.get('grant_type') === 'refresh_token') {
      if (refresh === 'revoked') throw refusal(400, 'invalid_grant');
      if (refresh === 'client') throw refusal(400, 'invalid_client');
      if (refresh === 'down') throw refusal(503);
    }
    return { data: { access_token: 'new-at', refresh_token: 'new-rt', expires_in: 3600, scope: 'streaming user-library-modify' } };
  });
  axios.get.mockResolvedValue({ data: { id: 'sp', display_name: 'X' } });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function linkedUser({ expiresIn = 3600e3, markedDaysAgo = null } = {}) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'rv@example.test',
    musicProvider: 'spotify', spotifyScopes: 'streaming user-library-modify',
    spotifyRevocationSuspectedAt: markedDaysAgo === null ? null : new Date(Date.now() - markedDaysAgo * DAY),
  });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + expiresIn });
  await user.save();
  return user._id;
}
// As the auth middleware loads it: token blobs stripped.
const authUser = (id) => User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken');
async function status(id) {
  const res = { json: jest.fn() };
  const next = jest.fn();
  await getIntegrationsStatus({ user: await authUser(id) }, res, next);
  expect(next).not.toHaveBeenCalled();
  return res.json.mock.calls[0][0];
}
const view = async (id) => {
  const s = await status(id);
  return { connected: s.spotifyConnected, revoked: s.spotifyRevoked, erased: s.spotifyErasedAfterRefusal };
};
const askForToken = async (id) => spotify.getValidToken(await User.findById(id));

describe('spotifyRevoked over the whole life of a refusal', () => {
  it('a linked user whose grant is fine: not revoked', async () => {
    expect(await view(await linkedUser())).toEqual({ connected: true, revoked: false, erased: false });
  });

  it('a never-connected user: not revoked', async () => {
    const u = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'n@example.test' });
    expect(await view(u._id)).toEqual({ connected: false, revoked: false, erased: false });
  });

  it('an ordinary expired access token that refreshes: not revoked, and the token is renewed', async () => {
    const id = await linkedUser({ expiresIn: -60e3 });
    await expect(askForToken(id)).resolves.toBe('new-at');
    expect(await view(id)).toEqual({ connected: true, revoked: false, erased: false });
  });

  it.each([
    ['a wrong client id (invalid_client)', 'client'],
    ['Spotify down (503)', 'down'],
  ])('an expired token whose refresh fails for %s is expired, not revoked: nothing marks it', async (_n, mode) => {
    const id = await linkedUser({ expiresIn: -60e3 });
    refresh = mode;
    await expect(askForToken(id)).rejects.toBeTruthy();
    expect((await User.findById(id).lean()).spotifyRevocationSuspectedAt).toBeNull();
    expect(await view(id)).toEqual({ connected: true, revoked: false, erased: false });
  });

  it('the first refresh Spotify refuses with invalid_grant: revoked at once, while the token is still stored and the erasure is days away', async () => {
    const id = await linkedUser({ expiresIn: -60e3 });
    refresh = 'revoked';
    await expect(askForToken(id)).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });
    expect(await view(id)).toEqual({ connected: true, revoked: true, erased: false });
  });

  it('a refresh that works again clears it (the grant was alive)', async () => {
    const id = await linkedUser({ expiresIn: -60e3 });
    refresh = 'revoked';
    await expect(askForToken(id)).rejects.toBeTruthy();
    refresh = 'ok';
    await askForToken(id);
    expect(await view(id)).toEqual({ connected: true, revoked: false, erased: false });
  });

  it('after the confirmed erasure the token is gone and it is still revoked, and stays so through the daily sweep', async () => {
    const id = await linkedUser({ markedDaysAgo: 3 });
    refresh = 'revoked';
    const r = await runTokenHealth();
    expect(r.confirmed).toBe(1);
    expect(await view(id)).toEqual({ connected: false, revoked: true, erased: true });
    await sweepOwedSpotifyErasures();
    expect(await view(id)).toEqual({ connected: false, revoked: true, erased: true });
  });

  it('a new link ends it, whether the old grant was only marked or already erased', async () => {
    const marked = await linkedUser({ markedDaysAgo: 1 });
    const erased = await linkedUser({ markedDaysAgo: 3 });
    refresh = 'revoked';
    await runTokenHealth();
    refresh = 'ok';
    for (const id of [marked, erased]) {
      const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
      await spotifyCallback({ query: { code: 'c', state: signOauthState(String(id), 'spotify', { returnTo: 'app' }) } }, res);
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
      expect(await view(id)).toEqual({ connected: true, revoked: false, erased: false });
    }
  });

  it('the person\'s own disconnect of a marked link is a disconnect, not a revocation', async () => {
    const id = await linkedUser({ markedDaysAgo: 1 });
    await spotifyDisconnect({ user: await authUser(id) }, { json: jest.fn() }, jest.fn());
    expect(await view(id)).toEqual({ connected: false, revoked: false, erased: false });
  });
});

// MB-809 (item 3, the prototype's spMarked "מחיקה לפני חיבור"): `spotifyEraseOwed` is true exactly while the server will delete
// what came from Spotify BEFORE a new link is stored (BE-064): an erasure still owed after a disconnect (spotifyErasurePendingAt)
// or a revocation mark that is not erased yet (spotifyRevocationSuspectedAt). The phone shows its "deleted before the new
// connection" sheet from it, not only from its own memory of a recent disconnect.
describe('spotifyEraseOwed', () => {
  const owed = async (id) => (await status(id)).spotifyEraseOwed;

  it('a healthy link and a never-connected account owe nothing', async () => {
    const u = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'n2@example.test' });
    expect(await owed(await linkedUser())).toBe(false);
    expect(await owed(u._id)).toBe(false);
  });

  it('a disconnect whose purge is still owed: true, and false once the daily sweep has finished it', async () => {
    const id = await linkedUser();
    await User.updateOne({ _id: id }, { $set: { spotifyToken: null, musicProvider: null, spotifyErasurePendingAt: new Date(Date.now() - 3600e3) } });
    expect(await owed(id)).toBe(true);
    expect((await status(id)).spotifyConnected).toBe(false);
    await sweepOwedSpotifyErasures();
    expect(await owed(id)).toBe(false);
  });

  it('a clean in-app disconnect (the purge ran before the answer) owes nothing', async () => {
    const id = await linkedUser();
    await spotifyDisconnect({ user: await authUser(id) }, { json: jest.fn() }, jest.fn());
    expect(await owed(id)).toBe(false);
  });

  it('a revocation mark, still linked: true; after the confirmed erasure: false (it is revoked and erased, nothing is left to delete); a new link: false', async () => {
    const id = await linkedUser({ markedDaysAgo: 1 });
    expect(await owed(id)).toBe(true);
    expect((await status(id)).spotifyRevoked).toBe(true);
    const confirmed = await linkedUser({ markedDaysAgo: 3 });
    refresh = 'revoked';
    await runTokenHealth();
    expect(await owed(confirmed)).toBe(false);
    expect((await status(confirmed)).spotifyRevoked).toBe(true);
    refresh = 'ok';
    const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
    await spotifyCallback({ query: { code: 'c', state: signOauthState(String(id), 'spotify', { returnTo: 'app' }) } }, res);
    expect(await owed(id)).toBe(false);
  });
});
