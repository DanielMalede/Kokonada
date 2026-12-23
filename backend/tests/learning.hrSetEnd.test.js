'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-583 T4 · the set engine's heart-rate learning, end to end on the real engine, ledger, Mongo and consent records
// (only Redis, absent, and Sentry are replaced):
//  - set_end writes the set's `hr` rows from its hrLearn, only with the switch on and only while the user's current
//    grant is the one the set was built with; a grant on an older consent version never learns (T0);
//  - set_start under a current grant (switch on) puts the folded hrBias in the pending set; set_playing does not copy
//    it into the live state (RA-38: nothing reads it there); the line in the plan snapshot does not move with it (it
//    moves selection only, BE-584);
//  - eraseHrShifts (a withdrawal) zeroes hrLearn and hrBias in the playing and the pending set.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const ledger = require('../app/services/learning/ledger');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const LearningRow = require('../app/models/LearningRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_learning_hr_set_end'); });
afterAll(async () => stop());
// RA-11: a sample counts only when dated after its window's cutoff, so samples are dated on a virtual clock the
// helpers move forward as a track plays (Date.now; `new Date()` with no argument still reads the real clock).
const realNow = Date.now.bind(Date);
let clock;
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId, consentVersion = CURRENT_CONSENT_VERSION) => {
  await tick();
  // the grant's time is the server's clock, which here is the virtual one (SEC-379-T3-11 compares the two)
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion, status: 'granted', grantedAt: new Date(Date.now()), dataCategories: ['heart_rate'] });
};
const withdraw = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date() }); };

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function startSet(userId, { dir = 'down' } = {}) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir, styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  return s;
}
async function playingSet(userId, opts) {
  const s = await startSet(userId, opts);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  return s.setId;
}
async function trackFalling(userId, setId, toIndex) {
  const t0 = clock + 1000; // the track's first sample, a second after it began
  for (let i = 0; i < 8; i += 1) {
    const sec = (120 * i) / 7;
    clock = t0 + sec * 1000;
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 90 - (2 * sec) / 60, sampleAt: new Date(clock).toISOString(), settled: true });
  }
  await engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } });
  await tap._drain();
}
async function learnedSet(userId, { before = null } = {}) {
  const setId = await playingSet(userId);
  for (let i = 1; i <= P.HR_LEARN_MIN_TRACKS; i += 1) await trackFalling(userId, setId, i);
  if (before) await before();
  expect((await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).ok).toBe(true);
  return setId;
}
const hrRows = (userId) => LearningRow.countDocuments({ userId, kind: 'hr' });

test('a down set the body followed over HR_LEARN_MIN_TRACKS tracks writes its hr rows at set_end', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await learnedSet(userId);
  const rows = await LearningRow.find({ userId, momentId: setId, kind: 'hr' }).lean();
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => r.value === -1 && r.weight === P.LEARN_WEIGHTS.hr)).toBe(true);
  expect(rows.every((r) => r.expiresAt.getTime() - r.createdAt.getTime() === P.HR_ROW_RETENTION_DAYS * 86400000)).toBe(true);
});

test('fewer than HR_LEARN_MIN_TRACKS tracks write no hr row', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 1; i < P.HR_LEARN_MIN_TRACKS; i += 1) await trackFalling(userId, setId, i);
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  expect(await hrRows(userId)).toBe(0);
});

test('a withdrawal, a newer grant, or the switch turned off before set_end: no hr row', async () => {
  for (const before of [
    (userId) => withdraw(userId),
    async (userId) => { await withdraw(userId); await grant(userId); },
    async () => { delete process.env.HR_LEARNING_ENABLED; },
  ]) {
    process.env.HR_LEARNING_ENABLED = 'true';
    const { userId } = await makeUser();
    await grant(userId);
    await learnedSet(userId, { before: () => before(userId) });
    expect(await hrRows(userId)).toBe(0);
  }
});

test('T0: a grant on an older consent version never learns from heart rate', async () => {
  const { userId } = await makeUser();
  await grant(userId, CURRENT_CONSENT_VERSION - 1);
  await learnedSet(userId);
  expect(await hrRows(userId)).toBe(0);
  const s = await startSet(userId);
  expect((await engine.pendingOf(userId, s.setId)).hrBias).toBe(0);
});

test('set_start under the current grant puts the folded hrBias in the pending set, and set_playing does not copy it into the live state; the plan line does not move with it', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  for (let i = 0; i < 2; i += 1) await learnedSet(userId);
  const s = await startSet(userId);
  const pending = await engine.pendingOf(userId, s.setId);
  const conds = require('../app/services/learning/facets').condsOf({ taps: [{ x: 0.1, y: 0.1 }], contextKey: null, styles: [], createdAt: new Date() });
  const expected = await ledger.energyBias({ userId, conds, hr: true });
  expect(pending.hrBias).toBe(expected.hrBias);
  // without hr rows, the line is built from `bias` alone: the same start as the ledger's bias says
  const noHr = await ledger.energyBias({ userId, conds });
  expect(noHr.bias).toBe(expected.bias);
  expect(s.plan.line.start).toBe(require('../app/services/set/line').planLine(require('../app/services/set/line').startEnergy([{ x: 0.1, y: 0.1 }], null) + expected.bias, 'down').start);
  // this fixture's learned hrBias comes out 0 (CI at b4c986f; BE-588's cap leaves a learned down set no room), so the
  // pending set is given one: the live state's lack of it is then not vacuous
  await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, hrBias: -0.05 }), P.PENDING_SET_TTL_S);
  await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  expect(await live.get(engine.keyOf.live(userId, s.setId))).not.toHaveProperty('hrBias');
});

test('with the switch off, or without a grant, set_start holds no hrBias', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  for (let i = 0; i < 2; i += 1) await learnedSet(userId);
  delete process.env.HR_LEARNING_ENABLED;
  const off = await startSet(userId);
  expect((await engine.pendingOf(userId, off.setId)).hrBias).toBe(0);
  process.env.HR_LEARNING_ENABLED = 'true';
  await withdraw(userId);
  const none = await startSet(userId);
  expect((await engine.pendingOf(userId, none.setId)).hrBias).toBe(0);
});

test('eraseHrShifts zeroes hrLearn and hrBias in the playing set, and hrBias in a pending one', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await trackFalling(userId, setId, 1);
  await live.update(engine.keyOf.live(userId, setId), (cur) => ({ ...cur, hrBias: -0.04 }), 3600);
  expect((await live.get(engine.keyOf.live(userId, setId))).hrLearn).toEqual({ sum: 1, n: 1 });
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  const s = await live.get(engine.keyOf.live(userId, setId));
  expect(s.hrLearn).toEqual({ sum: 0, n: 0 });
  expect(s.hrBias).toBe(0);
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  expect(await hrRows(userId)).toBe(0);

  const u2 = (await makeUser()).userId;
  await grant(u2);
  const p = await startSet(u2);
  await live.update(engine.keyOf.pending(u2, p.setId), (cur) => ({ ...cur, hrBias: 0.05 }), 900);
  expect(await engine.eraseHrShifts({ userId: u2 })).toEqual({ erased: 1 });
  expect((await engine.pendingOf(u2, p.setId)).hrBias).toBe(0);
});
