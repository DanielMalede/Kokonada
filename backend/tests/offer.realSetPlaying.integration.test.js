'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// BE-727 (security review of the joined tree, S2-1): set_playing reached the offer engine as publicPlan(plan), the
// phone's shape, which has no consentGrantId and no context. Every real set was then stored with planGrantId null and
// contextKey null: no offer was ever issued, "match my body" always answered CONSENT_WITHDRAWN, and a replaced grant's
// scrub found nothing to clear. The hand-made plans of the offer tests carried consentGrantId and hid it.
// Here nothing is hand-made: the REAL set engine emits on the REAL setBus, the REAL wiring hands it to the REAL offer
// engine, on real Mongo and the real consent records. Only Redis (absent: the in-process stores), Sentry, the resting
// rate (a constant 60) and the socket delivery (captured) are replaced.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const setEngine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const Moment = require('../app/models/Moment');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { attachToSetBus } = require('../app/services/offers/wiring');
const momentPort = require('../app/services/offers/momentPort');
const consentChannel = require('../app/services/offers/consentChannel');
const runtime = require('../app/services/offers');
const { withdrawConsent, HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_offer_real_set_playing'); });
afterAll(async () => { consentChannel.bindEngine(null); runtime.shutdownOfferRuntime(); await stop(); });

let clock;
let w;
let failEmits = 0;
beforeEach(() => {
  live._resetMemory();
  process.env.HR_OFFERS_ENABLED = 'true';
  clock = Date.now();
  const store = createMemoryStore({ now: () => clock });
  const got = [];
  const engine = createOfferEngine({
    store,
    bus: createMemoryBus(),
    momentRepo: momentPort,
    consent: { currentGrantId: runtime.currentGrantId },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => { got.push({ userId, event, payload }); },
    emitLineShift: (p) => { if (failEmits > 0) { failEmits -= 1; throw new Error('emit lost'); } setBus.emit(setBus.EVENTS.LINE_SHIFT, p); },
    now: () => clock,
  });
  consentChannel.bindEngine(() => engine);
  w = { store, got, engine, wired: attachToSetBus(engine, setBus) };
});
afterEach(() => { w.wired.detach(); delete process.env.HR_OFFERS_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
};
let req = 0;
async function playingSet(userId, { contextKey = 'walking' } = {}) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await setEngine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  expect((await setEngine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  expect((await setEngine.playback({ userId, payload: { v: 3, setId: s.setId, state: 'playing', at: new Date(clock).toISOString() } })).ok).toBe(true);
  await w.wired.idle();
  return s.setId;
}
function sample(userId, bpm) {
  clock += 1000;
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 'x', source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true });
}

test('after the real set_playing the offer state holds the set\'s own grant and context, and none reaches the phone\'s plan', async () => {
  const { userId } = await makeUser();
  const g = await grant(userId);
  const setId = await playingSet(userId, { contextKey: 'walking' });
  const st = await w.store.get(userId, setId);
  expect(st.planGrantId).toBe(String(g._id));
  expect(st.contextKey).toBe('walking');
  const m = await Moment.findById(setId).lean();
  expect(String(m.plan.consentGrantId)).toBe(String(g._id));
  // the phone's shape is unchanged: neither field is added to it
  const shown = require('../app/services/set/planSnapshot').publicPlan(m.plan);
  expect(shown).not.toHaveProperty('consentGrantId');
  expect(shown).not.toHaveProperty('contextKey');
});

test('an offer is issued, answered and shifts the real set\'s line, end to end', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) sample(userId, 70);
  for (let i = 0; i < 3; i += 1) sample(userId, 70 + HR_TRIGGER.k + 10);
  await w.wired.idle();
  const cand = w.got.filter((g) => g.event === 'offer_candidate');
  expect(cand).toHaveLength(1);
  const r = await w.engine.answer({ userId, setId, offerId: cand[0].payload.offerId, accept: true, surface: 'card', idemKey: 'k1' });
  expect(r.ok).not.toBe(false);
  await w.wired.idle();
  await setEngine._drain();
  const s = await live.get(setEngine.keyOf.live(userId, setId));
  expect(s.pendingShifts.filter((p) => p.src === 'hr')).toHaveLength(1);
});

test('withdrawing a replaced grant clears the sample of the set built under it', async () => {
  const { userId } = await makeUser();
  const g1 = await grant(userId);
  const setId = await playingSet(userId);
  sample(userId, 72);
  await w.wired.idle();
  expect(await w.store.getSample(userId, setId)).not.toBeNull();
  await grant(userId); // G2 replaces G1; the set plays on, built under G1
  const out = await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE, { grantId: String(g1._id) });
  expect(out.newerGrantKept).toBe(true);
  expect(out.erasureFailures).not.toContain('offer-state');
  expect(await w.store.getSample(userId, setId)).toBeNull();
});

