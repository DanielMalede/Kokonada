'use strict';

// Round 2 (security-auditor at b09ab81), SEC-380-1 and SEC-380-2: what the offer runtime writes to Redis.
//
// The engine runs on the REAL Redis store over a recording Redis double with Redis's own semantics for the
// commands the store sends (SET with EX/PX/NX, GET, DEL, the release script, SCAN MATCH). Every value written
// under `offer:*` is kept and checked: no heart rate, no reference rate, no `bpm` key. On the real-Redis lane the
// same run reads every `offer:*` key back from the server. A structural case reads offerEngine.js itself, so a
// later edit that hands the store a payload with `bpm` or `refBpm` fails here even before it runs.
//
// SEC-380-2: every key sits under its user, and an account erasure on a process with no offer engine still
// erases them (consentChannel → purgeOfferKeys).

const fs = require('fs');
const path = require('path');
const { createRedisStore, purgeOfferKeys } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');

const U = '64b000000000000000000001';
const OTHER = '64b000000000000000000002';
const SET = 'set-1';
const RESTING = 61;

// A Redis double: a key → { value, exp } map with the semantics the store relies on, recording every write.
function recordingRedis({ now = () => Date.now() } = {}) {
  const data = new Map();
  const writes = [];
  const live = (key) => {
    const e = data.get(key);
    if (!e) return null;
    if (e.exp !== null && now() >= e.exp) { data.delete(key); return null; }
    return e;
  };
  const glob = (pattern) => new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return {
    writes,
    data,
    async set(key, value, ...args) {
      const opts = args.map((a) => (typeof a === 'string' ? a.toUpperCase() : a));
      if (opts.includes('NX') && live(key)) return null;
      let exp = null;
      const ex = opts.indexOf('EX');
      const px = opts.indexOf('PX');
      if (ex >= 0) exp = now() + Number(opts[ex + 1]) * 1000;
      if (px >= 0) exp = now() + Number(opts[px + 1]);
      data.set(key, { value: String(value), exp });
      writes.push({ key, value: String(value) });
      return 'OK';
    },
    async get(key) { return live(key)?.value ?? null; },
    async del(...keys) {
      let n = 0;
      for (const k of keys) if (live(k) && data.delete(k)) n += 1;
      return n;
    },
    // The store's two scripts, by their key count: the lock release (1 key), and the fenced write (2 keys: the lock,
    // then the set key), which sets (EX, PX or no expiry) or deletes only while the lock still holds the token,
    // recording the write.
    async eval(_script, n, ...rest) {
      if (Number(n) === 1) {
        const [key, token] = rest;
        if (live(key)?.value === token) { data.delete(key); return 1; }
        return 0;
      }
      const [lock, key, token, mode, value, ttlSec] = rest;
      if (live(lock)?.value !== token) return -1;
      if (mode === 'del') { data.delete(key); return 1; }
      const ms = { ex: Number(ttlSec) * 1000, px: Number(ttlSec) }[mode];
      data.set(key, { value: String(value), exp: ms === undefined ? null : now() + ms });
      writes.push({ key, value: String(value) });
      return 1;
    },
    async scan(_cursor, _match, pattern) {
      const re = glob(pattern);
      return ['0', [...data.keys()].filter((k) => live(k) && re.test(k))];
    },
    async publish() { return 0; },
  };
}

function engineOn(store, { now }) {
  return createOfferEngine({
    store,
    bus: createMemoryBus(),
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => RESTING,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async () => {},
    emitLineShift: () => {},
    now,
    newId: () => 'o1',
  });
}

// Drives one set through a warm-up, a rise that issues an offer, a shown report and a body match.
async function drive(engine, clock) {
  await engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
  const bpms = [];
  const feed = async (bpm, n) => {
    for (let i = 0; i < n; i += 1) {
      clock.t += 1000;
      bpms.push(bpm);
      await engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: new Date(clock.t).toISOString(), settled: true });
    }
  };
  await feed(73, HR_TRIGGER.minSamples);
  await feed(73 + HR_TRIGGER.k + 11, 3);
  await engine.shown({ userId: U, setId: SET, offerId: 'o1', surface: 'card' });
  await engine.matchBodyNow({ userId: U, setId: SET, surface: 'lock', idemKey: 'm1' });
  return bpms;
}

// Every number a sample carried, and the resting rate, as JSON would print them.
const forbiddenNumbers = (bpms) => [...new Set([...bpms, RESTING])].map(String);

function assertNoRate(values, bpms) {
  expect(values.length).toBeGreaterThan(0);
  for (const raw of values) {
    expect(raw).not.toMatch(/"(?:bpm|refBpm|restingBpm|heartRate)"/i);
    let parsed;
    try { parsed = JSON.parse(raw); } catch { continue; } // a lock token is not JSON
    const numbers = [];
    JSON.stringify(parsed, (_k, v) => { if (typeof v === 'number') numbers.push(String(v)); return v; });
    for (const n of forbiddenNumbers(bpms)) expect(numbers).not.toContain(n);
  }
}

