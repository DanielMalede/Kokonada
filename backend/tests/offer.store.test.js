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
});
