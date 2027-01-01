'use strict';

// RA-310: a failed read of the person's baseline was made again on every heart-rate sample (about one a second), against
// a store that is already failing. It is tried again only after RETRY_AFTER_MS; a read that answers is kept.

jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));

const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { RETRY_AFTER_MS } = require('../app/services/offers/params');

test('a baseline read that fails is not repeated on every sample, and is tried again later', async () => {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  let down = true;
  let reads = 0;
  const now = () => clock;
  const store = createMemoryStore({ now });
  const engine = createOfferEngine({
    store,
    bus: createMemoryBus(),
    momentRepo: { async appendRow() { return { ok: true }; }, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => 60,
    restingBaseline: async () => { reads += 1; if (down) throw new Error('mongo down'); return { bpm: 58, days: 9 }; },
    flags: { hrOffersEnabled: () => false },
    deliverLocal: async () => {},
    emitLineShift: () => {},
    now,
  });
  await engine.onSetPlaying({ userId: 'u1', setId: 's1', plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: 'g1' });
  const samples = async (n) => {
    for (let i = 0; i < n; i += 1) {
      clock += 1000;
      await engine.onHrSample({ userId: 'u1', source: 'ble_strap', bpm: 70, sampleAt: new Date(clock).toISOString(), settled: true });
    }
  };
  await samples(5);
  expect(reads).toBe(1);
  down = false;
  clock += RETRY_AFTER_MS;
  await samples(5);
  expect(reads).toBe(2);
  expect((await store.getSample('u1', 's1')).baselineCompare).toEqual(expect.any(String));
});
