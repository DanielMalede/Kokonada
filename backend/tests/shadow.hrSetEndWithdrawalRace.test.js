// backend/tests/shadow.hrSetEndWithdrawalRace.test.js — RA-19, RED at 3ba9326 (proposed by resilience-auditor)
'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const learningRepo = require('../app/repositories/learningRepo');
const LearningRow = require('../app/models/LearningRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_hr_set_end_race'); });
afterAll(async () => stop());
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
const grant = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] }); };
const withdraw = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date() }); };

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId) {
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  return s.setId;
}
async function trackFalling(userId, setId, toIndex) {
  const t0 = clock + 1000;
  for (let i = 0; i < 8; i += 1) {
    const sec = (120 * i) / 7;
    clock = t0 + sec * 1000;
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 90 - (2 * sec) / 60, sampleAt: new Date(clock).toISOString(), settled: true });
  }
  await engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } });
  await tap._drain();
}
async function learnedThenEnd(userId, { raceWithdrawal }) {
  const setId = await playingSet(userId);
  for (let i = 1; i <= P.HR_LEARN_MIN_TRACKS; i += 1) await trackFalling(userId, setId, i);
  if (raceWithdrawal) {
    const realDeleteSetEnd = learningRepo.deleteSetEnd;
    // the withdrawal lands after hrValueAtEnd read the grant and before the hr rows are inserted: it flips the grant
    // and runs its own hr-learning erasure, exactly as track 4's steps do
    jest.spyOn(learningRepo, 'deleteSetEnd').mockImplementation(async (...a) => {
      const r = await realDeleteSetEnd(...a);
      await withdraw(userId);
      await learningRepo.deleteHr(String(userId));
      return r;
    });
  }
  expect((await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).ok).toBe(true);
  return setId;
}
const hrRows = (userId) => LearningRow.countDocuments({ userId, kind: 'hr' });

test('control: with no withdrawal the set end writes hr rows', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await learnedThenEnd(userId, { raceWithdrawal: false });
  expect(await hrRows(userId)).toBeGreaterThan(0);
});

test('RA-19: a withdrawal between the grant read and the hr insert leaves no hr row', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await learnedThenEnd(userId, { raceWithdrawal: true });
  expect(await hrRows(userId)).toBe(0);
});

test('RA-30: when taking the hr rows back fails, the end is not acked and its retry leaves no hr row', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 1; i <= P.HR_LEARN_MIN_TRACKS; i += 1) await trackFalling(userId, setId, i);
  const realDeleteSetEnd = learningRepo.deleteSetEnd;
  jest.spyOn(learningRepo, 'deleteSetEnd').mockImplementationOnce(async (...a) => {
    const r = await realDeleteSetEnd(...a);
    await withdraw(userId);
    await learningRepo.deleteHr(String(userId));
    return r;
  });
  jest.spyOn(learningRepo, 'deleteHrOfMoment').mockRejectedValueOnce(new Error('store down'));
  const payload = { v: 3, setId, reason: 'user_stopped' };
  await expect(engine.end({ userId, payload })).rejects.toThrow('store down');
  expect(await hrRows(userId)).toBeGreaterThan(0);
  expect((await engine.end({ userId, payload })).ok).toBe(true);
  expect(await hrRows(userId)).toBe(0);
});
