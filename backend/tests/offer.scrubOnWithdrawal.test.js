'use strict';

// BE-567 (owner ruling 2026-12-22): a health-consent withdrawal erases EVERY heart-rate-derived trace, not only
// the live sample and the pending offer. In the offer store that is, for every set of the user (the playing one
// and any ended one still under its TTL): the counter, the declined directions, the shown / answered / closed
// offer ids, the body-match results (they hold the body word) and the start-offer flag; and every live sample
// key (`offer:hr:`). What is not derived from the heart rate stays, so the set keeps playing and a late answer
// is still refused CONSENT_WITHDRAWN (S-11): the set's plan grant, direction, context, length, position,
// playback and the user's live-set pointer. Another user's keys are never touched.
//
// The store contract runs on the memory store and, on the real-Redis lane, on Redis. The engine half runs two
// "instances" on one store and one bus, with stateful fakes (the consent ledger answers from its own map).

const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore, createRedisStore, scrubOfferKeys } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');

const HR_FIELDS_CLEARED = {
  pending: null,
  shownCount: 0,
  declinedDirs: [],
  lastShownAtTrack: null,
  steerAtTrack: null,
  shown: {},
  answers: {},
  closed: {},
  matches: {},
  startOffered: false,
  hrSources: [],
  strap: null,
};

const liveSet = (userId, setId, over = {}) => ({
  v: 1,
  userId,
  setId,
  setLenMin: 40,
  planGrantId: 'g1',
  planDir: 'up',
  contextKey: 'walking',
  status: 'playing',
  playback: 'playing',
  trackIndex: 3,
  pending: { offerId: 'o3', kind: 'mid', dir: 'softer', isLast: true, issuedAtTrack: 3, shown: true },
  shownCount: 2,
  declinedDirs: ['livelier'],
  lastShownAtTrack: 3,
  steerAtTrack: 2,
  shown: { o1: false, o3: true },
  answers: { o1: { accept: false, appliesFrom: null } },
  closed: { o1: 'answered' },
  matches: { k1: { ok: true, applied: true, dir: 'softer', bodyState: 'quiet', appliesFrom: 'next' } },
  startOffered: true,
  hrSources: ['ble_strap'],
  strap: 'settled',
  ...over,
});
const SAMPLE = { source: 'ble_strap', sampleAt: '2026-12-22T10:00:00.000Z', settled: true, bodyState: 'brisk' };

