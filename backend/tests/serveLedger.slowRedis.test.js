'use strict';

// BE-899 (rehearsal R-5): a set pressed right after another repeated up to 19 of its 29 songs on a slow Redis.
//
// WHY it happened. `recordServes` wrote the served songs to Redis one `zadd` after another (two per song) and the callers do not wait for
// it (`recordStarted` and the socket's serve both fire it and go on). On a fast Redis the write is over before anyone asks; on a slow one
// it is still running when the next build of the same account reads the window with `zrangebyscore`. Once the first `zadd` has created
// the key, `exists` says yes and the read returns what has landed so far: a window that is not full yet, and the songs of the set just
// played are missing from it. The Mongo rows are complete (the durable write comes first), but a key that exists is never rebuilt from them.
//
// The fix has two halves, both tested here against a Redis fake that is slow and keeps its state:
//   1. the write is one `zadd` per key (the window goes from empty to full in one command), and
//   2. a read of the same account waits for the account's write still running, with a ceiling, and never fails because of it.
process.env.NODE_ENV = 'test';

const mockRows = [];
jest.mock('../app/models/ServeEvent', () => ({
  insertMany: jest.fn(async (docs) => { mockRows.push(...docs); return docs; }),
  find: jest.fn((q) => ({
    lean: async () => mockRows.filter((r) => r.userId === q.userId && (!q.moodKey || r.moodKey === q.moodKey) && r.servedAt >= q.servedAt.$gte),
  })),
}));

const mockRedis = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis.client, createConnection: jest.fn() }));

const ServeEvent = require('../app/models/ServeEvent');
const ledger = require('../app/services/ledger/serveLedger');

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// A Redis that keeps its sorted sets, answers every command after `latency` ms (the slow PC of the rehearsal), takes the variadic ZADD
// the real one takes, and can be told to hang or to refuse its writes.
function slowRedis({ latency = 10 } = {}) {
  const zsets = new Map();
  const calls = [];
  const ttls = new Map(); // key -> seconds, what EXPIRE set
  const state = { hang: false, refuse: false, failZaddAt: null, zaddsToTemp: 0, refuseDel: false };
  const later = async (fn) => { await sleep(latency); return fn(); };
  const write = (name, fn) => async (...args) => {
    calls.push([name, ...args]);
    if (state.hang) return new Promise(() => {});
    if (state.refuse) { await sleep(latency); throw new Error('redis down'); }
    return later(() => fn(...args));
  };
  return {
    zsets, calls, state, ttls,
    zadd: write('zadd', (key, ...rest) => {
      if (/:tmp:/.test(key)) { state.zaddsToTemp += 1; if (state.failZaddAt === state.zaddsToTemp) throw new Error('chunk failed'); }
      if (!zsets.has(key)) zsets.set(key, new Map());
      for (let i = 0; i < rest.length; i += 2) zsets.get(key).set(rest[i + 1], Number(rest[i]));
      return rest.length / 2;
    }),
    zremrangebyscore: write('zremrangebyscore', (key, min, max) => {
      const z = zsets.get(key); if (!z) return 0;
      let n = 0; for (const [m, s] of [...z]) if (s <= Number(max)) { z.delete(m); n += 1; }
      return n;
    }),
    expire: write('expire', (key, sec) => { if (!zsets.has(key)) return 0; ttls.set(key, sec); return 1; }),
    // RENAME and RENAMENX carry the source's TTL to the target, as Redis does.
    rename: write('rename', (from, to) => { zsets.set(to, zsets.get(from)); zsets.delete(from); if (ttls.has(from)) { ttls.set(to, ttls.get(from)); ttls.delete(from); } return 'OK'; }),
    renamenx: write('renamenx', (from, to) => {
      if (zsets.has(to)) return 0;
      zsets.set(to, zsets.get(from)); zsets.delete(from);
      if (ttls.has(from)) { ttls.set(to, ttls.get(from)); ttls.delete(from); }
      return 1;
    }),
    del: write('del', (...keys) => { if (state.refuseDel) throw new Error('del refused'); let n = 0; for (const k of keys) { if (zsets.delete(k)) n += 1; ttls.delete(k); } return n; }),
    exists: async (key) => later(() => (zsets.has(key) ? 1 : 0)),
    zrangebyscore: async (key, min) => later(() => { const z = zsets.get(key); return z ? [...z].filter(([, s]) => s >= Number(min)).map(([m]) => m) : []; }),
  };
}

