'use strict';

// RA-7, RA-8 and RA-10 (resilience audit of #380 at 2720e83).
// RA-7: a replayed or backward `toIndex` expired a shown offer (and declined its direction) and moved the track back.
// RA-8: the idle eviction's boundary: a user with live samples is never evicted; exactly LOCAL_IDLE_EVICT_S idle
//   is kept; one millisecond past it is evicted.
// RA-10: a failed publish (Redis down) left this instance's own held vitals, and on erasure the user's offer keys,
//   in place: the local half of a withdrawal runs before the publish, so the local instance is clean either way.

const { HR_TRIGGER, LOCAL_IDLE_EVICT_S } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';

function world({ bus } = {}) {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const store = createMemoryStore({ now });
  const rows = [];
  const engine = createOfferEngine({
    store, bus: bus || createMemoryBus(),
    momentRepo: { async appendRow(r) { rows.push(r); }, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => 'o1',
  });
  const sample = (bpm) => {
    clock += 1000;
    return engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true });
  };
  const start = async () => {
    await engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
    await engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
  };
  return { engine, store, rows, sample, start, advance: (ms) => { clock += ms; } };
}

test('RA-7: a replayed or backward boundary neither expires a shown offer nor moves the track back', async () => {
  const w = world();
  await w.start();
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) await w.sample(70);
  for (let i = 0; i < 3; i += 1) await w.sample(70 + HR_TRIGGER.k + 10);
  expect((await w.store.get(U, SET)).pending?.offerId).toBe('o1');
  await w.engine.shown({ userId: U, setId: SET, offerId: 'o1', surface: 'card' });
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 0 }); // the current track again: a replay
  let st = await w.store.get(U, SET);
  expect(st.pending?.offerId).toBe('o1');
  expect(st.declinedDirs).not.toContain('livelier');
  expect(w.rows.filter((r) => r.kind === 'offer_unanswered')).toEqual([]);
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 2 });
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 }); // backward
  st = await w.store.get(U, SET);
  expect(st.trackIndex).toBe(2);
});

test('RA-8: a user with live samples is never evicted; exactly LOCAL_IDLE_EVICT_S idle is kept; past it is evicted', async () => {
  const w = world();
  for (let i = 0; i < 140; i += 1) {
    w.advance(4000);
    await w.sample(70);
    await w.engine.sweepSourceLoss();
    expect(w.engine.heldVitals(U)).toBe(true);
  }
  w.advance(LOCAL_IDLE_EVICT_S * 1000);
  await w.engine.sweepSourceLoss();
  expect(w.engine.heldVitals(U)).toBe(true);
  w.advance(1);
  await w.engine.sweepSourceLoss();
  expect(w.engine.heldVitals(U)).toBe(false);
});

test('RA-10: a failed publish still drops this instance\'s held vitals and, on erasure, the user\'s offer keys', async () => {
  const failing = { kind: 'down', async publish() { throw new Error('Connection is closed.'); }, subscribe() {} };
  const w = world({ bus: failing });
  await w.start();
  await w.sample(80);
  expect(w.engine.heldVitals(U)).toBe(true);
  await expect(w.engine.publishConsentWithdrawn({ userId: U, grantId: 'g1' })).rejects.toThrow();
  expect(w.engine.heldVitals(U)).toBe(false);
  const e = world({ bus: failing });
  await e.start();
  await e.sample(80);
  await expect(e.engine.publishAccountErased({ userId: U })).rejects.toThrow();
  expect(e.engine.heldVitals(U)).toBe(false);
  expect(e.store.keys().filter((k) => k.includes(`:${U}`))).toEqual([]);
});
