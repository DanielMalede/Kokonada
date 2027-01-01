'use strict';

// RA-19 (resilience audit of #380 at bb1d9bd): RA-10 made a withdrawal act locally BEFORE it publishes, but a local
// half that threw (the offer store timing out on getUserSet) skipped the publish, so every OTHER instance kept the
// user's held vitals after a withdrawal. The publish now always runs; the local error is rethrown after it.

const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';

function engineOn(bus, store, now) {
  return createOfferEngine({
    store, bus,
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => 'o1',
  });
}

test('RA-19: a local failure does not stop the publish: the other instance still drops its held vitals, and the caller still hears the error', async () => {
  const clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const bus = createMemoryBus();
  const storeA = createMemoryStore({ now });
  storeA.getUserSet = async () => { throw new Error('offer store lock timeout'); };
  const a = engineOn(bus, storeA, now);
  const b = engineOn(bus, createMemoryStore({ now }), now);
  await b.onHrSample({ userId: U, source: 'ble_strap', bpm: 80, sampleAt: new Date(clock).toISOString(), settled: true });
  expect(b.heldVitals(U)).toBe(true);

  await expect(a.publishConsentWithdrawn({ userId: U, grantId: 'g1' })).rejects.toThrow('offer store lock timeout');
  await new Promise((resolve) => setImmediate(resolve));
  expect(b.heldVitals(U)).toBe(false);
});