const USER = 'u-r5';
const MOOD = 'calm';
const POOL = Array.from({ length: 24 }, (_, i) => `at:artist|song${String(i + 1).padStart(2, '0')}`);
const entry = (canonicalKey) => ({ canonicalKey, moodKey: MOOD, bioState: null });

// One build, the way the engine does it: read the window, pick the first songs of the pool that are not in it, record them and go on
// WITHOUT waiting for the record (both real callers do this).
async function build(n) {
  const now = Date.now();
  const [hard, mood] = await Promise.all([ledger.hardExcluded(USER, now), ledger.moodExcluded(USER, MOOD, now)]);
  const picked = POOL.filter((k) => !hard.has(k) && !mood.has(k)).slice(0, n);
  const recorded = ledger.recordServes({ userId: USER, sessionId: 's', entries: picked.map(entry) }, now);
  return { picked, recorded };
}

beforeEach(async () => {
  mockRows.length = 0;
  ServeEvent.insertMany.mockClear();
  mockRedis.client = slowRedis({ latency: 10 });
  ledger._setWriteWaitMs(3000);
  ledger._forgetWrites(); // a write the last test left hanging must not make this one wait
  // The account has played before, so its window key exists (a first build is a different case, below).
  await ledger.recordServes({ userId: USER, entries: [entry('at:artist|earlier')] }, Date.now());
  mockRedis.client.calls.length = 0;
});

afterAll(() => { ledger._setWriteWaitMs(3000); });

describe('R-5 · two builds back to back on a slow Redis', () => {
  it('share no song while the pool has others', async () => {
    const first = await build(6);
    const second = await build(6); // pressed at once: the first one's write is still running
    expect(first.picked).toHaveLength(6);
    expect(second.picked).toHaveLength(6);
    expect(second.picked.filter((k) => first.picked.includes(k))).toEqual([]);
    const third = await build(6);
    expect(third.picked.filter((k) => [...first.picked, ...second.picked].includes(k))).toEqual([]);
    await Promise.all([first.recorded, second.recorded, third.recorded]);
  });

  it('the mood window is full too when the second build reads it', async () => {
    const first = await build(6);
    const seen = await ledger.moodExcluded(USER, MOOD, Date.now());
    for (const k of first.picked) expect(seen.has(k)).toBe(true);
    await first.recorded;
  });

  it('a write is one zadd per key, whatever the number of songs', async () => {
    const first = await build(8);
    await first.recorded;
    const adds = mockRedis.client.calls.filter(([name]) => name === 'zadd');
    expect(adds.map(([, key]) => key).sort()).toEqual([`ledger:${USER}:mood:${MOOD}`, `ledger:${USER}:served`]);
    for (const [, , ...rest] of adds) expect(rest).toHaveLength(8 * 2); // score and member for each of the eight songs
  });
});

