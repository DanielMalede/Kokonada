'use strict';

// D-07: live set state lives in Redis, never in socket memory. With no Redis client (a dev box, this suite) the
// store falls back to an in-process map with the same semantics: JSON values, a TTL per key, set-if-absent, and
// an atomic read-modify-write. A stateful Redis fake proves the Redis path keeps the same semantics.

const mockState = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockState.client }));

const live = require('../app/services/set/liveStore');

function fakeRedis() {
  const m = new Map(); // key -> { v, exp }
  const alive = (k) => { const e = m.get(k); if (e && e.exp && e.exp <= Date.now()) m.delete(k); return m.get(k); };
  let watched = null;
  let dirty = false;
  const c = {
    async get(k) { return alive(k)?.v ?? null; },
    async set(k, v, ...args) {
      const nx = args.includes('NX');
      const exIdx = args.indexOf('EX');
      if (nx && alive(k)) return null;
      m.set(k, { v, exp: exIdx >= 0 ? Date.now() + args[exIdx + 1] * 1000 : null });
      if (watched === k) dirty = true;
      return 'OK';
    },
    async del(k) { return m.delete(k) ? 1 : 0; },
    async scan(_cursor, _match, pattern) {
      const re = new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
      return ['0', [...m.keys()].filter((k) => alive(k) && re.test(k))];
    },
    async watch(k) { watched = k; dirty = false; return 'OK'; },
    async unwatch() { watched = null; return 'OK'; },
    multi() {
      const ops = [];
      const tx = {
        set(...a) { ops.push(a); return tx; },
        async exec() {
          if (dirty) { watched = null; return null; }
          watched = null;
          for (const a of ops) await c.set(...a);
          return ops.map(() => [null, 'OK']);
        },
      };
      return tx;
    },
  };
  return c;
}

describe.each([['memory', () => null], ['redis', fakeRedis]])('liveStore over %s', (_name, make) => {
  beforeEach(() => {
    mockState.client = make();
    live._resetMemory();
  });

  test('get/set round-trips JSON and a TTL ends the key', async () => {
    jest.useFakeTimers({ now: 1_000_000, doNotFake: ['nextTick', 'setImmediate'] });
    try {
      await live.set('k', { a: 1, b: [2] }, 10);
      expect(await live.get('k')).toEqual({ a: 1, b: [2] });
      jest.setSystemTime(1_000_000 + 11_000);
      expect(await live.get('k')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  test('setNX writes once and reports whether it did', async () => {
    expect(await live.setNX('n', { first: true }, 60)).toBe(true);
    expect(await live.setNX('n', { first: false }, 60)).toBe(false);
    expect(await live.get('n')).toEqual({ first: true });
  });

  test('update reads, applies and writes; a missing key yields null to the function', async () => {
    await live.set('u', { n: 1 }, 60);
    const out = await live.update('u', (v) => ({ n: v.n + 1 }), 60);
    expect(out).toEqual({ n: 2 });
    expect(await live.get('u')).toEqual({ n: 2 });
    expect(await live.update('missing', (v) => (v === null ? undefined : v), 60)).toBeUndefined();
    await live.del('u');
    expect(await live.get('u')).toBeNull();
  });

  test('keys lists the live keys under a literal prefix, and refuses a prefix holding a glob character', async () => {
    await live.set('set:live:u1:a', 1, 60);
    await live.set('set:live:u1:b', 1, 60);
    await live.set('set:live:u10:c', 1, 60);
    await live.set('idem:u1:x', 1, 60);
    expect((await live.keys('set:live:u1:')).sort()).toEqual(['set:live:u1:a', 'set:live:u1:b']);
    await expect(live.keys('set:live:*:')).rejects.toThrow();
    await expect(live.keys('')).rejects.toThrow();
  });
});
