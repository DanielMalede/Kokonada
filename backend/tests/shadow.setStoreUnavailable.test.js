'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-11 (#379): REDIS_URL set means a deployment with Redis, possibly several instances. When its client is gone
// (connectRedis failed, config/redis.js answers null), a set door must not quietly run on this instance's
// in-process map, where another instance cannot see the set: it answers SERVER_ERROR. With no REDIS_URL (a dev box,
// single-instance by definition) the map is the store, and its expired entries are swept on a timer that never
// holds the process open.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const registers = require('../app/sockets/handlers.d/set');
const live = require('../app/services/set/liveStore');
const NextPlan = require('../app/models/NextPlan');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_store_unavailable'); });
afterAll(async () => stop());
afterEach(() => { delete process.env.REDIS_URL; live._resetMemory(); });

function connect(userId) {
  const handlers = new Map();
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: userId }, wire: 3 }, on: (e, f) => handlers.set(e, f), emit: () => {} };
  for (const register of registers) register(socket, Object.freeze({ io: null, resolveProvider: async () => 'spotify' }));
  return { call: (event, payload) => new Promise((resolve) => handlers.get(event)(payload, resolve)) };
}

const startPayload = { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' };

test('REDIS_URL set and no client: set_start answers SERVER_ERROR and writes nothing', async () => {
  const { userId } = await makeUser();
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  const c = connect(userId);
  expect(await c.call('set_start', startPayload)).toEqual({ ok: false, code: 'SERVER_ERROR' });
  delete process.env.REDIS_URL;
  expect(await live.keys(`set:pending:${userId}:`)).toEqual([]);
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
});

test('no REDIS_URL: the in-process map serves the set', async () => {
  const { userId } = await makeUser();
  const c = connect(userId);
  expect(await c.call('set_start', startPayload)).toMatchObject({ ok: true });
});

test('the in-process map drops expired entries on its own sweep, never read again', async () => {
  jest.useFakeTimers({ now: 1_000_000, doNotFake: ['nextTick', 'setImmediate'] });
  try {
    for (let i = 0; i < 50; i += 1) await live.set(`set:pending:u${i}:x`, { i }, 10);
    expect(live._memorySize()).toBe(50);
    jest.advanceTimersByTime(11_000 + live.SWEEP_MS);
    expect(live._memorySize()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

test('the sweep timer starts with the first entry and never holds the process open', async () => {
  expect(live._sweepTimer()).toBeNull();
  await live.set('set:pending:u1:x', { i: 1 }, 10);
  expect(live._sweepTimer().hasRef()).toBe(false);
});
