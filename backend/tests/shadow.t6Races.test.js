'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// A client that yields to the event loop on every command, as a socket does, and runs each command atomically when
// it executes: strings (get/set) and hashes (hgetall, MULTI of hincrby/hset/expire, del).
const mockStore = new Map();
const mockTick = () => new Promise((r) => setImmediate(r));
const mockRedis = {
  async set(k, v) { await mockTick(); mockStore.set(k, v); return 'OK'; },
  async get(k) { await mockTick(); return mockStore.has(k) ? mockStore.get(k) : null; },
  async hgetall(k) { await mockTick(); const h = mockStore.get(k); return h instanceof Map ? Object.fromEntries(h) : {}; },
  async del(k) { await mockTick(); return mockStore.delete(k) ? 1 : 0; },
  multi() {
    const ops = [];
    const hash = (k) => { const h = mockStore.get(k); return h instanceof Map ? h : new Map(); };
    const chain = {
      hincrby(k, f, by) { ops.push(() => { const h = hash(k); h.set(f, String(Number(h.get(f) || 0) + by)); mockStore.set(k, h); return Number(h.get(f)); }); return chain; },
      hset(k, f, v) { ops.push(() => { const h = hash(k); h.set(f, String(v)); mockStore.set(k, h); return 1; }); return chain; },
      expire() { ops.push(() => 1); return chain; },
      async exec() { await mockTick(); return ops.map((op) => [null, op()]); },
    };
    return chain;
  },
};
let mockNoRedis = false;
jest.mock('../app/config/redis', () => ({ getRedis: () => (mockNoRedis ? null : mockRedis), connectRedis: async () => {}, createConnection: () => null }));

const throttle = require('../app/services/auth/loginThrottle');
const AuthCode = require('../app/models/AuthCode');
const codes = require('../app/services/auth/codes');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_races' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  mockNoRedis = false;
  throttle.resetForTests();
  await AuthCode.deleteMany({});
});

const T0 = new Date('2026-12-17T10:00:00Z');

describe('RA-7 · parallel wrong logins are all counted', () => {
  it('FREE_PER_PAIR + 7 concurrent wrong tries: the next try waits 2^7 s', async () => {
    const n = throttle.FREE_PER_PAIR + 7;
    await Promise.all(Array.from({ length: n }, () => throttle.fail({ emailHash: 'eh', ip: '1.1.1.1', now: T0.getTime() })));
    expect(await throttle.check({ emailHash: 'eh', ip: '1.1.1.1', now: T0.getTime() }))
      .toEqual({ ok: false, retryAfterSec: 2 ** (n - throttle.FREE_PER_PAIR) });
  });
});

describe('RA-7 · the same with no Redis, and for the per-IP counter', () => {
  it('in memory: FREE_PER_PAIR + 7 concurrent wrong tries wait 2^7 s as well', async () => {
    mockNoRedis = true;
    const n = throttle.FREE_PER_PAIR + 7;
    await Promise.all(Array.from({ length: n }, () => throttle.fail({ emailHash: 'eh', ip: '1.1.1.1', now: T0.getTime() })));
    expect(await throttle.check({ emailHash: 'eh', ip: '1.1.1.1', now: T0.getTime() }))
      .toEqual({ ok: false, retryAfterSec: 2 ** (n - throttle.FREE_PER_PAIR) });
  });

  it('one IP spraying FREE_PER_IP + 3 emails in parallel is slowed by the per-IP counter', async () => {
    await Promise.all(Array.from({ length: throttle.FREE_PER_IP + 3 }, (_, i) => throttle.fail({ emailHash: `e-${i}`, ip: '6.6.6.6', now: T0.getTime() })));
    expect(await throttle.check({ emailHash: 'fresh', ip: '6.6.6.6', now: T0.getTime() }))
      .toEqual({ ok: false, retryAfterSec: 2 ** 3 });
  });
});

describe('RA-8 · concurrent sends respect the cooldown and the send caps', () => {
  it('eight simultaneous issues for one (email, purpose) make exactly one code', async () => {
    const eh = codes.emailHash('race@example.test');
    const out = await Promise.all(Array.from({ length: 8 }, () => codes.issue({ emailHash: eh, purpose: 'reset', now: T0 })));
    expect(out.filter((o) => o.issued)).toHaveLength(1);
    expect(await AuthCode.countDocuments({ emailHash: eh, purpose: 'reset' })).toBe(1);
  });
});
