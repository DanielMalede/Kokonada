'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// BE-783 (SEC-BP-13, RA-210's remainder): the title lookup's two limits were counted in each server process, so two
// servers doubled the 120 tracks a minute and a Spotify 429 seen by one server did not hold the other. They are now kept in
// the shared store (Redis), in the house pattern of the login throttle: Redis is authoritative while it answers, the process's
// own state mirrors it and answers alone when Redis is absent or errors, never as "no limit". Each case runs TWO server
// processes (separate module registries) over ONE stateful fake Redis and one fake Spotify per process.

let mockRedis = null; // what getRedis() answers: the fake, or null for "no Redis"
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {} }));
jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }), findById: jest.fn() }));

const { createCounterRedis } = require('./helpers/redisCounterFake');

const idOf = (n) => `T${String(n).padStart(21, '0')}`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => idOf(from + i));
const userOf = (id) => ({ _id: id, getToken: () => ({ accessToken: 'at-secret', refreshToken: 'rt', expiresAt: Date.now() + 3_600_000 }) });
const httpError = (status, headers = {}) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data: {}, headers } });
const track = (id) => ({ id, name: `Title ${id.slice(-3)}`, artists: [{ name: 'A' }], album: { images: [{ url: 'https://i.scdn.co/image/m', width: 300 }] } });