describe('SEC-380-1: no heart rate under offer:* (recording Redis)', () => {
  test('a whole set (samples, an offer, shown, a body match) writes no rate and no bpm key', async () => {
    const clock = { t: Date.parse('2026-12-18T09:00:00.000Z') };
    const redis = recordingRedis({ now: () => clock.t });
    const engine = engineOn(createRedisStore(redis), { now: () => clock.t });
    const bpms = await drive(engine, clock);
    const offerWrites = redis.writes.filter((w) => w.key.startsWith('offer:'));
    expect(offerWrites.some((w) => w.key === `offer:hr:${U}:${SET}`)).toBe(true);
    assertNoRate(offerWrites.map((w) => w.value), bpms);
  });

  test('the store itself drops a rate it is handed', async () => {
    const redis = recordingRedis();
    await createRedisStore(redis).setSample(U, SET, {
      source: 'ble_strap', bpm: 88, refBpm: 77, sampleAt: 'x', settled: true, bodyState: 'brisk',
    }, 10);
    assertNoRate(redis.writes.map((w) => w.value), [88, 77]);
  });
});

// The `store.setSample(` calls in offerEngine.js, each with its whole argument list.
function setSampleCalls(src) {
  const calls = [];
  let i = src.indexOf('store.setSample(');
  while (i >= 0) {
    let depth = 0;
    let j = i + 'store.setSample'.length;
    for (; j < src.length; j += 1) {
      if (src[j] === '(') depth += 1;
      else if (src[j] === ')') { depth -= 1; if (depth === 0) break; }
    }
    calls.push(src.slice(i, j + 1));
    i = src.indexOf('store.setSample(', j);
  }
  return calls;
}
const carriesRate = (call) => /\bbpm\b|refBpm|referenceBpm|\.\.\.\s*sample\b|,\s*sample\s*,/.test(call);

describe('SEC-380-1: structural', () => {
  test('the checker bites: a payload with bpm, refBpm or the whole sample is caught', () => {
    expect(carriesRate('store.setSample(k, s, { ...sample, refBpm: referenceBpm(t) }, 5)')).toBe(true);
    expect(carriesRate('store.setSample(k, s, { source, bpm, sampleAt }, 5)')).toBe(true);
    expect(carriesRate('store.setSample(k, s, sample, 5)')).toBe(true);
    expect(carriesRate('store.setSample(k, s, { source: sample.source, bodyState: body.bodyState }, 5)')).toBe(false);
  });

  test('every setSample call in the engine hands the store no rate', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/services/offers/offerEngine.js'), 'utf8');
    const calls = setSampleCalls(src);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(carriesRate(call)).toBe(false);
  });
});

describe('SEC-380-2: keys under the user, erased on an account erasure with no engine on this process', () => {
  test('every key the run wrote names the user; purgeOfferKeys leaves none of them and all of another user\'s', async () => {
    const clock = { t: Date.parse('2026-12-18T09:00:00.000Z') };
    const redis = recordingRedis({ now: () => clock.t });
    const store = createRedisStore(redis);
    await drive(engineOn(store, { now: () => clock.t }), clock);
    await store.update(OTHER, 'x', () => ({ state: { n: 1 } }), { ttlSec: 60 });
    const ours = [...redis.data.keys()].filter((k) => k.startsWith('offer:') && !k.includes(OTHER));
    expect(ours.length).toBeGreaterThan(0);
    for (const k of ours) expect(k).toMatch(new RegExp(`^offer:(?:set|hr|user|lock):${U}(?::|$)`));
    await purgeOfferKeys(redis, U);
    expect([...redis.data.keys()].filter((k) => k.includes(U))).toEqual([]);
    expect([...redis.data.keys()]).toEqual([`offer:set:${OTHER}:x`]);
  });

  test('consentChannel.publishAccountErased with no engine: publishes on kokonada:consent and erases the keys', async () => {
    jest.resetModules();
    const redis = recordingRedis();
    const published = [];
    redis.publish = async (channel, msg) => { published.push({ channel, msg: JSON.parse(msg) }); return 1; };
    jest.doMock('../app/config/redis', () => ({ getRedis: () => redis }));
    const { createRedisStore: make } = require('../app/services/offers/offerStore');
    await make(redis).update(U, SET, () => ({ state: { n: 1 } }), { ttlSec: 60 });
    await make(redis).setUserSet(U, SET, 60);
    const channel = require('../app/services/offers/consentChannel');
    expect(await channel.publishAccountErased(U)).toBe('published');
    expect(published).toEqual([{ channel: 'kokonada:consent', msg: { userId: U, grantId: null, at: expect.any(String), scope: 'erase' } }]);
    expect([...redis.data.keys()]).toEqual([]);
    jest.dontMock('../app/config/redis');
  });
});

describeRealRedis('SEC-380-1/2 on real Redis', (url) => {
  let client;
  beforeAll(async () => { client = await openTestRedis(url); });
  afterAll(async () => { if (client) await client.quit(); });
  beforeEach(() => flushTestDb(client));

  test('no offer:* value holds a rate; every key is under the user; purge leaves none', async () => {
    const clock = { t: Date.now() };
    const bpms = await drive(engineOn(createRedisStore(client), { now: () => clock.t }), clock);
    const keys = await client.keys('offer:*');
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(k).toMatch(new RegExp(`^offer:(?:set|hr|user|lock):${U}(?::|$)`));
    assertNoRate(await Promise.all(keys.map((k) => client.get(k))), bpms);
    await purgeOfferKeys(client, U);
    expect(await client.keys('offer:*')).toEqual([]);
  });
});
