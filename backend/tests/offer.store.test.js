'use strict';

// D-07 offer state: `offer:set:<userId>:<setId>` and the user's live set, updated read-modify-write under a per-set lock so
// two surfaces reporting at once (card on the socket, notification over HTTP, possibly on two instances) count
// once. The memory store is the same contract with real semantics (used by the engine tests); the Redis store
// runs the same contract on the real-Redis lane. Every key sits under its user (SEC-380-2): a lookup under another
// user's id finds nothing, and one call erases every key of one user and none of another's. The live sample keeps
// no number (SEC-380-1): the store writes only its source, time, settled flag and body word.

const { createMemoryStore, createRedisStore } = require('../app/services/offers/offerStore');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');

function contract(makeStore) {
  let store;
  beforeEach(async () => { store = await makeStore(); });

  test('get of an unknown set is null', async () => {
    expect(await store.get('u1', 's-none')).toBeNull();
  });

  test('update writes, get reads it back, a null state deletes', async () => {
    const r = await store.update('u1', 's1', (cur) => ({ state: { n: (cur?.n || 0) + 1 }, result: 'ok' }), { ttlSec: 60 });
    expect(r).toBe('ok');
    expect(await store.get('u1', 's1')).toEqual({ n: 1 });
    await store.update('u1', 's1', () => ({ state: null, result: null }), { ttlSec: 60 });
    expect(await store.get('u1', 's1')).toBeNull();
  });

  test('concurrent updates on one set serialize: no lost increment', async () => {
    const inc = () => store.update('u1', 's2', async (cur) => {
      const n = cur?.n || 0;
      await new Promise((r) => setTimeout(r, 2));
      return { state: { n: n + 1 }, result: n + 1 };
    }, { ttlSec: 60 });
    const results = await Promise.all(Array.from({ length: 12 }, inc));
    expect((await store.get('u1', 's2')).n).toBe(12);
    expect(new Set(results).size).toBe(12);
  });

  test('a throwing updater leaves the state untouched and releases the lock', async () => {
    await store.update('u1', 's3', () => ({ state: { n: 1 } }), { ttlSec: 60 });
    await expect(store.update('u1', 's3', () => { throw new Error('boom'); }, { ttlSec: 60 })).rejects.toThrow('boom');
    expect(await store.get('u1', 's3')).toEqual({ n: 1 });
    await store.update('u1', 's3', (c) => ({ state: { n: c.n + 1 } }), { ttlSec: 60 });
    expect(await store.get('u1', 's3')).toEqual({ n: 2 });
  });

  test('the user → live set pointer is set, read and cleared only for the same set', async () => {
    await store.setUserSet('u1', 's1', 60);
    expect(await store.getUserSet('u1')).toBe('s1');
    await store.clearUserSet('u1', 'other');
    expect(await store.getUserSet('u1')).toBe('s1');
    await store.clearUserSet('u1', 's1');
    expect(await store.getUserSet('u1')).toBeNull();
  });

  test('the latest live sample keeps its source, time, settled flag and word, and never a number', async () => {
    await store.setSample('u1', 's1', {
      source: 'ble_strap', bpm: 70, sampleAt: 'x', settled: true, refBpm: 68, bodyState: 'quiet',
    }, 60);
    expect(await store.getSample('u1', 's1')).toEqual({ source: 'ble_strap', sampleAt: 'x', settled: true, bodyState: 'quiet' });
    await store.delSample('u1', 's1');
    expect(await store.getSample('u1', 's1')).toBeNull();
  });

  test('every key sits under its user: another user\'s id reads nothing', async () => {
    await store.update('u1', 's1', () => ({ state: { n: 1 } }), { ttlSec: 60 });
    await store.setSample('u1', 's1', { source: 'ble_strap', sampleAt: 'x', settled: true, bodyState: 'quiet' }, 60);
    expect(await store.get('u2', 's1')).toBeNull();
    expect(await store.getSample('u2', 's1')).toBeNull();
    const seen = await store.update('u2', 's1', (cur) => ({ state: undefined, result: cur }), { ttlSec: 60 });
    expect(seen).toBeNull();
  });

  test('purgeUser erases every key of one user and none of another\'s', async () => {
    for (const u of ['u1', 'u2']) {
      await store.update(u, 's1', () => ({ state: { n: 1 } }), { ttlSec: 60 });
      await store.setSample(u, 's1', { source: 'ble_strap', sampleAt: 'x', settled: true, bodyState: 'quiet' }, 60);
      await store.setUserSet(u, 's1', 60);
    }
    await store.purgeUser('u1');
    expect(await store.get('u1', 's1')).toBeNull();
    expect(await store.getSample('u1', 's1')).toBeNull();
    expect(await store.getUserSet('u1')).toBeNull();
    expect(await store.get('u2', 's1')).toEqual({ n: 1 });
    expect(await store.getUserSet('u2')).toBe('s1');
  });

  test('an id holding a glob character or a colon is refused, never sent', async () => {
    await expect(store.purgeUser('*')).rejects.toThrow(/user id/);
    await expect(store.purgeUser('u1:x')).rejects.toThrow(/user id/);
    await expect(store.get('*', 's1')).rejects.toThrow(/user id/);
  });
}

describe('offer store — memory', () => {
  contract(async () => createMemoryStore());

  test('ttl expiry is real: an expired key reads null', async () => {
    let now = 1_000_000;
    const store = createMemoryStore({ now: () => now });
    await store.update('u1', 's1', () => ({ state: { n: 1 } }), { ttlSec: 10 });
    now += 11_000;
    expect(await store.get('u1', 's1')).toBeNull();
  });
});