// One server process: its own module registry (its own in-process maps and pauses), its own axios.
function serverProcess() {
  let p;
  jest.isolateModules(() => {
    const axios = require('axios');
    axios.get.mockImplementation(async (url) => ({ data: track(url.split('/').pop()) }));
    p = { axios, titles: require('../app/services/set/momentTrackTitles'), limits: require('../app/services/set/titlesLimits'), spotify: require('../app/services/spotify') };
  });
  return p;
}
const trackCalls = (p) => p.axios.get.mock.calls.filter(([u]) => /\/tracks\//.test(u)).length;

let now;
let redis;
beforeEach(() => {
  now = 1_900_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  redis = createCounterRedis();
  mockRedis = redis;
});
afterEach(() => { jest.restoreAllMocks(); mockRedis = null; });

describe('the budget is shared: 120 tracks a minute a user across every server', () => {
  test('server A takes 100, server B is refused 50 more, and the refused look consumed nothing', async () => {
    const a = serverProcess();
    const b = serverProcess();
    const u = userOf('user-1');
    expect((await a.titles.fetchTitles(u, range(1, 100))).complete).toBe(true);
    const refused = await b.titles.fetchTitles(u, range(101, 150)).catch((e) => e);
    expect(refused).toMatchObject({ closed: 'RATE_LIMITED' });
    expect(refused.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(refused.retryAfterSec).toBeLessThanOrEqual(60);
    expect(trackCalls(b)).toBe(0); // B asked Spotify nothing
    // the refusal gave its tracks back: 20 are left for B
    expect((await b.titles.fetchTitles(u, range(101, 120))).complete).toBe(true);
    expect(trackCalls(b)).toBe(20);
    await expect(a.titles.fetchTitles(u, range(121, 121))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
  });

  test('another user is not affected, and the minute renews the budget on every server', async () => {
    const a = serverProcess();
    const b = serverProcess();
    await a.titles.fetchTitles(userOf('user-1'), range(1, 100));
    expect((await b.titles.fetchTitles(userOf('user-2'), range(1, 100))).complete).toBe(true);
    await expect(b.titles.fetchTitles(userOf('user-1'), range(101, 150))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
    now += 60_001;
    expect((await b.titles.fetchTitles(userOf('user-1'), range(101, 150))).complete).toBe(true);
  });

  test('the key names a keyed pseudonym, never the id, and always has a life of at most a minute', async () => {
    const a = serverProcess();
    await a.titles.fetchTitles(userOf('507f1f77bcf86cd799439011'), range(1, 3));
    const keys = [...redis.store.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^titles:budget:[A-Za-z0-9_-]{22}$/);
    expect(keys[0]).not.toContain('507f1f77bcf86cd799439011');
    const ttl = await redis.pttl(keys[0]);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60_000);
    expect(await redis.get(keys[0])).toBe('3');
  });

  // BE-861: DECRBY on a key whose minute has just ended makes it anew, with no life. SET NX then never gives it one, so the
  // count only grew and the user was refused for good.
  test('a give-back that lands after its minute ended leaves a count with a life at the next look, never one for good', async () => {
    const a = serverProcess();
    const u = userOf('user-1');
    await a.titles.fetchTitles(u, range(1, 100));
    const [key] = [...redis.store.keys()];
    const giveBack = redis.decrby;
    redis.decrby = async (...args) => { now += 60_001; return giveBack(...args); }; // the minute ends just before the give-back
    await expect(a.titles.fetchTitles(u, range(101, 150))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
    redis.decrby = giveBack;
    expect(await redis.pttl(key)).toBe(-1); // the state this case is about
    expect((await a.titles.fetchTitles(u, range(101, 110))).complete).toBe(true);
    expect(await redis.pttl(key)).toBe(60_000);
  });

  test('a full count without a life refuses for a minute at most', async () => {
    const a = serverProcess();
    const u = userOf('user-1');
    await a.titles.fetchTitles(u, range(1, 1));
    const [key] = [...redis.store.keys()];
    await redis.set(key, 120); // no PX
    await expect(a.titles.fetchTitles(u, range(2, 3))).rejects.toMatchObject({ closed: 'RATE_LIMITED', retryAfterSec: 60 });
    now += 60_001;
    expect((await a.titles.fetchTitles(u, range(2, 3))).complete).toBe(true);
  });

  test('only the tracks that would be asked count: a repeated and a bad id cost nothing', async () => {
    const a = serverProcess();
    await a.titles.fetchTitles(userOf('user-1'), [idOf(1), idOf(1), 'not-an-id', idOf(2)]);
    expect(await redis.get([...redis.store.keys()][0])).toBe('2');
  });
});

describe('the pause is shared: a Spotify 429 on one server holds the title lookup on every server', () => {
  test('A meets a 429 with Retry-After 30; B is refused SPOTIFY_BUSY with no request, until it ends', async () => {
    const a = serverProcess();
    const b = serverProcess();
    a.axios.get.mockImplementation(async () => { throw httpError(429, { 'retry-after': '30' }); });
    await expect(a.titles.fetchTitles(userOf('user-1'), range(1, 5))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY' });
    const refused = await b.titles.fetchTitles(userOf('user-2'), range(1, 3)).catch((e) => e);
    expect(refused).toMatchObject({ closed: 'SPOTIFY_BUSY' });
    expect(refused.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(refused.retryAfterSec).toBeLessThanOrEqual(30);
    expect(trackCalls(b)).toBe(0);
    // it ends with its Retry-After, for B too
    now += 31_000;
    expect((await b.titles.fetchTitles(userOf('user-2'), range(1, 3))).complete).toBe(true);
  });

  test('the pause is the app\'s alone to hold: search and discovery on B keep running', async () => {
    const a = serverProcess();
    const b = serverProcess();
    a.axios.get.mockImplementation(async () => { throw httpError(429, { 'retry-after': '30' }); });
    await a.titles.fetchTitles(userOf('user-1'), range(1, 2)).catch(() => {});
    await b.titles.fetchTitles(userOf('user-2'), range(1, 2)).catch(() => {});
    expect(b.spotify.searchPaused()).toBe(false);
    expect(b.spotify.discoveryPaused()).toBe(false);
  });

  test('a shorter Retry-After never shortens a longer pause', async () => {
    const a = serverProcess();
    await a.limits.sharePause(60_000);
    await a.limits.sharePause(5_000);
    expect(await a.limits.sharedPauseRemainingMs()).toBeGreaterThan(55_000);
  });
});

describe('Redis absent or failing: each limit falls back to the process\'s own count, never to "no limit"', () => {
  test('no Redis: the budget still holds, per process (two servers would each allow 120: the documented price)', async () => {
    mockRedis = null;
    const a = serverProcess();
    expect((await a.titles.fetchTitles(userOf('user-1'), range(1, 100))).complete).toBe(true);
    await expect(a.titles.fetchTitles(userOf('user-1'), range(101, 150))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
    expect(trackCalls(a)).toBe(100);
  });

  test('no Redis: the pause holds in the process that saw the 429', async () => {
    mockRedis = null;
    const a = serverProcess();
    a.axios.get.mockImplementation(async () => { throw httpError(429, { 'retry-after': '30' }); });
    await a.titles.fetchTitles(userOf('user-1'), range(1, 2)).catch(() => {});
    const seen = a.axios.get.mock.calls.length;
    await expect(a.titles.fetchTitles(userOf('user-1'), range(3, 4))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY' });
    expect(a.axios.get.mock.calls.length).toBe(seen);
  });

  test('Redis drops mid-minute: what the process already counted still counts, and a look over the line is refused', async () => {
    const a = serverProcess();
    await a.titles.fetchTitles(userOf('user-1'), range(1, 100)); // answered by Redis, mirrored in the process
    redis.outage.on = true;
    await expect(a.titles.fetchTitles(userOf('user-1'), range(101, 150))).rejects.toMatchObject({ closed: 'RATE_LIMITED' });
    expect((await a.titles.fetchTitles(userOf('user-1'), range(101, 120))).complete).toBe(true); // 20 left locally
  });

  test('Redis down from the start: a pause read does not throw, and the budget is the process\'s own', async () => {
    redis.outage.on = true;
    const a = serverProcess();
    expect(await a.limits.sharedPauseRemainingMs()).toBe(0);
    expect((await a.titles.fetchTitles(userOf('user-1'), range(1, 3))).complete).toBe(true); // no pause: the budget is the process's own
    // A pause shared with Redis down is still held by this process (the pause it saw), and it ends by itself at its own time.
    // The first version of this case shared a pause and then expected a look to pass inside it: the pause was right, the case was wrong.
    await expect(a.limits.sharePause(30_000)).resolves.toBeUndefined();
    expect(await a.limits.sharedPauseRemainingMs()).toBe(30_000);
    const asked = trackCalls(a);
    await expect(a.titles.fetchTitles(userOf('user-2'), range(4, 6))).rejects.toMatchObject({ closed: 'SPOTIFY_BUSY' });
    expect(trackCalls(a)).toBe(asked); // nothing was asked of Spotify inside the pause
    now += 30_001;
    expect(await a.limits.sharedPauseRemainingMs()).toBe(0);
    expect((await a.titles.fetchTitles(userOf('user-2'), range(4, 6))).complete).toBe(true);
  });

  test('a Retry-After beyond a day is held for a day at most, on every server, like the pause in spotify.js', async () => {
    const a = serverProcess();
    const b = serverProcess();
    await a.limits.sharePause(30 * 86_400_000);
    expect(await a.limits.sharedPauseRemainingMs()).toBe(86_400_000);
    expect(await b.limits.sharedPauseRemainingMs()).toBe(86_400_000);
    now += 86_400_001;
    expect(await a.limits.sharedPauseRemainingMs()).toBe(0);
    expect(await b.limits.sharedPauseRemainingMs()).toBe(0);
  });

  test('a client that lacks a command is a defect: it is raised, not answered from the process\'s own count', async () => {
    mockRedis = { multi: () => { throw new TypeError('redis.multi is not a function'); } };
    const a = serverProcess();
    await expect(a.titles.fetchTitles(userOf('user-1'), range(1, 3))).rejects.toBeInstanceOf(TypeError);
    expect(trackCalls(a)).toBe(0);
  });
});
