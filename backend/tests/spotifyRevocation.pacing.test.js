'use strict';

// RA-2 and RA-3 (the resilience-auditor at d2ee81a, S2): the 5-day bound must not depend on how long the
// daily pass takes or on Spotify's rate limit.
//   • RA-2: the marked accounts are re-checked and confirmed FIRST, before the general pass spends time
//     on every other linked account; an erasure is stamped when it happens, not with the run's start.
//   • RA-3: a 429 waits for Retry-After (capped; plus jitter) and retries the same account once; five 429s
//     in a row stop the general pass (`ratelimited=`); in the marked phase a past-bound mark gets that one
//     retry before it is forced.
// Real MongoDB, the real spotify service, the real purge. Faked: Spotify's token endpoint (axios) and
// Redis (a stateful key set).

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  const fake = {
    scan: async () => ['0', []],
    // BE-879: ending the account's Spotify sets and dropping their held songs reads the live store (get). No set exists in this test, so
    // nothing is stored; a Redis that cannot even answer is now a failed erasure step (setPools), never a silent pass.
    get: async () => null,
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  return { getRedis: () => fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const ServeEvent = require('../app/models/ServeEvent');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_pacing_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

let events;
let script; // refresh token → array of answers, consumed in order; the last one repeats
beforeEach(async () => {
  await Promise.all([User, ServeEvent].map((M) => M.deleteMany({})));
  events = [];
  script = new Map();
  revocation._setRateLimitWait?.({ capMs: 60_000, jitterMs: 0 });
  axios.post.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    const rt = body.get('refresh_token');
    events.push({ e: `refresh:${rt}`, t: Date.now() });
    const answers = script.get(rt) || ['ok'];
    const a = answers.length > 1 ? answers.shift() : answers[0];
    if (a === 'slow') await new Promise((r) => setTimeout(r, 300));
    if (a === 'grant') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    if (typeof a === 'object' && a.status === 429) {
      throw Object.assign(new Error('429'), { response: { status: 429, headers: a.retryAfter === undefined ? {} : { 'retry-after': a.retryAfter }, data: {} } });
    }
    return { data: { access_token: `at-${rt}`, expires_in: 3600 } };
  });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  revocation._setRateLimitWait?.();
});

