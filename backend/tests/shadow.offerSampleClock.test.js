'use strict';

// RA-18 (resilience audit of #380 at bb1d9bd): the RA-13 guard (a sample not newer than the held one is dropped)
// let ONE sample stamped an hour ahead freeze the held sample: every correct-clock sample after it is "older" and
// dropped, so the body word went null for the hour. A sample stamped past the source's freshness window, or one
// whose stamp cannot be read, is dropped and never held.

const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';
const BASE = Date.parse('2026-12-17T10:00:00.000Z');

function world() {
  let clock = BASE;
  const now = () => clock;
  const store = createMemoryStore({ now });
  const engine = createOfferEngine({
    store, bus: createMemoryBus(),
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => 'o1',
  });
  const at = (offsetMs, bpm = 125) => engine.onHrSample({
    userId: U, source: 'ble_strap', bpm, sampleAt: new Date(BASE + offsetMs).toISOString(), settled: true,
  });
  return { engine, store, at, setNow: (ms) => { clock = BASE + ms; } };
}

async function start(w) {
  await w.engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await w.engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
}

test('RA-18: one sample stamped an hour ahead does not freeze the held sample', async () => {
  const w = world();
  await start(w);
  w.setNow(1000);
  await w.at(3600 * 1000); // an hour ahead of the server clock
  await w.at(1000); // the correct clock
  expect((await w.engine.bodyNow(U)).bodyState).toBe('active');
});

test('RA-18: a sample whose stamp cannot be read is dropped and held nowhere', async () => {
  const w = world();
  await start(w);
  w.setNow(1000);
  await w.engine.onHrSample({ userId: U, source: 'ble_strap', bpm: 125, sampleAt: 'not a time', settled: true });
  expect(w.engine.heldVitals(U)).toBe(false);
  await w.at(1000);
  expect((await w.engine.bodyNow(U)).bodyState).toBe('active');
});