function scrubContract(makeStore) {
  let store;
  beforeEach(async () => { store = await makeStore(); });

  async function seed(userId) {
    for (const [setId, over] of [['s-live', {}], ['s-ended', { status: 'ended', trackIndex: 9 }]]) {
      await store.update(userId, setId, () => ({ state: liveSet(userId, setId, over), result: null }), { ttlSec: 600 });
      await store.setSample(userId, setId, SAMPLE, 600);
    }
    await store.setUserSet(userId, 's-live', 600);
  }

  test('scrubUser clears every heart-rate-derived field of every set of the user and keeps the rest', async () => {
    await seed('u1');
    await store.scrubUser('u1');
    expect(await store.get('u1', 's-live')).toEqual({ ...liveSet('u1', 's-live'), ...HR_FIELDS_CLEARED });
    expect(await store.get('u1', 's-ended'))
      .toEqual({ ...liveSet('u1', 's-ended', { status: 'ended', trackIndex: 9 }), ...HR_FIELDS_CLEARED });
  });

  test('scrubUser deletes every live sample of the user and keeps the live-set pointer', async () => {
    await seed('u1');
    await store.scrubUser('u1');
    expect(await store.getSample('u1', 's-live')).toBeNull();
    expect(await store.getSample('u1', 's-ended')).toBeNull();
    expect(await store.getUserSet('u1')).toBe('s-live');
  });

  test('scrubUser never touches another user\'s keys', async () => {
    await seed('u1');
    await seed('u2');
    await store.scrubUser('u1');
    expect(await store.get('u2', 's-live')).toEqual(liveSet('u2', 's-live'));
    expect(await store.getSample('u2', 's-ended')).toEqual(SAMPLE);
    expect(await store.getUserSet('u2')).toBe('s-live');
  });

  test('scrubUser on a user with nothing stored is a no-op, and the per-set lock still works after it', async () => {
    await expect(store.scrubUser('u9')).resolves.toBe(0);
    await seed('u1');
    await store.scrubUser('u1');
    await store.update('u1', 's-live', (st) => ({ state: { ...st, trackIndex: 4 }, result: null }), { ttlSec: 600 });
    expect((await store.get('u1', 's-live')).trackIndex).toBe(4);
  });

  // BE-672 / ARCH-2 Gap A: a withdrawal of a grant a newer one replaced scrubs only the sets built under the withdrawn
  // grant (their stored planGrantId) and only their samples; a set of the newer grant keeps all of its own.
  test('scrubUser with a grantId scrubs only that grant\'s sets and their samples', async () => {
    await store.update('u1', 's-old', () => ({ state: liveSet('u1', 's-old', { planGrantId: 'g1' }), result: null }), { ttlSec: 600 });
    await store.update('u1', 's-new', () => ({ state: liveSet('u1', 's-new', { planGrantId: 'g2' }), result: null }), { ttlSec: 600 });
    await store.setSample('u1', 's-old', SAMPLE, 600);
    await store.setSample('u1', 's-new', SAMPLE, 600);
    await store.setUserSet('u1', 's-old', 600);
    await expect(store.scrubUser('u1', { grantId: 'g1' })).resolves.toBe(2);
    expect(await store.get('u1', 's-old')).toEqual({ ...liveSet('u1', 's-old', { planGrantId: 'g1' }), ...HR_FIELDS_CLEARED });
    expect(await store.getSample('u1', 's-old')).toBeNull();
    expect(await store.get('u1', 's-new')).toEqual(liveSet('u1', 's-new', { planGrantId: 'g2' }));
    expect(await store.getSample('u1', 's-new')).toEqual(SAMPLE);
    expect(await store.getUserSet('u1')).toBe('s-old');
  });

  test('scrubUser refuses a grantId that is not a non-empty string, before anything is scrubbed', async () => {
    await seed('u1');
    for (const bad of ['', 7, {}]) await expect(store.scrubUser('u1', { grantId: bad })).rejects.toThrow(/grant id/);
    expect(await store.get('u1', 's-live')).toEqual(liveSet('u1', 's-live'));
    expect(await store.getSample('u1', 's-live')).toEqual(SAMPLE);
  });

  test('scrubUser refuses an id holding a glob character or a colon', async () => {
    await expect(store.scrubUser('*')).rejects.toThrow(/user id/);
    await expect(store.scrubUser('u1:x')).rejects.toThrow(/user id/);
  });
}

describe('offer store scrub — memory', () => {
  scrubContract(async () => createMemoryStore());

  test('a scrub never extends a set state\'s life: it expires when it would have', async () => {
    let now = 1_000_000;
    const store = createMemoryStore({ now: () => now });
    await store.update('u1', 's1', () => ({ state: liveSet('u1', 's1'), result: null }), { ttlSec: 10 });
    now += 6_000;
    await store.scrubUser('u1');
    expect((await store.get('u1', 's1')).shownCount).toBe(0);
    now += 5_000;
    expect(await store.get('u1', 's1')).toBeNull();
  });
});

