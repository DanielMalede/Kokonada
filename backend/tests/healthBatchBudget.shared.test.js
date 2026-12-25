'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// BE-857 (W-4): the health upload's own budget, one account on every server. Redis is authoritative while it answers; the
// process's own count mirrors it and answers alone when Redis is absent or errors, never as "no limit". Each case runs
// server processes (separate module registries) over ONE stateful fake Redis. The numbers are docs/contracts/parameters.md
// P-37, written out: never read from the module under test.

let mockRedis = null; // what getRedis() answers: the fake, or null for "no Redis"
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis }));

const { createCounterRedis } = require('./helpers/redisCounterFake');

const QUARTER_MS = 15 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const PER_QUARTER = 300;
const PER_DAY = 1500;
const PER_ADDRESS = 1000; // BE-874
const HOME = '203.0.113.7';

function serverProcess() {
  let p;
  jest.isolateModules(() => { p = require('../app/services/wearable/healthBatchBudget'); });
  return p;
}
const take = async (p, user, n) => {
  let last;
  for (let i = 0; i < n; i += 1) last = await p.takeBatch(user, HOME); // eslint-disable-line no-await-in-loop -- in order, as the phone sends
  return last;
};

let now;
let redis;
beforeEach(() => {
  now = 1_900_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  redis = createCounterRedis();
  mockRedis = redis;
});
afterEach(() => { jest.restoreAllMocks(); mockRedis = null; });

describe('one budget for the account, on every server', () => {
  test('300 requests in 15 minutes over two servers; the next is refused on both, with the wait', async () => {
    const a = serverProcess();
    const b = serverProcess();
    expect(await take(a, 'user-1', 200)).toEqual({ ok: true });
    expect(await take(b, 'user-1', PER_QUARTER - 200)).toEqual({ ok: true });
    now += 60_000;
    for (const p of [a, b]) expect(await p.takeBatch('user-1', HOME)).toEqual({ ok: false, retryAfterSec: (QUARTER_MS - 60_000) / 1000 });
    expect(await b.takeBatch('user-2', HOME)).toEqual({ ok: true }); // another account has its own
    now += QUARTER_MS - 60_000 + 1;
    expect(await b.takeBatch('user-1', HOME)).toEqual({ ok: true });
  });

  test('1,500 in a day is the ceiling, and a refused request takes nothing from it', async () => {
    const a = serverProcess();
    for (let q = 0; q < PER_DAY / PER_QUARTER; q += 1) {
      expect(await take(a, 'user-1', PER_QUARTER)).toEqual({ ok: true });
      expect((await take(a, 'user-1', 50)).ok).toBe(false); // refused by the 15 minutes: the day is not charged
      now += QUARTER_MS + 1;
    }
    const refused = await serverProcess().takeBatch('user-1', HOME);
    expect(refused.ok).toBe(false);
    expect(refused.retryAfterSec).toBeGreaterThan(22 * 3600);
    expect(refused.retryAfterSec).toBeLessThanOrEqual(24 * 3600);
    now += DAY_MS;
    expect(await a.takeBatch('user-1', HOME)).toEqual({ ok: true });
  });

  test('the keys name a keyed pseudonym, never the id, and each has a life no longer than its window', async () => {
    const id = '507f1f77bcf86cd799439011';
    await serverProcess().takeBatch(id, HOME);
    const keys = [...redis.store.keys()].sort();
    expect(keys).toHaveLength(3);
    expect(keys[0]).toMatch(/^health-batch:address:[A-Za-z0-9_-]{22}$/);
    expect(keys.join()).not.toContain(HOME);
    expect(keys[1]).toMatch(/^health-batch:day:[A-Za-z0-9_-]{22}$/);
    expect(keys[2]).toMatch(/^health-batch:quarter:[A-Za-z0-9_-]{22}$/);
    expect(keys.join()).not.toContain(id);
    expect(await redis.pttl(keys[0])).toBe(QUARTER_MS);
    expect(await redis.pttl(keys[1])).toBe(DAY_MS);
    expect(await redis.pttl(keys[2])).toBe(QUARTER_MS);
  });

  test('BE-874: 1,000 in 15 minutes for one address over all its accounts; elsewhere the refused account goes on', async () => {
    const a = serverProcess();
    for (const user of ['user-1', 'user-2', 'user-3']) expect(await take(a, user, PER_QUARTER)).toEqual({ ok: true }); // eslint-disable-line no-await-in-loop
    expect(await take(a, 'user-4', PER_ADDRESS - 3 * PER_QUARTER)).toEqual({ ok: true });
    expect(await serverProcess().takeBatch('user-5', HOME)).toEqual({ ok: false, retryAfterSec: QUARTER_MS / 1000 });
    expect(await a.takeBatch('user-5', '203.0.113.8')).toEqual({ ok: true });
  });

  test('a count left without a life gets one at the next request, so nobody stays refused for good', async () => {
    const a = serverProcess();
    await a.takeBatch('user-1', HOME);
    const quarter = [...redis.store.keys()].find((k) => k.includes(':quarter:'));
    await redis.set(quarter, PER_QUARTER); // no PX: what a give-back leaves when the window ends just before it
    expect((await a.takeBatch('user-1', HOME)).ok).toBe(false);
    expect(await redis.pttl(quarter)).toBe(QUARTER_MS);
    now += QUARTER_MS + 1;
    expect(await a.takeBatch('user-1', HOME)).toEqual({ ok: true });
  });
});

describe('Redis absent or failing: the process\'s own count, never "no limit"', () => {
  test('no Redis: the budget holds in the process', async () => {
    mockRedis = null;
    const a = serverProcess();
    expect(await take(a, 'user-1', PER_QUARTER)).toEqual({ ok: true });
    expect(await a.takeBatch('user-1', HOME)).toEqual({ ok: false, retryAfterSec: QUARTER_MS / 1000 });
    expect(await a.takeBatch('user-2', HOME)).toEqual({ ok: true });
  });

  test('Redis drops in the middle: what the process already counted still counts', async () => {
    const a = serverProcess();
    await take(a, 'user-1', PER_QUARTER - 1);
    redis.outage.on = true;
    expect(await a.takeBatch('user-1', HOME)).toEqual({ ok: true });
    expect((await a.takeBatch('user-1', HOME)).ok).toBe(false);
  });

  test('a client that lacks a command is a defect: it is raised, not answered from the own count', async () => {
    mockRedis = { multi: () => { throw new TypeError('redis.multi is not a function'); } };
    await expect(serverProcess().takeBatch('user-1', HOME)).rejects.toBeInstanceOf(TypeError);
  });
});
