'use strict';

// RA-6 (resilience audit of #380 at 2720e83): bodyNow reads the user's set, its state and its shared sample from
// Redis. A Redis blip rejected the whole of H-26 with a 500 for every Pulse open. The body block is an estimate
// that may be empty (R-07); it degrades to the null word, and the resting tile still answers.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/services/body/restingDisplay', () => ({ restingHrDisplay: async () => ({ bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' }) }));
const mockCapture = jest.fn();
jest.mock('../app/config/sentry', () => ({ captureException: (...a) => mockCapture(...a) }));

const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const runtime = require('../app/services/offers');
const { getPulseState } = require('../app/controllers/pulseController');

afterAll(() => runtime.shutdownOfferRuntime());

test('RA-6: a Redis error on the live sample degrades the body block, never the endpoint', async () => {
  const down = async () => { throw new Error('Connection is closed.'); };
  const store = { ...createMemoryStore(), getUserSet: down, get: down, getSample: down };
  runtime.useOfferEngine(createOfferEngine({
    store, bus: createMemoryBus(),
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => false }, deliverLocal: async () => {}, emitLineShift: () => {},
  }));
  const res = { json: jest.fn(), status: jest.fn(function status() { return this; }) };
  const next = jest.fn();
  await getPulseState({ user: { _id: 'u1' } }, res, next);
  expect(next).not.toHaveBeenCalled();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
    body: { bodyState: null, estimate: true, source: null, sampleAt: null },
    restingHr: { bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' },
  }));
  // Reported by scope and step only: no user id in what goes to Sentry.
  expect(mockCapture).toHaveBeenCalled();
  expect(JSON.stringify(mockCapture.mock.calls)).not.toContain('u1');
});