describeRealRedis('offer store scrub — redis', (url) => {
  let client;
  beforeAll(async () => { client = await openTestRedis(url); });
  afterAll(async () => { if (client) await client.quit(); });
  scrubContract(async () => { await flushTestDb(client); return createRedisStore(client); });

  test('a scrub keeps the set state\'s expiry (never extended); the no-engine path scrubs the same way', async () => {
    await flushTestDb(client);
    const store = createRedisStore(client);
    await store.update('u1', 's1', () => ({ state: liveSet('u1', 's1'), result: null }), { ttlSec: 50 });
    await store.update('u1', 's2', () => ({ state: liveSet('u1', 's2'), result: null }), { ttlSec: 50 });
    await store.setSample('u1', 's2', SAMPLE, 50);
    await store.scrubUser('u1');
    const ttl = await client.pttl('offer:set:u1:s1');
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(50_000);
    await store.update('u1', 's2', () => ({ state: liveSet('u1', 's2'), result: null }), { ttlSec: 50 });
    await store.setSample('u1', 's2', SAMPLE, 50);
    await scrubOfferKeys(client, 'u1');
    expect(await store.get('u1', 's2')).toEqual({ ...liveSet('u1', 's2'), ...HR_FIELDS_CLEARED });
    expect(await store.getSample('u1', 's2')).toBeNull();
    expect(await client.exists('offer:lock:u1:s2')).toBe(0);
  });

  test('consentChannel.scrubOfferState with no engine on this process scrubs straight on Redis', async () => {
    await flushTestDb(client);
    const store = createRedisStore(client);
    await store.update('u1', 's1', () => ({ state: liveSet('u1', 's1'), result: null }), { ttlSec: 50 });
    await store.update('u2', 's1', () => ({ state: liveSet('u2', 's1'), result: null }), { ttlSec: 50 });
    let channel;
    jest.isolateModules(() => {
      jest.doMock('../app/config/redis', () => ({ getRedis: () => client }));
      channel = require('../app/services/offers/consentChannel');
    });
    channel.bindEngine(() => null);
    expect(await channel.scrubOfferState('u1')).toBe(1);
    expect(await store.get('u1', 's1')).toEqual({ ...liveSet('u1', 's1'), ...HR_FIELDS_CLEARED });
    expect(await store.get('u2', 's1')).toEqual(liveSet('u2', 's1'));
    jest.dontMock('../app/config/redis');
  });
});

// ── the engine: a withdrawal scrubs on every instance ───────────────────────────────────────────────────────

const U = 'u1';
const OTHER = 'u2';
const SET = 's1';
const ENDED = 's0';
const G1 = 'g1';

function makeWorld() {
  let clock = Date.parse('2026-12-22T10:00:00.000Z');
  const now = () => clock;
  const advance = (ms) => { clock += ms; };
  const store = createMemoryStore({ now });
  const bus = createMemoryBus();
  const consent = {
    grants: new Map([[U, G1], [OTHER, 'g2']]),
    async currentGrantId(userId) { return this.grants.get(userId) || null; },
  };
  const momentRepo = {
    rows: [],
    async appendRow(row) { this.rows.push({ ...row, at: new Date(clock) }); },
    async eraseHrRows({ userId }) {
      const keep = this.rows.filter((r) => !(r.userId === userId && r.src === 'hr'));
      const deleted = this.rows.length - keep.length;
      this.rows = keep;
      return { deleted };
    },
    async mirrorOffers() {},
  };
  const lineShifts = [];
  let ids = 0;
  const sockets = [];
  const instance = () => createOfferEngine({
    store,
    bus,
    momentRepo,
    consent,
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => {
      for (const s of sockets) if (s.userId === userId) s.got.push({ event, payload });
    },
    emitLineShift: (p) => lineShifts.push(p),
    now,
    newId: () => `o${++ids}`,
  });
  const socket = (userId = U) => { const s = { userId, got: [] }; sockets.push(s); return s; };
  return { now, advance, store, consent, lineShifts, instance, socket };
}

const iso = (ms) => new Date(ms).toISOString();
async function feed(w, engine, userId, bpm, n) {
  for (let i = 0; i < n; i += 1) {
    w.advance(1000);
    await engine.onHrSample({ userId, source: 'ble_strap', bpm, sampleAt: iso(w.now()), settled: true });
  }
}
async function rise(w, engine, userId) {
  await feed(w, engine, userId, 70, HR_TRIGGER.minSamples);
  await feed(w, engine, userId, 70 + HR_TRIGGER.k + 10, 3);
}
const candidates = (sock) => sock.got.filter((g) => g.event === 'offer_candidate').map((g) => g.payload);