describeRealRedis('offer store — redis', (url) => {
  let client;
  beforeAll(async () => { client = await openTestRedis(url); });
  afterAll(async () => { if (client) await client.quit(); });
  contract(async () => { await flushTestDb(client); return createRedisStore(client); });

  // SEC-380 S3 (security-auditor at 8b29441): the lock is a lease (PX). A grant read inside it (offerEngine's
  // freshGrant, a Mongo round trip) can outlive the lease; another instance then takes the lock and writes, and the
  // late writer must not overwrite it. Every write under the lock is fenced: it lands only while the lock still
  // holds its own token, otherwise the update fails and writes nothing. Two stores = two instances (each has its
  // own in-process serializer); the lease is shortened so the race runs in real time.
  describe('a lapsed lock never writes (fencing)', () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    beforeEach(async () => { await flushTestDb(client); });

    test('an update whose slow grant read outlives the lease fails and leaves the other instance\'s write', async () => {
      const a = createRedisStore(client, { lockMs: 120 });
      const b = createRedisStore(client, { lockMs: 120 });
      await a.update('u1', 's1', () => ({ state: { by: 'seed' } }), { ttlSec: 60 });
      const slowFreshGrant = () => sleep(400).then(() => 'g1');
      const late = a.update('u1', 's1', async (cur) => {
        await slowFreshGrant();
        return { state: { ...cur, by: 'late' }, result: 'late' };
      }, { ttlSec: 60 });
      const lateSettled = late.then(() => 'resolved', (e) => e.message);
      await sleep(200); // the lease of `late` has lapsed
      await b.update('u1', 's1', (cur) => ({ state: { ...cur, by: 'other' } }), { ttlSec: 60 });
      expect(await lateSettled).toBe('offer store lock lost');
      expect(await a.get('u1', 's1')).toEqual({ by: 'other' });
      expect(await client.ttl('offer:set:u1:s1')).toBeGreaterThan(0);
    });

    test('a lapsed delete deletes nothing', async () => {
      const a = createRedisStore(client, { lockMs: 120 });
      const b = createRedisStore(client, { lockMs: 120 });
      await a.update('u1', 's1', () => ({ state: { by: 'seed' } }), { ttlSec: 60 });
      const late = a.update('u1', 's1', async () => { await sleep(400); return { state: null }; }, { ttlSec: 60 })
        .then(() => 'resolved', (e) => e.message);
      await sleep(200);
      await b.update('u1', 's1', (cur) => ({ state: { ...cur, by: 'other' } }), { ttlSec: 60 });
      expect(await late).toBe('offer store lock lost');
      expect(await a.get('u1', 's1')).toEqual({ by: 'other' });
    });

    // RA-33 (resilience audit at 5ff6f0e): the withdrawal's scrub writes through the same fence (PX with the TTL it
    // read). A scrub whose lease lapses (here: a slow TTL read) rereads and rescrubs under a new lock once, so the
    // other instance's write is kept and still loses its heart-rate fields; a second lapse fails the scrub (the
    // withdrawal records offer-state as owed) and writes nothing stale.
    function slowPttl(times) {
      let left = times;
      return new Proxy(client, {
        get(target, prop) {
          if (prop === 'pttl') {
            return async (...args) => {
              if (left > 0) { left -= 1; await sleep(400); }
              return target.pttl(...args);
            };
          }
          const v = target[prop];
          return typeof v === 'function' ? v.bind(target) : v;
        },
      });
    }
    const HR_STATE = { trackIndex: 1, shownCount: 2, declinedDirs: ['softer'], answers: { o1: { accept: true } }, pending: { offerId: 'o2' } };

    test('a scrub whose lease lapses rereads and rescrubs once: the other write is kept, its HR fields still go', async () => {
      const b = createRedisStore(client, { lockMs: 2000 });
      await b.update('u1', 's1', () => ({ state: HR_STATE }), { ttlSec: 60 });
      const a = createRedisStore(slowPttl(1), { lockMs: 120 });
      const scrub = a.scrubUser('u1');
      await sleep(200); // the scrub's lease has lapsed during its TTL read
      await b.update('u1', 's1', (cur) => ({ state: { ...cur, trackIndex: 7, shownCount: 3 } }), { ttlSec: 60 });
      await scrub;
      const st = await b.get('u1', 's1');
      expect(st.trackIndex).toBe(7);
      expect([st.shownCount, st.declinedDirs, st.answers, st.pending]).toEqual([0, [], {}, null]);
      expect(await client.pttl('offer:set:u1:s1')).toBeGreaterThan(0);
    });

    test('a scrub that lapses twice fails and writes nothing stale', async () => {
      const b = createRedisStore(client, { lockMs: 2000 });
      await b.update('u1', 's1', () => ({ state: HR_STATE }), { ttlSec: 60 });
      const a = createRedisStore(slowPttl(2), { lockMs: 120 });
      const scrub = a.scrubUser('u1').then(() => 'resolved', (e) => e.message);
      await sleep(200);
      await b.update('u1', 's1', (cur) => ({ state: { ...cur, trackIndex: 7 } }), { ttlSec: 60 });
      await sleep(450); // the retry's lease lapses too; another write lands meanwhile
      await b.update('u1', 's1', (cur) => ({ state: { ...cur, trackIndex: 8 } }), { ttlSec: 60 });
      expect(await scrub).toBe('offer store lock lost');
      expect((await b.get('u1', 's1')).trackIndex).toBe(8);
    });

    test('an update inside its lease still writes, and its own token is released', async () => {
      const a = createRedisStore(client, { lockMs: 2000 });
      await a.update('u1', 's1', async () => { await sleep(50); return { state: { by: 'a' } }; }, { ttlSec: 60 });
      expect(await a.get('u1', 's1')).toEqual({ by: 'a' });
      expect(await client.exists('offer:lock:u1:s1')).toBe(0);
    });
  });
});
