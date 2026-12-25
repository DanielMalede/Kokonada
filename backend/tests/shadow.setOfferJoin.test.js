'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// The resilience review's pins at the handover between track 3 (the set) and track 4 (the offers), on the real set
// engine, the real setBus and wiring, the real offer engine, real Mongo and the real consent records. Only Redis
// (absent), Sentry, the resting rate and the socket delivery are replaced.
//  A (RA-201 / BE-727): a set built under the current grant and playing answers "match my body" with the real
//    reason, NO_LIVE_SOURCE when no sample is held, never CONSENT_WITHDRAWN.
//  B (RA-205): a press whose row write fails leaves no shift behind, so the press that follows is the only change.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const setEngine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const momentRepo = require('../app/repositories/momentRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { attachToSetBus } = require('../app/services/offers/wiring');
const momentPort = require('../app/services/offers/momentPort');
const runtime = require('../app/services/offers');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_offer_join'); });
afterAll(async () => { runtime.shutdownOfferRuntime(); await stop(); });

let w;
beforeEach(() => {
  live._resetMemory();
  process.env.HR_OFFERS_ENABLED = 'true';
  const engine = createOfferEngine({
    store: createMemoryStore(),
    bus: createMemoryBus(),
    momentRepo: momentPort,
    consent: { currentGrantId: runtime.currentGrantId },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async () => {},
    emitLineShift: (p) => setBus.emit(setBus.EVENTS.LINE_SHIFT, p),
  });
  w = { engine, wired: attachToSetBus(engine, setBus) };
});
afterEach(() => { w.wired.detach(); jest.restoreAllMocks(); delete process.env.HR_OFFERS_ENABLED; });

const grant = (userId) => ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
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

test('A: a played set under the current grant answers match-my-body with NO_LIVE_SOURCE, not CONSENT_WITHDRAWN', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const r = await w.engine.matchBodyNow({ userId, setId, surface: 'lock', idemKey: 'm1' });
  expect(r).toMatchObject({ ok: false, code: 'NO_LIVE_SOURCE' });
});

test('B: a press whose row write fails leaves no shift; the next press is the only change', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('row write failed'));
  const first = setEngine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'p1', msToTrackEnd: 60000 } });
  await expect(first).rejects.toThrow('row write failed');
  expect((await setEngine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'p2', msToTrackEnd: 60000 } })).ok).toBe(true);
  const s = await live.get(setEngine.keyOf.live(userId, setId));
  expect(s.pendingShifts).toHaveLength(1);
});
