'use strict';

// RA-2 (#379): liveStore.update is a read-modify-write that must not lose a concurrent write. Real Redis keeps
// WATCH state per CONNECTION and clears all of it on EXEC/UNWATCH; ioredis multiplexes every caller on one client.
const mockState = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockState.client }));
const live = require('../app/services/set/liveStore');

function redisServer() {
  const data = new Map();
  const ver = new Map();
  const bump = (k) => ver.set(k, (ver.get(k) || 0) + 1);
  const tick = () => new Promise((r) => setImmediate(r));
  function connection() {
    let watched = new Map();
    const c = {
      async get(k) { await tick(); return data.has(k) ? data.get(k) : null; },
      async set(k, v, ...args) { await tick(); if (args.includes('NX') && data.has(k)) return null; data.set(k, v); bump(k); return 'OK'; },
      async del(k) { await tick(); const had = data.delete(k); bump(k); return had ? 1 : 0; },
      async watch(...ks) { for (const k of ks) watched.set(k, ver.get(k) || 0); return 'OK'; },
      async unwatch() { watched = new Map(); return 'OK'; },
      multi() {
        const ops = [];
        const tx = {
          set(k, v) { ops.push([k, v]); return tx; },
          async exec() {
            await tick();
            const stale = [...watched].some(([k, v0]) => (ver.get(k) || 0) !== v0);
            watched = new Map(); // EXEC clears every watch on this connection
            if (stale) return null;
            for (const [k, v] of ops) { data.set(k, v); bump(k); }
            return ops.map(() => [null, 'OK']);
          },
        };
        return tx;
      },
      // The liveStore's compare-and-set script, atomic as one Redis call is: SET (with its EX) only while the key
      // still holds the value read (ARGV[1] '0': it was absent). The real script runs on a real Redis below.
      async eval(_script, _n, k, had, expected, next) {
        await tick();
        const cur = data.has(k) ? data.get(k) : null;
        if (had === '0' ? cur !== null : cur !== expected) return 0;
        data.set(k, next);
        bump(k);
        return 1;
      },
      duplicate() { return connection(); },
      async quit() { return 'OK'; },
    };
    return c;
  }
  return { connection };
}

test('two concurrent updates of one set key on the shared client both land', async () => {
  mockState.client = redisServer().connection();
  await live.set('set:live:u1:s1', { n: 0 }, 60);
  await Promise.all([
    live.update('set:live:u1:s1', (v) => ({ n: v.n + 1 }), 60),
    live.update('set:live:u1:s1', (v) => ({ n: v.n + 1 }), 60),
  ]);
  expect(await live.get('set:live:u1:s1')).toEqual({ n: 2 });
});

test('a steer shift and a boundary racing on one set: the shift is never lost', async () => {
  mockState.client = redisServer().connection();
  await live.set('set:live:u1:s2', { trackIndex: 0, pendingShifts: [] }, 60);
  await Promise.all([
    live.update('set:live:u1:s2', (v) => ({ ...v, pendingShifts: [...v.pendingShifts, { delta: -0.08, fromIndex: 2 }] }), 60),
    live.update('set:live:u1:s2', (v) => ({ ...v, trackIndex: 1 }), 60),
  ]);
  expect(await live.get('set:live:u1:s2')).toEqual({ trackIndex: 1, pendingShifts: [{ delta: -0.08, fromIndex: 2 }] });
});

// The compare-and-set script itself, on a real Redis (the REDIS_TEST_URL lane, tests/helpers/realRedis.js).
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');

describeRealRedis('liveStore.update on a real Redis', (url) => {
  let r;
  beforeAll(async () => { r = await openTestRedis(url); mockState.client = r; });
  afterAll(async () => { mockState.client = null; await r.quit(); });
  beforeEach(async () => { await flushTestDb(r); mockState.client = r; });

  test('twenty concurrent updates on one shared connection all land, and the TTL is set', async () => {
    await live.set('set:live:u1:s3', { n: 0 }, 60);
    await Promise.all(Array.from({ length: 20 }, () => live.update('set:live:u1:s3', (v) => ({ n: v.n + 1 }), 60, { retries: 40 })));
    expect(await live.get('set:live:u1:s3')).toEqual({ n: 20 });
    const ttl = await r.ttl('set:live:u1:s3');
    expect(ttl).toBeGreaterThan(50);
    expect(ttl).toBeLessThanOrEqual(60);
  });

  test('an absent key: the script writes only while it is still absent', async () => {
    expect(await r.eval(live.CAS_SCRIPT, 1, 'k:absent', '0', '', '"a"', '30')).toBe(1);
    expect(await r.eval(live.CAS_SCRIPT, 1, 'k:absent', '0', '', '"b"', '30')).toBe(0);
    expect(await r.eval(live.CAS_SCRIPT, 1, 'k:absent', '1', '"x"', '"c"', '30')).toBe(0);
    expect(await r.eval(live.CAS_SCRIPT, 1, 'k:absent', '1', '"a"', '"d"', '30')).toBe(1);
    expect(await r.get('k:absent')).toBe('"d"');
  });
});