// RA-203: an accept in the last seconds of a track tells the phone and the row "the track after next"; the shift the
// set applies must land there too, not on the next track.
test('an accept in the last seconds of a track lands on the track after next, in the set as on the row', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) sample(userId, 70);
  for (let i = 0; i < 3; i += 1) sample(userId, 70 + HR_TRIGGER.k + 10);
  await w.wired.idle();
  const cand = w.got.filter((g) => g.event === 'offer_candidate');
  expect(cand).toHaveLength(1);
  const r = await w.engine.answer({ userId, setId, offerId: cand[0].payload.offerId, accept: true, surface: 'card', idemKey: 'k2', msToTrackEnd: 2000 });
  expect(r.appliesFrom).toBe('after_next');
  await w.wired.idle();
  await setEngine._drain();
  const s = await live.get(setEngine.keyOf.live(userId, setId));
  expect(s.pendingShifts.filter((p) => p.src === 'hr').map((p) => p.fromIndex)).toEqual([s.trackIndex + 2]);
});

// RA-204: the answer is stored first and the change sent after. When the send is lost (a crash, a failure in
// between), a retry used to answer "duplicate" and the music never changed. The answer keeps an `applied` mark; a
// duplicate that lacks it sends the change again, and the set applies one offer's change once (keyed by offerId).
test('an accept whose change was lost is sent again by the retry, and the set applies it once', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) sample(userId, 70);
  for (let i = 0; i < 3; i += 1) sample(userId, 70 + HR_TRIGGER.k + 10);
  await w.wired.idle();
  const offerId = w.got.filter((g) => g.event === 'offer_candidate')[0].payload.offerId;
  const hrShifts = async () => (await live.get(setEngine.keyOf.live(userId, setId))).pendingShifts.filter((p) => p.src === 'hr');

  failEmits = 1;
  expect(await w.engine.answer({ userId, setId, offerId, accept: true, surface: 'card', idemKey: 'a1' })).toMatchObject({ ok: true, duplicate: false });
  await w.wired.idle(); await setEngine._drain();
  expect(await hrShifts()).toHaveLength(0); // the change was lost

  expect(await w.engine.answer({ userId, setId, offerId, accept: true, surface: 'lock', idemKey: 'a2' })).toMatchObject({ ok: true, duplicate: true });
  await w.wired.idle(); await setEngine._drain();
  expect(await hrShifts()).toHaveLength(1); // the retry sent it

  expect(await w.engine.answer({ userId, setId, offerId, accept: true, surface: 'lock', idemKey: 'a3' })).toMatchObject({ ok: true, duplicate: true });
  await w.wired.idle(); await setEngine._drain();
  expect(await hrShifts()).toHaveLength(1); // applied: nothing sent again
});

test('the set applies one offer\'s change once, whatever arrives twice', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 0; i < 2; i += 1) setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId, setId, d: -1, src: 'hr', kind: 'offer_accepted', offerId: 'o-same', appliesFrom: 'next' });
  await setEngine._drain();
  const s = await live.get(setEngine.keyOf.live(userId, setId));
  expect(s.pendingShifts.filter((p) => p.src === 'hr')).toHaveLength(1);
});

// RA-213 (BE-533's family): a "previous" press moved the offer engine's track index back while the set engine kept
// its own (it never moved back: RA-7). Now the set follows a "previous" press back, a late "natural" frame still never
// moves it back, and set_boundary carries the set's own index, so both engines read the same track; the offer that was
// out for the track that was left is withdrawn (RA-17).
test('a previous press moves both engines to the same track; a late natural frame moves neither back', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (const toIndex of [1, 2]) expect((await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } })).ok).toBe(true);
  await w.wired.idle();
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) sample(userId, 70);
  for (let i = 0; i < 3; i += 1) sample(userId, 70 + HR_TRIGGER.k + 10);
  await w.wired.idle();
  const offerId = w.got.filter((g) => g.event === 'offer_candidate')[0].payload.offerId;
  const indexes = async () => [(await live.get(setEngine.keyOf.live(userId, setId))).trackIndex, (await w.store.get(userId, setId)).trackIndex];

  expect((await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'previous' } })).ok).toBe(true);
  await w.wired.idle();
  expect(await indexes()).toEqual([1, 1]);
  expect(w.got.filter((g) => g.event === 'offer_withdrawn').map((g) => g.payload.offerId)).toEqual([offerId]);

  expect((await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 3, cause: 'natural' } })).ok).toBe(true);
  expect((await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 2, cause: 'natural' } })).ok).toBe(true); // late
  await w.wired.idle();
  expect(await indexes()).toEqual([3, 3]);
});
