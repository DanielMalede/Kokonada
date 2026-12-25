'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
// No Redis in this suite (config/redis is mocked below): the job purge and the Redis caches have nothing to erase.
delete process.env.REDIS_URL;

// BE-674 (architect ruling 7 on #379): track 4's withdrawal against track 3's REAL modules, no stand-in for either.
// Real: withdrawConsent (both doors), setPort -> setEngine.eraseHrShifts, hrLearningPort -> learningRepo.deleteHr,
// momentPort -> momentRepo, the learning tap, the ledger, the consent records and Mongo. Only Redis (absent: the
// in-process live store and offer channel) and Sentry are replaced. A playing set that has learned holds every
// heart-rate trace at once: `hr` ledger rows from earlier sets, the set's hrBias, its hrLearn, a folded and a pending
// heart-rate shift, and the tap's window of samples. A withdrawal leaves none of them.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const LearningRow = require('../app/models/LearningRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { withdrawConsent, HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');
// RA-207: the real offer engine too, on the real setBus and wiring, bound to the withdrawal's offer channel.
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { attachToSetBus } = require('../app/services/offers/wiring');
const momentPort = require('../app/services/offers/momentPort');
const consentChannel = require('../app/services/offers/consentChannel');
const runtime = require('../app/services/offers');

jest.setTimeout(180000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_withdraw_across_tracks'); });
afterAll(async () => { consentChannel.bindEngine(null); runtime.shutdownOfferRuntime(); await stop(); });
const realNow = Date.now.bind(Date);
let clock;
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  const store = createMemoryStore({ now: () => clock });
  const offerEngine = createOfferEngine({
    store,
    bus: createMemoryBus(),
    momentRepo: momentPort,
    consent: { currentGrantId: runtime.currentGrantId },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => false }, // the offer state and its sample, without issuing offers
    deliverLocal: async () => {},
    emitLineShift: () => {},
    now: () => clock,
  });
  consentChannel.bindEngine(() => offerEngine);
  offers = { store, wired: attachToSetBus(offerEngine, setBus) };
});
afterEach(() => { offers.wired.detach(); jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });
let offers;

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
};

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  pendingHrBias = (await engine.pendingOf(userId, s.setId)).hrBias; // RA-207: the pending set holds it, the live state never
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  await offers.wired.idle();
  return s.setId;
}
let pendingHrBias;
function samples(userId, n) {
  const t0 = clock + 1000;
  for (let i = 0; i < n; i += 1) {
    const sec = (120 * i) / Math.max(1, n - 1);
    clock = t0 + sec * 1000;
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 90 - (2 * sec) / 60, sampleAt: new Date(clock).toISOString(), settled: true });
  }
}
async function trackFalling(userId, setId, toIndex) {
  samples(userId, 8);
  expect((await engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } })).ok).toBe(true);
  await tap._drain();
  await engine._drain();
}
async function learnedSet(userId) {
  const setId = await playingSet(userId);
  for (let i = 1; i <= P.HR_LEARN_MIN_TRACKS; i += 1) await trackFalling(userId, setId, i);
  expect((await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).ok).toBe(true);
}
async function hrOffer(userId, setId) {
  setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId, setId, d: -1, src: 'hr', kind: 'offer_accepted', offerId: `o${++req}` });
  await engine._drain();
}
const stateOf = (userId, setId) => live.get(engine.keyOf.live(userId, setId));
const hrRows = (userId) => LearningRow.countDocuments({ userId, kind: 'hr' });

