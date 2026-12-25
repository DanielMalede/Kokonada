'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// RA-304, RA-305, RA-309 on the production assembly (services/offers/index.js) and the real set engine, real Mongo and
// the real consent records. Only Redis (absent: the in-process stores), Sentry and the user's sockets (captured) are
// replaced. An accepted change is owed until its row is written and the set holds the shift: a failure or a dead process
// in between must not leave a phone and a trail that say the music changed when it did not.

const mockGot = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({ local: { in: () => ({ fetchSockets: async () => [{ data: { wire: 3 }, emit: (event, payload) => mockGot.push({ event, payload }) }] }) } }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const setEngine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const setParams = require('../app/services/set/params');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const MomentRow = require('../app/models/MomentRow');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const momentPort = require('../app/services/offers/momentPort');
const runtime = require('../app/services/offers');
const { withdrawConsent, HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_offer_change_owed'); });
afterAll(async () => { await stop(); });
beforeEach(() => { live._resetMemory(); mockGot.length = 0; process.env.HR_OFFERS_ENABLED = 'true'; runtime.getOfferEngine(); });
afterEach(() => { jest.restoreAllMocks(); runtime.shutdownOfferRuntime(); delete process.env.HR_OFFERS_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const idle = async () => { await runtime.offerRuntimeIdle(); await setEngine._drain(); };
const grant = async (userId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
};
let req = 0;
async function playingSet(userId) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const s = await setEngine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: draft.planVersion }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  expect((await setEngine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  expect((await setEngine.playback({ userId, payload: { v: 3, setId: s.setId, state: 'playing' } })).ok).toBe(true);
  await idle();
  return s.setId;
}
let stamp = 0;
function feed(userId, bpm, n) {
  for (let i = 0; i < n; i += 1) {
    stamp = Math.max(stamp + 1, Date.now());
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 'x', source: 'ble_strap', bpm, sampleAt: new Date(stamp).toISOString(), settled: true });
  }
}
async function livelierOffer(userId, setId) {
  feed(userId, 70, HR_TRIGGER.minSamples);
  feed(userId, 70 + HR_TRIGGER.k + 20, 3);
  await idle();
  const offerId = await runtime.getOfferEngine().pendingOfferOf({ userId, setId });
  expect(offerId).toEqual(expect.any(String));
  return offerId;
}
const accept = (userId, setId, offerId, surface = 'card') => {
  req += 1;
  return runtime.getOfferEngine().answer({ userId, setId, offerId, accept: true, surface, idemKey: `k${req}` });
};
const hrShifts = async (userId, setId) => (await live.get(setEngine.keyOf.live(userId, setId))).pendingShifts.filter((p) => p.src === 'hr');
const changeRows = async (userId) => (await MomentRow.find({ userId, src: 'hr', kind: 'offer_accepted' })).length;
const events = (name) => mockGot.filter((g) => g.event === name).map((g) => g.payload);

// The set's live state cannot be written, once: Redis failing under the shift, or the process dying before it.
function loseNextShift(userId, setId) {
  const real = live.update;
  let armed = true;
  jest.spyOn(live, 'update').mockImplementation(async (key, ...rest) => {
    if (armed && key === setEngine.keyOf.live(userId, setId)) { armed = false; throw new Error('redis failed'); }
    return real(key, ...rest);
  });
}

async function acceptedButLost() {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const offerId = await livelierOffer(userId, setId);
  loseNextShift(userId, setId);
  expect(await accept(userId, setId, offerId)).toMatchObject({ ok: true, accept: true, duplicate: false });
  await idle();
  expect(await hrShifts(userId, setId)).toHaveLength(0);
  return { userId, setId, offerId };
}

describe('RA-305: an accepted change the set engine did not store', () => {
  test('a second accept sends it again: one shift, one row', async () => {
    const { userId, setId, offerId } = await acceptedButLost();
    expect(await accept(userId, setId, offerId, 'lock')).toMatchObject({ ok: true, duplicate: true });
    await idle();
    expect(await hrShifts(userId, setId)).toHaveLength(1);
    await accept(userId, setId, offerId, 'lock');
    await idle();
    expect(await hrShifts(userId, setId)).toHaveLength(1);
    expect(await changeRows(userId)).toBe(1);
  });

  test('with no second accept, the next sample sends it', async () => {
    const { userId, setId } = await acceptedButLost();
    feed(userId, 90, 1);
    await idle();
    expect((await hrShifts(userId, setId)).map((p) => p.fromIndex)).toEqual([1]);
    expect(await changeRows(userId)).toBe(1);
  });

  test('with no more samples, the next boundary sends it, for the track after', async () => {
    const { userId, setId } = await acceptedButLost();
    expect((await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } })).ok).toBe(true);
    await idle();
    expect((await hrShifts(userId, setId)).map((p) => p.fromIndex)).toEqual([2]);
  });

  test('a withdrawal drops what was owed: no shift and no row, even under a new grant', async () => {
    const { userId, setId, offerId } = await acceptedButLost();
    await tick();
    await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE);
    await grant(userId);
    expect(await accept(userId, setId, offerId)).toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    feed(userId, 90, 1);
    await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } });
    await idle();
    expect(await hrShifts(userId, setId)).toHaveLength(0);
    expect(await changeRows(userId)).toBe(0);
  });

  // RA-320 (BE-838): an owed change is retried only while the set plays. A set that ends first never changes its music
  // for it, so the row that says it did goes with the end.
  test('the set ends straight after the lost shift: the row goes, and nothing is sent later', async () => {
    const { userId, setId } = await acceptedButLost();
    expect(await changeRows(userId)).toBe(1); // the row was written before the shift was lost (not vacuous)
    expect((await setEngine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).ok).toBe(true);
    await idle();
    expect(await changeRows(userId)).toBe(0);
    feed(userId, 90, 1);
    await idle();
    expect(await changeRows(userId)).toBe(0);
  });

  test('"match my body": the same tap sent again applies the lost change once', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    feed(userId, 120, 3);
    await idle();
    loseNextShift(userId, setId);
    const tap = () => runtime.getOfferEngine().matchBodyNow({ userId, setId, surface: 'lock', idemKey: 'tap-1' });
    expect(await tap()).toMatchObject({ ok: true, applied: true, dir: 'livelier', duplicate: false });
    await idle();
    expect(await hrShifts(userId, setId)).toHaveLength(0);
    for (let i = 0; i < 2; i += 1) {
      const again = await tap();
      expect(again).toMatchObject({ ok: true, applied: true, dir: 'livelier', duplicate: true });
      expect(again).not.toHaveProperty('owed'); // what the server owes itself is not the phone's
    }
    await idle();
    expect(await hrShifts(userId, setId)).toHaveLength(1);
    expect(await changeRows(userId)).toBe(1);
  });
});