describe('the wait is bounded and never a failure', () => {
  it('a Redis that never answers its write costs the next build the ceiling, not an error and not for ever', async () => {
    ledger._setWriteWaitMs(60);
    mockRedis.client.state.hang = true;
    const first = await build(4);
    mockRedis.client.state.hang = false;
    const t = Date.now();
    const seen = await ledger.hardExcluded(USER, Date.now());
    expect(seen).toBeInstanceOf(Set);
    expect(Date.now() - t).toBeGreaterThanOrEqual(50);
    expect(Date.now() - t).toBeLessThan(1500);
    void first; // its write never settles: the test does not wait for it
  });

  it('a write that fails is not waited on and does not fail the read', async () => {
    mockRedis.client.state.refuse = true;
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const first = await build(4);
    mockRedis.client.state.refuse = false;
    await expect(ledger.hardExcluded(USER, Date.now())).resolves.toBeInstanceOf(Set);
    await first.recorded; // the durable write went first and the failure of the hot window is only logged
    expect(mockRows.filter((r) => r.userId === USER)).toHaveLength(1 + 4);
    err.mockRestore();
  });

  it('another account is never made to wait for this one', async () => {
    ledger._setWriteWaitMs(5000);
    mockRedis.client.state.hang = true;
    await build(4); // this account's write hangs
    mockRedis.client.state.hang = false;
    const t = Date.now();
    await ledger.hardExcluded('someone-else', Date.now());
    expect(Date.now() - t).toBeLessThan(400);
  });

  it('with nothing being written a read waits for nothing: no timer is set (the first build is unchanged)', async () => {
    const spy = jest.spyOn(global, 'setTimeout');
    spy.mockClear();
    mockRedis.client = null; // the Mongo path too
    await ledger.hardExcluded('a-new-account', Date.now());
    await ledger.moodExcluded('a-new-account', MOOD, Date.now());
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('once the write is over nothing is kept: the next read does not wait', async () => {
    const first = await build(3);
    await first.recorded;
    const spy = jest.spyOn(global, 'setTimeout');
    spy.mockClear();
    mockRedis.client.exists = async () => 1;
    mockRedis.client.zrangebyscore = async () => [];
    await ledger.hardExcluded(USER, Date.now());
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

// BE-900: a serve written to a key that is not there used to create it holding the new songs alone, and `exists` then said the window
// was whole: the 8 days of history in Mongo were never loaded and the songs served an hour ago came back. The key is filled from
// Mongo first (which already holds the new rows: the durable write goes first) and only then written to.
describe('BE-900 · a serve written to a missing key', () => {
  it('leaves the key whole: the history Mongo holds, and the new songs', async () => {
    const now = Date.now();
    for (const k of POOL.slice(0, 5)) mockRows.push({ userId: 'flushed', canonicalKey: k, moodKey: MOOD, servedAt: new Date(now - 2 * 3600e3) });
    await ledger.recordServes({ userId: 'flushed', entries: POOL.slice(5, 8).map(entry) }, now); // the Redis of this account was flushed
    const served = [...mockRedis.client.zsets.get('ledger:flushed:served').keys()].sort();
    expect(served).toEqual(POOL.slice(0, 8));
    const mood = [...mockRedis.client.zsets.get(`ledger:flushed:mood:${MOOD}`).keys()].sort();
    expect(mood).toEqual(POOL.slice(0, 8));
    const seen = await ledger.hardExcluded('flushed', now);
    expect([...seen].sort()).toEqual(POOL.slice(0, 8));
  });

  it('a key that is there is written to as before, with no rebuild', async () => {
    await ledger.recordServes({ userId: 'whole', entries: [entry(POOL[0])] }, Date.now()); // creates it (fill + write)
    ServeEvent.find.mockClear();
    await ledger.recordServes({ userId: 'whole', entries: [entry(POOL[1])] }, Date.now());
    expect(ServeEvent.find).not.toHaveBeenCalled();
  });

  it('when Mongo cannot be read the key is not created at all (a half window is worse than none), the serve is recorded and nothing throws', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    ServeEvent.find.mockImplementationOnce(() => ({ lean: async () => { throw new Error('mongo down'); } }));
    ServeEvent.find.mockImplementationOnce(() => ({ lean: async () => { throw new Error('mongo down'); } }));
    await expect(ledger.recordServes({ userId: 'nomongo', entries: [entry(POOL[0])] }, Date.now())).resolves.toEqual({ recorded: 1 });
    expect(mockRedis.client.zsets.has('ledger:nomongo:served')).toBe(false);
    expect(mockRows.filter((r) => r.userId === 'nomongo')).toHaveLength(1);
    const seen = await ledger.hardExcluded('nomongo', Date.now()); // the read rebuilds from Mongo, which holds it
    expect(seen.has(POOL[0])).toBe(true);
    err.mockRestore();
  });
});

describe('BE-901 · the write is announced before it starts', () => {
  const pendingWrites = require('../app/services/ledger/pendingWrites');

  it('a promise announced for the account makes the next read of that account wait for it, and no other account', async () => {
    let release;
    const slow = new Promise((r) => { release = r; });
    pendingWrites.track(USER, slow);
    const order = [];
    const read = ledger.hardExcluded(USER, Date.now()).then(() => order.push('read'));
    const other = await ledger.hardExcluded('someone-else', Date.now()).then(() => order.push('other'));
    void other;
    await sleep(60);
    expect(order).toEqual(['other']); // this account's read is still waiting
    release();
    await read;
    expect(order).toEqual(['other', 'read']);
  });
});

// BE-910 (RA-325): the rebuild used to zadd chunk after chunk straight into the key and give it a TTL last. A failed chunk, or a crash
// before the TTL, left a PARTIAL window that `exists` then treated as whole (the songs of the missing chunks came back), and a key
// with no lifetime. The window is now built under a temporary key, given its TTL, and moved into place by one RENAMENX: the key is
// either absent (the next read rebuilds from Mongo) or whole.
describe('BE-910 · the rebuild is built aside and renamed into place', () => {
  const { patternsFor } = require('../app/utils/userRedisPurge');
  const many = (n) => Array.from({ length: n }, (_, i) => `at:artist|rebuild${String(i).padStart(5, '0')}`);
  const seed = (id, keys, at) => { for (const k of keys) mockRows.push({ userId: id, canonicalKey: k, moodKey: MOOD, servedAt: new Date(at) }); };
  const globToRe = (g) => new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);

  it('the second chunk fails: no partial key is left, and the next read equals Mongo', async () => {
    const now = Date.now();
    const keys = many(1200); // three chunks of 500, 500 and 200
    seed('chunked', keys, now - 1000);
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(mockRedis.client.state, { failZaddAt: 2, zaddsToTemp: 0 }); // the second chunk of THIS rebuild
    const first = await ledger.hardExcluded('chunked', now); // the rebuild fails midway: the answer still comes from Mongo
    expect([...first].sort()).toEqual(keys);
    expect(mockRedis.client.zsets.has('ledger:chunked:served')).toBe(false); // never a half window under the real name
    expect([...mockRedis.client.zsets.keys()].filter((k) => k.startsWith('ledger:chunked:'))).toEqual([]); // the temporary one is gone too
    mockRedis.client.state.failZaddAt = null;
    const next = await ledger.hardExcluded('chunked', now);
    expect([...next].sort()).toEqual(keys);
    expect([...mockRedis.client.zsets.get('ledger:chunked:served').keys()].sort()).toEqual(keys); // whole now, equal to Mongo
    err.mockRestore();
  });

  it('a failed chunk whose clean-up also fails leaves a temporary key that has a TTL and lives under the account\'s purge prefix', async () => {
    const now = Date.now();
    seed('stranded', many(1200), now - 1000);
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    Object.assign(mockRedis.client.state, { failZaddAt: 2, zaddsToTemp: 0 }); // the second chunk of THIS rebuild
    mockRedis.client.state.refuseDel = true;
    await ledger.hardExcluded('stranded', now);
    err.mockRestore();
    const left = [...mockRedis.client.zsets.keys()].filter((k) => k.startsWith('ledger:stranded:'));
    expect(left).toHaveLength(1);
    expect(left[0]).not.toBe('ledger:stranded:served');
    expect(mockRedis.client.ttls.get(left[0])).toBeGreaterThan(0); // it expires by itself
    expect(patternsFor('stranded').some((glob) => globToRe(glob).test(left[0]))).toBe(true); // and the account's erasure reaches it
    expect(mockRedis.client.zsets.has('ledger:stranded:served')).toBe(false);
  });

  it('a rebuild that succeeds leaves the real key with its TTL and no temporary key', async () => {
    const now = Date.now();
    seed('fine', many(700), now - 1000);
    await ledger.hardExcluded('fine', now);
    expect(mockRedis.client.zsets.get('ledger:fine:served').size).toBe(700);
    expect(mockRedis.client.ttls.get('ledger:fine:served')).toBe(8 * 24 * 3600);
    expect([...mockRedis.client.zsets.keys()].filter((k) => k.startsWith('ledger:fine:'))).toEqual(['ledger:fine:served']);
  });

  it('a key a faster rebuild already put in place is not overwritten by a slower one', async () => {
    const now = Date.now();
    seed('raced', many(3), now - 1000);
    const redis = mockRedis.client;
    const realRenamenx = redis.renamenx;
    redis.renamenx = async (from, to) => { // the other rebuild finished first
      redis.zsets.set(to, new Map([['at:artist|from-the-other-rebuild', now]]));
      return realRenamenx(from, to);
    };
    await ledger.hardExcluded('raced', now);
    expect([...redis.zsets.get('ledger:raced:served').keys()]).toEqual(['at:artist|from-the-other-rebuild']);
    expect([...redis.zsets.keys()].filter((k) => k.startsWith('ledger:raced:'))).toEqual(['ledger:raced:served']); // no temporary key left
  });
});

describe('the lazy rebuild of an empty key is one write too', () => {
  it('a window rebuilt from Mongo reaches Redis in one zadd for the key', async () => {
    const now = Date.now();
    for (const k of POOL.slice(0, 7)) mockRows.push({ userId: 'rebuilt', canonicalKey: k, moodKey: MOOD, servedAt: new Date(now - 1000) });
    const seen = await ledger.hardExcluded('rebuilt', now);
    expect(seen.size).toBe(7);
    // built aside (BE-910): one zadd per chunk of 500 rows into the temporary key, 7 rows is one chunk, and none into the real key
    const adds = mockRedis.client.calls.filter(([name, key]) => name === 'zadd' && String(key).startsWith('ledger:rebuilt:served'));
    expect(adds).toHaveLength(1);
    expect(adds[0][1]).toMatch(/^ledger:rebuilt:served:tmp:/);
  });
});

// RA-329 (BE-669): a caller with a wall clock to keep may cap the wait at the time it can spare. The cap only shortens the ceiling, reads on
// both windows, and a read with no write running still waits for nothing.
describe('the wait can be capped by the caller and never lengthened', () => {
  const pendingWrites = require('../app/services/ledger/pendingWrites');
  beforeEach(() => { ledger._forgetWrites(); });
  afterEach(() => { ledger._forgetWrites(); ledger._setWriteWaitMs(3000); });
  it('a cap below the ceiling ends the wait at the cap, on the served window and the mood window', async () => {
    ledger._setWriteWaitMs(3000);
    pendingWrites.track(USER, new Promise(() => {})); // a write that never ends
    for (const read of [() => ledger.hardExcluded(USER, Date.now(), { waitMaxMs: 80 }), () => ledger.moodExcluded(USER, MOOD, Date.now(), { waitMaxMs: 80 })]) {
      const t = Date.now();
      expect(await read()).toBeInstanceOf(Set);
      expect(Date.now() - t).toBeGreaterThanOrEqual(60);
      expect(Date.now() - t).toBeLessThan(1000);
    }
  });

  it('a cap of zero reads at once, and a cap above the ceiling does not lengthen it', async () => {
    ledger._setWriteWaitMs(120);
    pendingWrites.track(USER, new Promise(() => {}));
    let t = Date.now();
    await ledger.hardExcluded(USER, Date.now(), { waitMaxMs: 0 });
    expect(Date.now() - t).toBeLessThan(100);
    t = Date.now();
    await ledger.hardExcluded(USER, Date.now(), { waitMaxMs: 60_000 });
    expect(Date.now() - t).toBeGreaterThanOrEqual(100);
    expect(Date.now() - t).toBeLessThan(1500);
  });
});
