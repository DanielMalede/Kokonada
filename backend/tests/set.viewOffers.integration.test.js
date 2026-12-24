'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// BE-731 (security review S3-5, resilience RA-202): H-03 (GET /api/sets/:setId) read the offer state at
// `offer:set:<setId>`, a key nothing writes (the store's key is per user and set), so pendingOfferId was always null;
// and it showed the set's heart-rate rows under ANY current grant, not only the one the set was built under.
// Over HTTP, on the real set engine, the real offer engine on the real setBus, real Mongo and the real consent records.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const request = require('supertest');
const { startMongo, makeUser, buildApp } = require('./helpers/setTrackHarness');
const setEngine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { attachToSetBus } = require('../app/services/offers/wiring');
const momentPort = require('../app/services/offers/momentPort');
const consentChannel = require('../app/services/offers/consentChannel');
const runtime = require('../app/services/offers');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
let app;
beforeAll(async () => { stop = await startMongo('kokonada_set_view_offers'); app = buildApp(); });
afterAll(async () => { consentChannel.bindEngine(null); runtime.shutdownOfferRuntime(); await stop(); });

let clock;
let w;
beforeEach(() => {
  live._resetMemory();
  process.env.HR_OFFERS_ENABLED = 'true';
  clock = Date.now();
  const got = [];
  const engine = createOfferEngine({
    store: createMemoryStore({ now: () => clock }),
    bus: createMemoryBus(),
    momentRepo: momentPort,
    consent: { currentGrantId: runtime.currentGrantId },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => { got.push({ event, payload }); },
    emitLineShift: (p) => setBus.emit(setBus.EVENTS.LINE_SHIFT, p),
    now: () => clock,
  });
  consentChannel.bindEngine(() => engine);
  w = { got, engine, wired: attachToSetBus(engine, setBus) };
});
afterEach(() => { w.wired.detach(); delete process.env.HR_OFFERS_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
};
let req = 0;
async function playingSet(userId) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await setEngine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'walking', lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  expect((await setEngine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  expect((await setEngine.playback({ userId, payload: { v: 3, setId: s.setId, state: 'playing' } })).ok).toBe(true);
  await w.wired.idle();
  return s.setId;
}
async function candidate(userId) {
  const sample = (bpm) => { clock += 1000; setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 'x', source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true }); };
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) sample(70);
  for (let i = 0; i < 3; i += 1) sample(70 + HR_TRIGGER.k + 10);
  await w.wired.idle();
  const c = w.got.filter((g) => g.event === 'offer_candidate');
  expect(c).toHaveLength(1);
  return c[0].payload.offerId;
}

test('H-03 with one pending offer returns its id', async () => {
  const { userId, auth } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const offerId = await candidate(userId);
  const res = await request(app).get(`/api/sets/${setId}`).set('Authorization', auth);
  expect(res.status).toBe(200);
  expect(res.body.offers.pendingOfferId).toBe(offerId);
});

test('H-03 shows the set\'s heart-rate rows only under the grant the set was built with', async () => {
  const { userId, auth } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const offerId = await candidate(userId);
  await w.engine.answer({ userId, setId, offerId, accept: true, surface: 'card', idemKey: 'k1' });
  await w.wired.idle();
  const under = await request(app).get(`/api/sets/${setId}`).set('Authorization', auth);
  expect(under.body.shifts.some((s) => s.src === 'hr')).toBe(true);
  await grant(userId); // a newer grant: the set was not built under it
  const after = await request(app).get(`/api/sets/${setId}`).set('Authorization', auth);
  expect(after.status).toBe(200);
  expect(after.body.shifts.filter((s) => s.src === 'hr')).toEqual([]);
});