describe('offer engine — a withdrawal scrubs every heart-rate-derived trace', () => {
  async function playedWorld() {
    const w = makeWorld();
    const a = w.instance();
    const b = w.instance();
    const sock = w.socket(U);
    const other = w.socket(OTHER);
    // An ended set of the user still under its TTL, with a declined offer.
    await w.store.update(U, ENDED, () => ({ state: liveSet(U, ENDED, { status: 'ended', pending: null }), result: null }), { ttlSec: 600 });
    // The playing set: a shown offer answered, then a body match, then a second offer shown and pending.
    await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
    await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
    await rise(w, a, U);
    const first = candidates(sock).at(-1);
    await a.shown({ userId: U, setId: SET, offerId: first.offerId, surface: 'card' });
    await a.answer({ userId: U, setId: SET, offerId: first.offerId, accept: false, surface: 'card', idemKey: 'i1' });
    // Another user's set, untouched by the first user's withdrawal.
    await a.onSetPlaying({ userId: OTHER, setId: 'x1', plan: { consentGrantId: 'g2', setLenMin: 40, dir: 'auto' } });
    await a.onPlayback({ userId: OTHER, setId: 'x1', state: 'playing' });
    await rise(w, a, OTHER);
    const theirs = candidates(other).at(-1);
    await a.shown({ userId: OTHER, setId: 'x1', offerId: theirs.offerId, surface: 'card' });
    return { w, a, b, sock, first };
  }

  test('every set of the user loses its counters, answers, closed ids and samples; the plan grant and position stay', async () => {
    const { w, b } = await playedWorld();
    const before = await w.store.get(U, SET);
    expect(before.shownCount).toBe(1);
    expect(before.declinedDirs.length).toBeGreaterThan(0);

    w.consent.grants.delete(U);
    await b.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });

    const after = await w.store.get(U, SET);
    expect(after).toEqual({ ...before, ...HR_FIELDS_CLEARED });
    expect(after.planGrantId).toBe(G1);
    expect(await w.store.get(U, ENDED)).toEqual({ ...liveSet(U, ENDED, { status: 'ended', pending: null }), ...HR_FIELDS_CLEARED });
    expect(await w.store.getSample(U, SET)).toBeNull();
    expect(await w.store.getUserSet(U)).toBe(SET);
  });

  test('a late answer of the answered offer is still refused CONSENT_WITHDRAWN', async () => {
    const { w, a, first } = await playedWorld();
    w.consent.grants.delete(U);
    await a.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    expect(await a.answer({ userId: U, setId: SET, offerId: first.offerId, accept: true, surface: 'lock', idemKey: 'late' }))
      .toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
  });

  test('a new grant during the same set opens no offer: the zeroed counter is no way around the cap', async () => {
    const { w, a, sock } = await playedWorld();
    w.consent.grants.delete(U);
    await a.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    const seen = candidates(sock).length;
    w.consent.grants.set(U, 'g-new');
    w.advance(10 * 60 * 1000);
    await rise(w, a, U);
    await rise(w, a, U);
    expect(candidates(sock).length).toBe(seen);
    expect((await w.store.get(U, SET)).shownCount).toBe(0);
  });

  test('another user\'s offer state is untouched', async () => {
    const { w, a } = await playedWorld();
    const theirs = await w.store.get(OTHER, 'x1');
    const theirSample = await w.store.getSample(OTHER, 'x1');
    w.consent.grants.delete(U);
    await a.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    expect(await w.store.get(OTHER, 'x1')).toEqual(theirs);
    expect(await w.store.getSample(OTHER, 'x1')).toEqual(theirSample);
    expect(theirs.shownCount).toBe(1);
  });

  test('a queued withdrawal of an OLDER grant scrubs nothing of the set the newer grant runs', async () => {
    const { w, a } = await playedWorld();
    const before = await w.store.get(U, SET);
    await a.publishConsentWithdrawn({ userId: U, grantId: 'g-old', at: iso(w.now()), scope: 'older' });
    expect(await w.store.get(U, SET)).toEqual(before);
  });

  test('scrubOfferState with a grantId scrubs only the sets built under it', async () => {
    const { w, a } = await playedWorld();
    const before = await w.store.get(U, SET);
    await a.scrubOfferState(U, { grantId: 'g-not-this-set' });
    expect(await w.store.get(U, SET)).toEqual(before);
    await a.scrubOfferState(U, { grantId: before.planGrantId });
    expect(await w.store.get(U, SET)).toEqual({ ...before, ...HR_FIELDS_CLEARED });
  });

  test('scrubOfferState scrubs through the engine\'s store (the consent service\'s own step)', async () => {
    const { w, a } = await playedWorld();
    const before = await w.store.get(U, SET);
    await a.scrubOfferState(U);
    expect(await w.store.get(U, SET)).toEqual({ ...before, ...HR_FIELDS_CLEARED });
    expect(await w.store.get(OTHER, 'x1')).not.toEqual(expect.objectContaining({ shownCount: 0 }));
  });
});