async function seed(rt, { markedDaysAgo = null } = {}) {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${rt}-${Math.random()}`, email: 'p@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: rt, expiresAt: Date.now() + 3600e3 });
  if (markedDaysAgo !== null) user.spotifyRevocationSuspectedAt = new Date(Date.now() - markedDaysAgo * DAY);
  await user.save();
  await ServeEvent.create({ userId: user._id, canonicalKey: 'isrc:AAA', servedAt: new Date() });
  return user._id;
}
const lean = (id) => User.findById(id).lean();
function watchErasure() {
  const realUpdateOne = User.updateOne.bind(User);
  jest.spyOn(User, 'updateOne').mockImplementation((filter, update, ...rest) => {
    if (update?.$set && 'spotifyToken' in update.$set && update.$set.spotifyToken === null) events.push({ e: 'unlink', t: Date.now() });
    return realUpdateOne(filter, update, ...rest);
  });
  const realDelete = ServeEvent.deleteMany.bind(ServeEvent);
  jest.spyOn(ServeEvent, 'deleteMany').mockImplementation((...args) => {
    events.push({ e: 'purge', t: Date.now() });
    return realDelete(...args);
  });
}
const at = (name) => events.findIndex((x) => x.e === name);

describe('RA-2: the marked set goes first', () => {
  it('a past-bound mark is erased before the pass spends time on other accounts, stamped when it happened', async () => {
    await seed('rt-slow'); // the lower _id: a single pass would reach it first
    const gone = await seed('rt-gone', { markedDaysAgo: 4 });
    script.set('rt-slow', ['slow']);
    script.set('rt-gone', ['grant']);
    watchErasure();

    const runStart = Date.now() - 3600e3; // the run's own clock started an hour ago
    const r = await revocation.runTokenHealth({ now: runStart });

    expect(r).toMatchObject({ confirmed: 1, checked: 2 });
    expect(at('purge')).toBeGreaterThan(-1);
    expect(at('purge')).toBeLessThan(at('refresh:rt-slow'));
    // Stamped when the erasure happened: after the run reached this account (its re-check), at the latest
    // when the unlink write was sent — never the run's start.
    const erasedAt = (await lean(gone)).spotifyRevocationErasedAt.getTime();
    expect(erasedAt).toBeGreaterThanOrEqual(events[at('refresh:rt-gone')].t);
    expect(erasedAt).toBeLessThanOrEqual(events[at('unlink')].t);
    expect(erasedAt).toBeGreaterThan(runStart + 3000e3);
    expect(await ServeEvent.countDocuments({ userId: gone })).toBe(0);
  });

  it('the run line carries durationMs', async () => {
    await seed('rt-a');
    await revocation.runTokenHealth();
    const line = console.log.mock.calls.map((c) => c.join(' ')).find((l) => l.startsWith('[spotifyRevocation]'));
    expect(line).toMatch(/ durationMs=\d+( |$)/);
  });
});

describe('RA-3: a 429 is paced, never a reason to force', () => {
  it('a 429 with Retry-After pauses the pass before the next refresh', async () => {
    await seed('rt-a');
    script.set('rt-a', [{ status: 429, retryAfter: '1' }, 'ok']);

    const r = await revocation.runTokenHealth();

    const calls = events.filter((x) => x.e === 'refresh:rt-a');
    expect(calls).toHaveLength(2);
    // A 1000 ms timer is scheduled from the event loop's cached clock (uv_now), which can trail
    // Date.now() at the call by up to 1 ms, so the wall-clock gap may read 999 (CI run 48396988781).
    expect(calls[1].t - calls[0].t).toBeGreaterThanOrEqual(1000 - 1);
    expect(r).toMatchObject({ alive: 1, ratelimited: 1, transient: 0 });
  });

  it('the wait is capped (tests shorten the cap)', async () => {
    revocation._setRateLimitWait({ capMs: 50, jitterMs: 0 });
    await seed('rt-a');
    script.set('rt-a', [{ status: 429, retryAfter: '120' }, 'ok']);
    const started = Date.now();
    await revocation.runTokenHealth();
    expect(Date.now() - started).toBeLessThan(5000);
    expect(events.filter((x) => x.e === 'refresh:rt-a')).toHaveLength(2);
  });

  it('five 429s in a row stop the general pass; the accounts after it are not refreshed', async () => {
    revocation._setRateLimitWait({ capMs: 5, jitterMs: 0 });
    for (const rt of ['rt-1', 'rt-2', 'rt-3', 'rt-4', 'rt-5', 'rt-6']) {
      await seed(rt);
      script.set(rt, [{ status: 429, retryAfter: '0' }]);
    }

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ ratelimited: 5, checked: 3, confirmed: 0, forced: 0, marked: 0 });
    expect(events.map((x) => x.e)).toEqual(['refresh:rt-1', 'refresh:rt-1', 'refresh:rt-2', 'refresh:rt-2', 'refresh:rt-3']);
    const line = console.log.mock.calls.map((c) => c.join(' ')).find((l) => l.startsWith('[spotifyRevocation]'));
    expect(line).toMatch(/ ratelimited=5 /);
  });

  // RA-10 (the resilience-auditor at 4df7b53): only the general pass stops on a streak. The marked phase
  // re-checks every marked account, and every 429 there still waits for its (capped) Retry-After.
  it('in the marked phase, every 429 after a streak of five still waits for Retry-After', async () => {
    revocation._setRateLimitWait({ capMs: 40, jitterMs: 0 });
    for (const rt of ['rt-m1', 'rt-m2', 'rt-m3', 'rt-m4']) {
      await seed(rt, { markedDaysAgo: 1 }); // marked, not due: re-checked, never erased
      script.set(rt, [{ status: 429, retryAfter: '1' }]);
    }

    const r = await revocation.runTokenHealth();

    const calls = events.filter((x) => x.e.startsWith('refresh:'));
    expect(calls.map((x) => x.e)).toEqual(['rt-m1', 'rt-m1', 'rt-m2', 'rt-m2', 'rt-m3', 'rt-m3', 'rt-m4', 'rt-m4'].map((rt) => `refresh:${rt}`));
    for (let i = 1; i < calls.length; i += 1) expect(calls[i].t - calls[i - 1].t).toBeGreaterThanOrEqual(38);
    expect(r).toMatchObject({ ratelimited: 8, confirmed: 0, forced: 0 });
  });

  it('a past-bound mark answered 429 is retried once after Retry-After, then forced', async () => {
    revocation._setRateLimitWait({ capMs: 5, jitterMs: 0 });
    const gone = await seed('rt-gone', { markedDaysAgo: 4 });
    script.set('rt-gone', [{ status: 429, retryAfter: '0' }]);

    const r = await revocation.runTokenHealth();

    expect(events.filter((x) => x.e === 'refresh:rt-gone')).toHaveLength(2);
    expect(r).toMatchObject({ confirmed: 1, forced: 1 });
    expect((await lean(gone)).spotifyToken).toBeNull();
  });

  it('a past-bound mark answered 429 and then accepted is cleared, not erased', async () => {
    revocation._setRateLimitWait({ capMs: 5, jitterMs: 0 });
    const kept = await seed('rt-kept', { markedDaysAgo: 4 });
    script.set('rt-kept', [{ status: 429, retryAfter: '0' }, 'ok']);

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ cleared: 1, confirmed: 0, forced: 0 });
    const doc = await lean(kept);
    expect(doc.spotifyRevocationSuspectedAt).toBeNull();
    expect(doc.spotifyToken).not.toBeNull();
  });
});
