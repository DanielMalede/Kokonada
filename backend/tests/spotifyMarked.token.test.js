'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R3: getValidToken / withFreshToken, the one door every
// Spotify call of the app goes through (the token, play and saved-tracks routes, the session playlist,
// generation). For an account marked as a suspected revocation it never hands out the stored access
// token, however fresh: it forces ONE refresh first. If Spotify accepts it, the grant is alive, so the
// mark is cleared (in the database by the token write, and on the doc in hand) and the call goes on;
// if not, it throws and nothing reaches Spotify's Web API. An unmarked account is unchanged.
//
// Real MongoDB, the real spotify service; only Spotify's endpoints (axios) are faked.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
// A stateful Redis fake with real TTL semantics: `set(k, v, 'EX', s)` expires s seconds later on the
// fake's own clock, which a test moves with `advance(ms)` (the app's and the driver's clocks are untouched).
jest.mock('../app/config/redis', () => {
  const store = new Map();
  let skewMs = 0;
  const now = () => Date.now() + skewMs;
  const live = (k) => {
    const e = store.get(k);
    if (e && e.expiresAt != null && e.expiresAt <= now()) store.delete(k);
    return store.get(k);
  };
  const fake = {
    get: jest.fn(async (k) => live(k)?.value ?? null),
    set: jest.fn(async (k, v, mode, ttl) => {
      store.set(k, { value: String(v), expiresAt: mode === 'EX' ? now() + ttl * 1000 : null });
      return 'OK';
    }),
    del: jest.fn(async (...keys) => keys.reduce((n, k) => n + (store.delete(k) ? 1 : 0), 0)),
    ttl: jest.fn(async (k) => { const e = live(k); return e ? Math.ceil((e.expiresAt - now()) / 1000) : -2; }),
  };
  let enabled = true;
  return {
    getRedis: jest.fn(() => (enabled ? fake : null)),
    __fake: fake,
    __store: store,
    __advance: (ms) => { skewMs += ms; },
    __reset: () => { store.clear(); skewMs = 0; enabled = true; },
    __disable: () => { enabled = false; },
  };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const spotify = require('../app/services/spotify');
const redis = require('../app/config/redis');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_marked_token_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await User.deleteMany({});
  axios.post.mockReset();
  redis.__reset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const MARKED_AT = new Date('2026-12-08T10:00:00Z');
const invalidGrant = () => Object.assign(new Error('Request failed with status code 400'), {
  response: { status: 400, data: { error: 'invalid_grant' } },
});
const tokenAnswer = (at, rt) => ({ data: { access_token: at, refresh_token: rt, expires_in: 3600 } });

// A FRESH stored access token (an hour left): without the mark, getValidToken would return it as is.
async function linkedUser({ marked }) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'k@example.test', musicProvider: 'spotify',
    spotifyRevocationSuspectedAt: marked ? MARKED_AT : null,
  });
  user.setToken('spotifyToken', { accessToken: 'stored-at', refreshToken: 'rt-1', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id);
}

describe('getValidToken on a marked account', () => {
  it('never returns the stored token: it refreshes first, and a refresh Spotify accepts clears the mark', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));

    await expect(spotify.getValidToken(user)).resolves.toBe('fresh-at');

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(user.spotifyRevocationSuspectedAt).toBeNull();
    const stored = await User.findById(user._id);
    expect(stored.spotifyRevocationSuspectedAt).toBeNull();
    expect(stored.getToken('spotifyToken').accessToken).toBe('fresh-at');
    // Once cleared, the next call is the ordinary path again: the fresh token, no second refresh.
    await expect(spotify.getValidToken(user)).resolves.toBe('fresh-at');
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('throws reconnect_required when Spotify still refuses, keeping the first mark date and the token', async () => {
    const user = await linkedUser({ marked: true });
    const blobBefore = user.spotifyToken.blob;
    axios.post.mockRejectedValueOnce(invalidGrant());

    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });

    const stored = await User.findById(user._id).lean();
    expect(stored.spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
    expect(stored.spotifyToken.blob).toBe(blobBefore);
  });

  it('throws on a transient failure too, and the mark stays', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }));

    await expect(spotify.getValidToken(user)).rejects.toThrow();

    expect((await User.findById(user._id).lean()).spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
    expect(user.spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
  });

  it('an unmarked account with a fresh token is unchanged: no refresh', async () => {
    const user = await linkedUser({ marked: false });
    await expect(spotify.getValidToken(user)).resolves.toBe('stored-at');
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('withFreshToken on a marked account', () => {
  it('never runs the Spotify call when the forced refresh fails', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(invalidGrant());
    const call = jest.fn();

    await expect(spotify.withFreshToken(user, call)).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(call).not.toHaveBeenCalled();
  });

  it('runs it with the refreshed token when Spotify accepts the refresh', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));
    const call = jest.fn().mockResolvedValue('ok');

    await expect(spotify.withFreshToken(user, call)).resolves.toBe('ok');
    expect(call).toHaveBeenCalledWith('fresh-at');
  });
});

