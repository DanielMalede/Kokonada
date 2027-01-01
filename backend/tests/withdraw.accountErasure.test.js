'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// SEC-380-2 (round 2): deleting an account (the real erasure cascade, services/privacy/erasure.js, on real Mongo)
// drops the heart-rate state every offer engine holds for the user and every offer key of the user, and nobody
// else's. Two engines share one in-process bus and store, as two replicas share Redis.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const runtime = require('../app/services/offers');
const { eraseUserChildData } = require('../app/services/privacy/erasure');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_offer_account_erasure' });
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await mongoose.disconnect(); await mem.stop(); });

test('an account erasure leaves no held vitals on any instance and no offer key of the user', async () => {
  const user = String(new mongoose.Types.ObjectId());
  const other = String(new mongoose.Types.ObjectId());
  let clock = Date.parse('2026-12-18T09:00:00.000Z');
  const store = createMemoryStore({ now: () => clock });
  const bus = createMemoryBus();
  const make = () => createOfferEngine({
    store,
    bus,
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async () => {},
    emitLineShift: () => {},
    now: () => clock,
  });
  const here = make();
  const there = make();
  runtime.useOfferEngine(here);
  for (const [engine, u] of [[there, user], [there, other]]) {
    await engine.onSetPlaying({ userId: u, setId: 's1', plan: { consentGrantId: 'g1', setLenMin: 40 } });
    await engine.onPlayback({ userId: u, setId: 's1', state: 'playing' });
    clock += 1000;
    await engine.onHrSample({ userId: u, source: 'ble_strap', bpm: 80, sampleAt: new Date(clock).toISOString(), settled: true });
  }
  expect(there.heldVitals(user)).toBe(true);

  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  await eraseUserChildData(user);
  errors.mockRestore();

  expect(there.heldVitals(user)).toBe(false);
  expect(here.heldVitals(user)).toBe(false);
  expect(store.keys().filter((k) => k.includes(user))).toEqual([]);
  expect(there.heldVitals(other)).toBe(true);
  expect(store.keys().filter((k) => k.includes(other)).length).toBeGreaterThan(0);
});