describe('RA-305: a change refused at the line\'s limit is not told as applied', () => {
  async function atTheLimit() {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    const presses = Math.round(setParams.STEER_MAX_CUM / setParams.STEER_STEP);
    for (let i = 0; i < presses; i += 1) {
      expect((await setEngine.steer({ userId, payload: { v: 3, setId, dir: 'livelier', reqId: `p${i}`, msToTrackEnd: 60000 } })).ok).toBe(true);
    }
    await setEngine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } }); // a press holds the next offer until here
    await idle();
    return { userId, setId };
  }

  test('an offer: the ack, its repeat and offer_answered carry applied:false; no shift, no row', async () => {
    const { userId, setId } = await atTheLimit();
    const offerId = await livelierOffer(userId, setId);
    expect(await accept(userId, setId, offerId)).toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: false, applied: false });
    expect(events('offer_answered')).toEqual([{ v: 3, setId, offerId, accept: true, appliesFrom: 'next', applied: false }]);
    expect(await accept(userId, setId, offerId, 'lock')).toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: true, applied: false });
    expect(await hrShifts(userId, setId)).toHaveLength(0);
    expect(await changeRows(userId)).toBe(0);
  });

  test('"match my body": applied:false, no body_matched, no row', async () => {
    const { userId, setId } = await atTheLimit();
    feed(userId, 120, 3);
    await idle();
    const tap = () => runtime.getOfferEngine().matchBodyNow({ userId, setId, surface: 'card', idemKey: 'tap-2' });
    expect(await tap()).toMatchObject({ ok: true, applied: false, appliesFrom: null, duplicate: false });
    expect(await tap()).toMatchObject({ ok: true, applied: false, appliesFrom: null, duplicate: true });
    expect(events('body_matched')).toEqual([]);
    expect(await changeRows(userId)).toBe(0);
  });

  test('a change that did apply says so by no applied field; whether the songs changed is one more field (BE-869), which an older phone ignores', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    const offerId = await livelierOffer(userId, setId);
    expect(await accept(userId, setId, offerId)).toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: false, changed: false }); // no songs were built here
    expect(events('offer_answered')).toEqual([{ v: 3, setId, offerId, accept: true, appliesFrom: 'next', changed: false }]);
  });
});

describe('RA-309: the source of the heart rate survives a process that dies while noting it', () => {
  async function shared() {
    const { userId } = await makeUser();
    const g = await grant(userId);
    const setId = await playingSet(userId);
    const store = createMemoryStore();
    const bus = createMemoryBus();
    const instance = (momentRepo) => createOfferEngine({
      store, bus, momentRepo, consent: { currentGrantId: runtime.currentGrantId }, restingBpm: async () => 60,
      flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {},
    });
    const sampleTo = (engine) => {
      stamp = Math.max(stamp + 1, Date.now());
      return engine.onHrSample({ userId, source: 'ble_strap', bpm: 70, sampleAt: new Date(stamp).toISOString(), settled: true });
    };
    const start = (engine) => engine.onSetPlaying({ userId, setId, plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: String(g._id) });
    const rows = async () => (await MomentRow.find({ userId, kind: 'hr_live' })).map((r) => r.source);
    return { userId, setId, store, instance, sampleTo, start, rows };
  }

  test('it dies before the row is written: the next process writes it', async () => {
    const w = await shared();
    let reached;
    const writing = new Promise((r) => { reached = r; });
    const dying = w.instance({
      appendRow: () => { reached(); return new Promise(() => {}); },
      eraseHrRows: momentPort.eraseHrRows, mirrorOffers: momentPort.mirrorOffers,
    });
    await w.start(dying);
    w.sampleTo(dying); // never settles: the process is gone
    await writing;
    expect(await w.rows()).toEqual([]);
    await w.sampleTo(w.instance(momentPort));
    expect(await w.rows()).toEqual(['ble_strap']);
  });

  test('it dies after the row and before the note: the next process leaves one row', async () => {
    const w = await shared();
    const first = w.instance(momentPort);
    await w.start(first);
    await w.sampleTo(first);
    await w.store.update(w.userId, w.setId, (st) => ({ state: { ...st, hrSources: [], strap: null }, result: null }), { ttlSec: 600 });
    await w.sampleTo(w.instance(momentPort));
    expect(await w.rows()).toEqual(['ble_strap']);
    expect((await w.store.get(w.userId, w.setId)).hrSources).toEqual(['ble_strap']);
  });
});