// compliance-auditor C1 at d7b2f30 (Spotify: a refresh after invalid_grant "won't help"; Terms IV.2.4(b):
// no excessive calls). A marked account's forced refresh that Spotify REFUSES is remembered for a
// cooldown (MARKED_REFRESH_COOLDOWN_S, at least 15 min), and inside it getValidToken answers
// reconnect_required without calling Spotify. Only a refusal is remembered, never a transient failure.
// Without Redis it calls as before. The daily re-check (refreshStoredToken) ignores the cooldown.
describe('C1: the forced refresh of a marked account is bounded by a cooldown after a refusal', () => {
  const tokenCalls = () => axios.post.mock.calls.length;

  it('is at least 15 minutes', () => {
    expect(spotify.MARKED_REFRESH_COOLDOWN_S).toBeGreaterThanOrEqual(15 * 60);
  });

  it('N requests inside the cooldown make exactly one token-endpoint call, each answering reconnect_required', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValue(invalidGrant());

    for (let i = 0; i < 5; i += 1) {
      const fresh = await User.findById(user._id);
      await expect(spotify.getValidToken(fresh)).rejects.toMatchObject({ code: 'reconnect_required' });
    }
    expect(tokenCalls()).toBe(1);
    // C3: the first mark date never moves.
    expect((await User.findById(user._id).lean()).spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
  });

  it('after the cooldown, one more call', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValue(invalidGrant());
    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });

    redis.__advance(spotify.MARKED_REFRESH_COOLDOWN_S * 1000 - 1000);
    await expect(spotify.getValidToken(await User.findById(user._id))).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(tokenCalls()).toBe(1);

    redis.__advance(2000);
    await expect(spotify.getValidToken(await User.findById(user._id))).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(tokenCalls()).toBe(2);
  });

  it('a success clears the mark and the cooldown', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(invalidGrant());
    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(redis.__store.size).toBe(1);

    // The daily re-check (below) is what reaches Spotify inside the cooldown; here Spotify accepts.
    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));
    redis.__advance(spotify.MARKED_REFRESH_COOLDOWN_S * 1000 + 1000);
    await expect(spotify.getValidToken(await User.findById(user._id))).resolves.toBe('fresh-at');

    expect((await User.findById(user._id).lean()).spotifyRevocationSuspectedAt).toBeNull();
    expect(redis.__store.size).toBe(0);
  });

  it('a cooldown left by an earlier token never holds a new one (a reconnect, then a new mark)', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(invalidGrant());
    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });
    const relinked = await User.findById(user._id);
    relinked.setToken('spotifyToken', { accessToken: 'new-at', refreshToken: 'rt-new', expiresAt: Date.now() + 3600e3 });
    await relinked.save();

    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));
    await expect(spotify.getValidToken(await User.findById(user._id))).resolves.toBe('fresh-at');
    expect(tokenCalls()).toBe(2);
  });

  it('a transient failure is not remembered: the next request calls again', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }));
    await expect(spotify.getValidToken(user)).rejects.toThrow();
    expect(redis.__store.size).toBe(0);

    axios.post.mockRejectedValueOnce(invalidGrant());
    await expect(spotify.getValidToken(await User.findById(user._id))).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(tokenCalls()).toBe(2);
  });

  it('the daily re-check (refreshStoredToken) still calls inside the cooldown', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValue(invalidGrant());
    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });

    await expect(spotify.refreshStoredToken(await User.findById(user._id))).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(tokenCalls()).toBe(2);
  });

  it('without Redis it calls as before (fails open toward the check)', async () => {
    redis.__disable();
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValue(invalidGrant());
    for (let i = 0; i < 3; i += 1) {
      await expect(spotify.getValidToken(await User.findById(user._id))).rejects.toMatchObject({ code: 'reconnect_required' });
    }
    expect(tokenCalls()).toBe(3);
  });

  it('an unreadable Redis also calls as before, and a refusal there still throws', async () => {
    const user = await linkedUser({ marked: true });
    redis.__fake.get.mockRejectedValueOnce(new Error('redis down'));
    redis.__fake.set.mockRejectedValueOnce(new Error('redis down'));
    axios.post.mockRejectedValue(invalidGrant());
    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(tokenCalls()).toBe(1);
  });
});
