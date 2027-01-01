'use strict';

process.env.NODE_ENV = 'test';

// H-33 (security F11): wrong logins count per (email, IP) and per IP, in shared storage. Past the free allowance
// each next try waits a delay that doubles per wrong try, capped at 15 minutes; there is never a hard per-email
// lock: another IP is not slowed by this pair, and a success clears the pair. The store is a stateful fake with
// Redis's hash and MULTI semantics.

// RA-7: a counter is a Redis hash {n, last} changed by one MULTI (HINCRBY, HSET, EXPIRE); `get` outages fail the
// reads, `set` outages fail the writes. A command takes effect atomically when it runs, as on a real server.
const mockStore = new Map();
const mockOutage = { get: false, set: false };
const mockRedis = {
  async hgetall(k) { if (mockOutage.get) throw new Error('ECONNRESET'); return mockStore.has(k) ? Object.fromEntries(mockStore.get(k)) : {}; },
  async del(k) { if (mockOutage.set) throw new Error('ECONNRESET'); return mockStore.delete(k) ? 1 : 0; },
  multi() {
    const ops = [];
    const chain = {
      hincrby(k, f, by) { ops.push(() => { const h = mockStore.get(k) || new Map(); h.set(f, String(Number(h.get(f) || 0) + by)); mockStore.set(k, h); return Number(h.get(f)); }); return chain; },
      hset(k, f, v) { ops.push(() => { const h = mockStore.get(k) || new Map(); h.set(f, String(v)); mockStore.set(k, h); return 1; }); return chain; },
      expire() { ops.push(() => 1); return chain; },
      async exec() { if (mockOutage.set) throw new Error('ECONNRESET'); return ops.map((op) => [null, op()]); },
    };
    return chain;
  },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis }));

const throttle = require('../app/services/auth/loginThrottle');

beforeEach(() => { mockStore.clear(); mockOutage.get = false; mockOutage.set = false; throttle.resetForTests(); });

const EH = 'email-hash';
const T0 = Date.parse('2026-12-17T10:00:00Z');

describe('loginThrottle', () => {
  it('the free allowance passes; the next try waits 2 s, then 4 s, doubling', async () => {
    for (let i = 0; i < throttle.FREE_PER_PAIR; i += 1) {
      expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: true });
      await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    }
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: true });
    await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: false, retryAfterSec: 2 });
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 + 2000 })).toEqual({ ok: true });
    await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 + 2000 });
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 + 2000 })).toEqual({ ok: false, retryAfterSec: 4 });
  });

  it('the delay is capped at 15 minutes: never a hard lock', async () => {
    for (let i = 0; i < throttle.FREE_PER_PAIR + 30; i += 1) await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    const r = await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect(r.retryAfterSec).toBe(throttle.MAX_DELAY_S);
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 + throttle.MAX_DELAY_S * 1000 })).toEqual({ ok: true });
  });

  it('the account owner on another IP is not slowed by an attacker\'s wrong tries', async () => {
    for (let i = 0; i < throttle.FREE_PER_PAIR + 3; i += 1) await throttle.fail({ emailHash: EH, ip: '6.6.6.6', now: T0 });
    expect((await throttle.check({ emailHash: EH, ip: '6.6.6.6', now: T0 })).ok).toBe(false);
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: true });
  });

  it('one IP spraying many emails is slowed by the per-IP counter', async () => {
    for (let i = 0; i < throttle.FREE_PER_IP + 1; i += 1) await throttle.fail({ emailHash: `e-${i}`, ip: '6.6.6.6', now: T0 });
    expect((await throttle.check({ emailHash: 'fresh', ip: '6.6.6.6', now: T0 })).ok).toBe(false);
  });

  it('a success clears the pair', async () => {
    for (let i = 0; i < throttle.FREE_PER_PAIR + 2; i += 1) await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    await throttle.succeed({ emailHash: EH, ip: '1.1.1.1' });
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: true });
  });

  it('keys hold the email hash and the IP only', async () => {
    await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect([...mockStore.keys()].sort()).toEqual(['auth:login:ip:1.1.1.1', 'auth:login:pair:email-hash:1.1.1.1']);
  });
});

// SEC-382-9: a Redis that errors must not open the throttle. Its counts fall back to this process's own map, so a
// burst of wrong logins during an outage is still slowed.
describe('SEC-382-9 · a Redis error falls back to memory, never open', () => {
  it('a Redis whose get throws: 6 wrong logins, then the next try waits', async () => {
    mockOutage.get = true;
    for (let i = 0; i < throttle.FREE_PER_PAIR + 1; i += 1) await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: false, retryAfterSec: 2 });
  });

  it('a Redis whose get and set both throw: still slowed', async () => {
    mockOutage.get = true;
    mockOutage.set = true;
    for (let i = 0; i < throttle.FREE_PER_PAIR + 1; i += 1) await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect((await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).ok).toBe(false);
  });

  it('counts made while Redis worked still hold when it fails mid-burst', async () => {
    for (let i = 0; i < throttle.FREE_PER_PAIR; i += 1) await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    mockOutage.get = true;
    await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    expect((await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).ok).toBe(false);
  });

  it('the fallback map stays bounded', async () => {
    mockOutage.get = true;
    mockOutage.set = true;
    for (let i = 0; i < throttle.MEMORY_MAX + 50; i += 1) await throttle.fail({ emailHash: `e-${i}`, ip: `10.0.${Math.floor(i / 250)}.${i % 250}`, now: T0 });
    expect(throttle.memorySize()).toBeLessThanOrEqual(throttle.MEMORY_MAX);
  });
});

// RA-33: a client that lacks a command the throttle calls is a defect of the code or the wiring, not an outage. The
// TypeError is raised, never swallowed into the memory fallback, so a fake or a client that cannot count fails loudly.
describe('RA-33 · a client without the hash commands fails loudly', () => {
  it('without multi, fail() throws a TypeError', async () => {
    const real = mockRedis.multi;
    mockRedis.multi = undefined;
    try {
      await expect(throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 })).rejects.toThrow(TypeError);
    } finally { mockRedis.multi = real; }
  });

  it('without hgetall, check() throws a TypeError', async () => {
    const real = mockRedis.hgetall;
    mockRedis.hgetall = undefined;
    try {
      await expect(throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).rejects.toThrow(TypeError);
    } finally { mockRedis.hgetall = real; }
  });

  it('a connection error is still an outage, answered from memory', async () => {
    mockOutage.set = true;
    await throttle.fail({ emailHash: EH, ip: '1.1.1.1', now: T0 });
    mockOutage.set = false;
    mockOutage.get = true;
    expect(await throttle.check({ emailHash: EH, ip: '1.1.1.1', now: T0 })).toEqual({ ok: true });
  });
});
