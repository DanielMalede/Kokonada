'use strict';
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const U = 'u1'; const SET = 's1';
function world() {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const store = createMemoryStore({ now });
  const rows = [];
  const engine = createOfferEngine({
    store, bus: createMemoryBus(),
    momentRepo: { async appendRow(r) { rows.push(r); }, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => 'o1',
  });
  const sample = (bpm) => { clock += 1000; return engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true }); };
  return { engine, store, rows, sample };
}
test('RA-17: a previous-track boundary expires a shown offer and moves the track back; a replay of it does nothing', async () => {
  const w = world();
  await w.engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await w.engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 2 });
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) await w.sample(70);
  for (let i = 0; i < 3; i += 1) await w.sample(70 + HR_TRIGGER.k + 10);
  expect((await w.store.get(U, SET)).pending?.offerId).toBe('o1');
  await w.engine.shown({ userId: U, setId: SET, offerId: 'o1', surface: 'card' });
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
  let st = await w.store.get(U, SET);
  expect(st.trackIndex).toBe(1);
  expect(st.pending).toBeNull();
  expect(st.closed.o1).toBe('expired');
  expect(w.rows.filter((r) => r.kind === 'offer_unanswered')).toHaveLength(1);
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
  st = await w.store.get(U, SET);
  expect(st.trackIndex).toBe(1);
  expect(w.rows.filter((r) => r.kind === 'offer_unanswered')).toHaveLength(1);
  await w.engine.onBoundary({ userId: U, setId: SET, toIndex: 2 });
  expect((await w.store.get(U, SET)).trackIndex).toBe(2);
});
