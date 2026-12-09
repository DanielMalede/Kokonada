'use strict';

// BE-376 (the regulatory-researcher on #365 at 4df7b53, F1): the general pass started from the lowest `_id`
// every day, so a pass that stops early (five 429s in a row) left the same accounts at the end unchecked
// day after day. It now resumes after the last account that got an answer — a cursor in Redis with a TTL of
// a few days — and wraps around at the end of the set, so every linked account is checked within a bounded
// number of runs. A missing or unreadable cursor starts from the lowest `_id`. No collection, no index.
//
// Real MongoDB, the real spotify service. Faked: Spotify's token endpoint (axios) and Redis (a stateful key
// map that records each write's TTL).

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
jest.mock('../app/config/redis', () => {
  const keys = new Map();
  const ttls = new Map();
  const fake = {
    __keys: keys,
    __ttls: ttls,
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v, ...opts) => {
      keys.set(k, String(v));
      const ex = opts.findIndex((o) => String(o).toUpperCase() === 'EX');
      ttls.set(k, ex >= 0 ? Number(opts[ex + 1]) : null);
      return 'OK';
    },
    scan: async () => ['0', []],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  let available = true;
  return { getRedis: () => (available ? fake : null), __fake: fake, __setAvailable: (v) => { available = v; } };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const redisMod = require('../app/config/redis');
const revocation = require('../app/services/privacy/spotifyRevocation');

const redis = redisMod.__fake;
jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_cursor_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

let calls;
let script;
beforeEach(async () => {
  await User.deleteMany({});
  redis.__keys.clear();
  redis.__ttls.clear();
  redisMod.__setAvailable(true);
  calls = [];
  script = new Map();
  revocation._setRateLimitWait({ capMs: 1, jitterMs: 0 });
  axios.post.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    const rt = body.get('refresh_token');
    calls.push(rt);
    const answers = script.get(rt) || ['ok'];
    const a = answers.length > 1 ? answers.shift() : answers[0];
    if (a === 429) throw Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '0' }, data: {} } });
    return { data: { access_token: `at-${rt}`, expires_in: 3600 } };
  });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  revocation._setRateLimitWait();
  delete process.env.SPOTIFY_TOKEN_HEALTH_BATCH;
});

// Seeded in order, so the `_id`s ascend rt-1 … rt-n.
async function seed(n) {
  const ids = [];
  for (let i = 1; i <= n; i += 1) {
    const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${i}-${Math.random()}`, email: 'c@example.test', musicProvider: 'spotify' });
    user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: `rt-${i}`, expiresAt: Date.now() + 3600e3 });
    await user.save();
    ids.push(user._id);
  }
  return ids;
}
const rts = (...ns) => ns.map((n) => `rt-${n}`);
const cursorValue = () => [...redis.__keys.entries()].find(([k]) => k.includes('spotifyTokenHealth'))?.[1];

describe('BE-376: the general pass resumes where the last run stopped', () => {
  it('a run stopped by five 429s in a row is picked up by the next run, which reaches the rest', async () => {
    await seed(8);
    for (const n of [3, 4]) script.set(`rt-${n}`, [429, 429, 'ok']);
    script.set('rt-5', [429, 'ok']); // its one 429 ends the streak: the pass stops before its retry

    const first = await revocation.runTokenHealth();
    expect(first).toMatchObject({ ratelimited: 5 });
    expect(calls).toEqual(rts(1, 2, 3, 3, 4, 4, 5)); // stopped: rt-6 … rt-8 never refreshed

    calls = [];
    const second = await revocation.runTokenHealth();
    // Resumed after rt-2, the last account that got an answer (the rate-limited three come first), then
    // wrapped around to the start.
    expect(calls).toEqual(rts(3, 4, 5, 6, 7, 8, 1, 2));
    expect(second).toMatchObject({ checked: 8, alive: 8, ratelimited: 0 });
  });

  it('the cursor is kept in Redis with a TTL of a few days', async () => {
    await seed(3);
    await revocation.runTokenHealth();
    const [[key, ttl]] = [...redis.__ttls.entries()];
    expect(key).toMatch(/spotifyTokenHealth/);
    expect(ttl).toBeGreaterThanOrEqual(2 * 24 * 3600);
    expect(ttl).toBeLessThanOrEqual(7 * 24 * 3600);
    expect(cursorValue()).toMatch(/^[0-9a-f]{24}$/);
  });

  it('wraps around at the end of the set, across batches, each account once', async () => {
    process.env.SPOTIFY_TOKEN_HEALTH_BATCH = '2';
    const ids = await seed(7);
    await redis.set('spotifyTokenHealth:cursor', String(ids[4]), 'EX', 100); // after rt-5

    const r = await revocation.runTokenHealth();

    expect(calls).toEqual(rts(6, 7, 1, 2, 3, 4, 5));
    expect(r).toMatchObject({ checked: 7, alive: 7 });
    // A full circle ends on the account before where it began: the next run starts at the same place.
    expect(cursorValue()).toBe(String(ids[4]));
    calls = [];
    await revocation.runTokenHealth();
    expect(calls).toEqual(rts(6, 7, 1, 2, 3, 4, 5));
  });

  it('a cursor on the last account wraps to the start', async () => {
    const ids = await seed(3);
    await redis.set('spotifyTokenHealth:cursor', String(ids[2]), 'EX', 100);
    await revocation.runTokenHealth();
    expect(calls).toEqual(rts(1, 2, 3));
  });

  it.each([['garbage'], ['{"$gt":""}'], ['']])('an unreadable cursor (%p) starts from the lowest _id', async (v) => {
    await seed(3);
    redis.__keys.set('spotifyTokenHealth:cursor', v);
    await revocation.runTokenHealth();
    expect(calls).toEqual(rts(1, 2, 3));
  });

  it('with Redis unavailable, the pass starts from the lowest _id and the run still completes', async () => {
    await seed(3);
    redisMod.__setAvailable(false);
    const r = await revocation.runTokenHealth();
    expect(calls).toEqual(rts(1, 2, 3));
    expect(r).toMatchObject({ checked: 3, alive: 3 });
  });

  it('a run where no account got an answer leaves the cursor where it was', async () => {
    const ids = await seed(8);
    await redis.set('spotifyTokenHealth:cursor', String(ids[1]), 'EX', 100); // after rt-2
    for (const n of [3, 4, 5]) script.set(`rt-${n}`, [429]);
    await revocation.runTokenHealth();
    expect(calls).toEqual(rts(3, 3, 4, 4, 5));
    expect(cursorValue()).toBe(String(ids[1]));
  });
});