// Two learned sets write the `hr` rows; the third, playing, set then carries every heart-rate trace.
async function setWithEveryTrace(userId) {
  for (let i = 0; i < 2; i += 1) await learnedSet(userId);
  // The same sets' plan rows take `bias` to -LEARN_BIAS_MAX on a down set, and |bias + hrBias| is capped there, so
  // hrBias would read 0; with only the `hr` rows left the next set carries the heart-rate part of its start.
  await LearningRow.deleteMany({ userId, kind: { $ne: 'hr' } });
  const setId = await playingSet(userId);
  await hrOffer(userId, setId);
  await trackFalling(userId, setId, 1); // folds the accepted shift and learns one track
  await hrOffer(userId, setId); // a pending heart-rate shift
  samples(userId, 3); // the tap's window for the next track
  await offers.wired.idle();
  const s = await stateOf(userId, setId);
  expect(await hrRows(userId)).toBeGreaterThan(0);
  // RA-207: on the pending set, finite and not zero (the live state has no hrBias: the old check passed on undefined)
  expect(Number.isFinite(pendingHrBias)).toBe(true);
  expect(pendingHrBias).not.toBe(0);
  const built = String((await require('../app/models/Moment').findById(setId).lean()).plan.consentGrantId);
  expect((await offers.store.get(userId, setId)).planGrantId).toBe(built);
  expect(await offers.store.getSample(userId, setId)).not.toBeNull();
  expect(s.hrLearn.n).toBeGreaterThan(0);
  expect(s.hrFolded).not.toBe(0);
  expect(s.pendingShifts.some((p) => p.src === 'hr')).toBe(true);
  expect(tap._held()).toBeGreaterThan(0);
  return setId;
}
function expectNoTrace(s) {
  expect(s.hrLearn).toEqual({ sum: 0, n: 0 });
  expect(s.hrBias).toBe(0);
  expect(s.hrFolded).toBe(0);
  expect(s.pendingShifts.filter((p) => p.src === 'hr')).toEqual([]);
  expect(s.status).toBe('playing');
}
const STEPS = ['set-hr-shifts', 'offer-state', 'moment-offers', 'hr-learning', 'hr-rows'];

test('the legacy door (no grantId): every heart-rate trace of the playing set and the ledger is gone', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await setWithEveryTrace(userId);

  const { record, erasureFailures } = await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE);

  expect(erasureFailures.filter((t) => STEPS.includes(t))).toEqual([]);
  expect(await hrRows(userId)).toBe(0);
  expectNoTrace(await stateOf(userId, setId));
  expect(tap._held()).toBe(0);
  expect(await offers.store.getSample(userId, setId)).toBeNull();
  const onFile = await ConsentRecord.findById(record._id).lean();
  expect(onFile.status).toBe('withdrawn');
  expect(onFile.erasure.failed ?? []).not.toEqual(expect.arrayContaining(['set-hr-shifts']));
});

test('the bound door on the current grant: the same', async () => {
  const { userId } = await makeUser();
  const g = await grant(userId);
  const setId = await setWithEveryTrace(userId);

  const r = await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE, { grantId: String(g._id) });

  expect(r.newerGrantKept).toBe(false);
  expect(r.erasureFailures.filter((t) => STEPS.includes(t))).toEqual([]);
  expect(await hrRows(userId)).toBe(0);
  expectNoTrace(await stateOf(userId, setId));
  expect(tap._held()).toBe(0);
  expect(await offers.store.getSample(userId, setId)).toBeNull();
});

test('ARCH-2: a set built under G1, then G2 granted, then G1 withdrawn: the set and G1\'s era lose every trace', async () => {
  const { userId } = await makeUser();
  const g1 = await grant(userId);
  const setId = await setWithEveryTrace(userId);
  await grant(userId); // G2 replaces G1; the set plays on, built under G1

  const r = await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE, { grantId: String(g1._id).toUpperCase() });

  expect(r.newerGrantKept).toBe(true);
  expect(r.erasureFailures.filter((t) => STEPS.includes(t))).toEqual([]);
  expect(await hrRows(userId)).toBe(0); // every row was written under G1, before G2's grantedAt
  expectNoTrace(await stateOf(userId, setId));
  expect(tap._held()).toBe(0);
  expect(await offers.store.getSample(userId, setId)).toBeNull();
});

test('ARCH-2: a set built under G2 keeps its own learning, folded shift and pending shift when G1 is withdrawn', async () => {
  const { userId } = await makeUser();
  const g1 = await grant(userId);
  await grant(userId); // G2
  const setId = await setWithEveryTrace(userId);
  const rowsBefore = await hrRows(userId);
  const before = await stateOf(userId, setId);

  const r = await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE, { grantId: String(g1._id) });

  expect(r.newerGrantKept).toBe(true);
  expect(r.erasureFailures.filter((t) => STEPS.includes(t))).toEqual([]);
  expect(await hrRows(userId)).toBe(rowsBefore); // written under G2, after its grantedAt
  const after = await stateOf(userId, setId);
  expect(after.hrLearn).toEqual(before.hrLearn);
  expect(after.hrFolded).toBe(before.hrFolded);
  expect(after.pendingShifts).toEqual(before.pendingShifts);
  expect(tap._held()).toBeGreaterThan(0);
  expect(await offers.store.getSample(userId, setId)).not.toBeNull();
});
