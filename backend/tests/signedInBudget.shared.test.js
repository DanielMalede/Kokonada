'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// BE-859: the general limit of a signed-in call, one account on every server, under a ceiling for its address. Redis is
// authoritative while it answers; the process's own count mirrors it and answers alone when Redis is absent or errors. Each
// case runs server processes (separate module registries) over ONE stateful fake Redis. The numbers are
// docs/contracts/parameters.md P-38, written out: never read from the module under test.

let mockRedis = null; // what getRedis() answers: the fake, or null for "no Redis"
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis }));

const { createCounterRedis } = require('./helpers/redisCounterFake');

const WINDOW_MS = 15 * 60_000;
const PER_ACCOUNT = 300;
const PER_ADDRESS = 1000;
const HOME = '203.0.113.7';
const AWAY = '203.0.113.8';

function serverProcess() {
  let p;
  jest.isolateModules(() => { p = require('../app/services/limits/signedInBudget'); });
  return p;
}
const take = async (p, user, address, n) => {
  let last;
  for (let i = 0; i < n; i += 1) last = await p.takeSignedIn(user, address); // eslint-disable-line no-await-in-loop -- in order
  return last;
};
const held = async (kind) => Promise.all([...redis.store.keys()].filter((k) => k.startsWith(`api-budget:${kind}:`)).map((k) => redis.get(k)));

let now;
let redis;
beforeEach(() => {
  now = 1_900_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  redis = createCounterRedis();
  mockRedis = redis;
});
afterEach(() => { jest.restoreAllMocks(); mockRedis = null; });

test('300 in 15 minutes for one account over two servers and two addresses, then refused with the wait', async () => {
  const a = serverProcess();
  const b = serverProcess();
  expect(await take(a, 'user-1', HOME, 200)).toEqual({ ok: true });
  expect(await take(b, 'user-1', AWAY, PER_ACCOUNT - 200)).toEqual({ ok: true });
  now += 60_000;
  for (const p of [a, b]) expect(await p.takeSignedIn('user-1', HOME)).toEqual({ ok: false, retryAfterSec: (WINDOW_MS - 60_000) / 1000 });
  expect(await a.takeSignedIn('user-2', HOME)).toEqual({ ok: true }); // the second phone in the same home
  now += WINDOW_MS - 60_000 + 1;
  expect(await b.takeSignedIn('user-1', HOME)).toEqual({ ok: true });
});

test('1,000 in 15 minutes is the ceiling of an address over all its accounts; elsewhere the refused account still has its own', async () => {
  const a = serverProcess();
  for (const user of ['user-1', 'user-2', 'user-3']) expect(await take(a, user, HOME, PER_ACCOUNT)).toEqual({ ok: true }); // eslint-disable-line no-await-in-loop
  expect(await take(a, 'user-4', HOME, PER_ADDRESS - 3 * PER_ACCOUNT)).toEqual({ ok: true });
  expect((await take(serverProcess(), 'user-4', HOME, 250)).ok).toBe(false);
  // The 250 refusals took nothing from the account: 200 of its 300 are left at another address.
  expect(await take(a, 'user-4', AWAY, PER_ACCOUNT - 100)).toEqual({ ok: true });
  expect((await a.takeSignedIn('user-4', AWAY)).ok).toBe(false);
});

test('an account over its own line takes nothing from the ceiling of its address', async () => {
  const a = serverProcess();
  await take(a, 'user-1', HOME, PER_ACCOUNT + 50);
  expect(await held('address')).toEqual([String(PER_ACCOUNT)]);
});

test('the keys name neither the account nor the address, and live 15 minutes', async () => {
  const id = '507f1f77bcf86cd799439011';
  await serverProcess().takeSignedIn(id, HOME);
  const keys = [...redis.store.keys()].sort();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toMatch(/^api-budget:account:[A-Za-z0-9_-]{22}$/);
  expect(keys[1]).toMatch(/^api-budget:address:[A-Za-z0-9_-]{22}$/);
  expect(keys.join()).not.toContain(id);
  expect(keys.join()).not.toContain(HOME);
  for (const k of keys) expect(await redis.pttl(k)).toBe(WINDOW_MS); // eslint-disable-line no-await-in-loop
});

test('a count left without a life gets one, so nobody stays refused for good', async () => {
  const a = serverProcess();
  await a.takeSignedIn('user-1', HOME);
  const key = [...redis.store.keys()].find((k) => k.includes(':account:'));
  await redis.set(key, PER_ACCOUNT); // no PX: what a give-back leaves when the window ends just before it
  expect((await a.takeSignedIn('user-1', HOME)).ok).toBe(false);
  expect(await redis.pttl(key)).toBe(WINDOW_MS);
  now += WINDOW_MS + 1;
  expect(await a.takeSignedIn('user-1', HOME)).toEqual({ ok: true });
});

test('BE-874: the owner\'s own acts: 100 for the account at one address, apart from its 300, and 1,000 for the address over all accounts', async () => {
  const a = serverProcess();
  await take(a, 'user-1', AWAY, PER_ACCOUNT);
  const acts = async (p, user, address, n) => { let last; for (let i = 0; i < n; i += 1) last = await p.takeOwnAct(user, address); return last; }; // eslint-disable-line no-await-in-loop
  expect(await acts(a, 'user-1', AWAY, 100)).toEqual({ ok: true });
  expect(await serverProcess().takeOwnAct('user-1', AWAY)).toEqual({ ok: false, retryAfterSec: WINDOW_MS / 1000 });
  expect(await a.takeOwnAct('user-1', HOME)).toEqual({ ok: true });
  for (let i = 0; i < 9; i += 1) expect(await acts(a, `many-${i}`, AWAY, 100)).toEqual({ ok: true }); // eslint-disable-line no-await-in-loop
  expect((await a.takeOwnAct('many-new', AWAY)).ok).toBe(false);
  for (const k of redis.store.keys()) expect(k).toMatch(/^api-budget:(account|address|own|own-address):[A-Za-z0-9_-]{22}$/);
});

describe('Redis absent or failing: the process\'s own count, never "no limit"', () => {
  test('no Redis: both lines hold in the process', async () => {
    mockRedis = null;
    const a = serverProcess();
    for (const user of ['user-1', 'user-2', 'user-3']) {
      expect(await take(a, user, HOME, PER_ACCOUNT)).toEqual({ ok: true }); // eslint-disable-line no-await-in-loop
      expect(await a.takeSignedIn(user, HOME)).toEqual({ ok: false, retryAfterSec: WINDOW_MS / 1000 }); // eslint-disable-line no-await-in-loop
    }
    expect(await take(a, 'user-4', HOME, PER_ADDRESS - 3 * PER_ACCOUNT)).toEqual({ ok: true });
    expect((await a.takeSignedIn('user-4', HOME)).ok).toBe(false);
    expect(await a.takeSignedIn('user-4', AWAY)).toEqual({ ok: true });
  });

  test('Redis drops in the middle: what the process already counted still counts', async () => {
    const a = serverProcess();
    await take(a, 'user-1', HOME, PER_ACCOUNT - 1);
    redis.outage.on = true;
    expect(await a.takeSignedIn('user-1', HOME)).toEqual({ ok: true });
    expect((await a.takeSignedIn('user-1', HOME)).ok).toBe(false);
  });

  test('a client that lacks a command is a defect: it is raised, not answered from the own count', async () => {
    mockRedis = { multi: () => { throw new TypeError('redis.multi is not a function'); } };
    await expect(serverProcess().takeSignedIn('user-1', HOME)).rejects.toBeInstanceOf(TypeError);
  });
});
