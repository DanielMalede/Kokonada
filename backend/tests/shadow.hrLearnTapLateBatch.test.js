'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-26 and RA-27 (#379 at 948d92e; architect rulings 2 and 3). RA-26: a Health Connect batch carries the record's
// own time, which another device's clock may have stamped, so its delay is not a clock offset: it is judged at
// offset 0, and a batch measured before the set never counts. RA-27: a window past its deadline is freed by the
// tap's own sweep (an unref'd 60 s timer), not only by its user's next event. Proposed by resilience-auditor; the
// second case is amended per the architect (move the clock, call _sweep).

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
const realNow = Date.now.bind(Date);
let clock;
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_hr_tap_late_batch'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; tap._reset(); });

const grant = async (userId) => { clock += 5; return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(clock), dataCategories: ['heart_rate'] }); };
const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId) {
  await nextPlanRepo.getOrCreate(userId);
  await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 20, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  return s.setId;
}
const sample = (userId, bpm, at) => setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'health_connect', bpm, sampleAt: new Date(at).toISOString(), settled: true });

test('RA-26: a batch measured before the set, with no fresher sample before the boundary, never folds', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const opened = clock;
  const setId = await playingSet(userId);
  clock = opened + 120000;
  for (let i = 0; i < 8; i += 1) sample(userId, 80 + i * 4, opened - 300000 + i * 15000);
  await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } });
  await tap._drain();
  expect((await live.get(engine.keyOf.live(userId, setId))).hrLearn).toEqual({ sum: 0, n: 0 });
});

test('RA-27: a window past its deadline is freed by the tap\'s own sweep, with no event of its user; the timer never holds the process', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  clock += 1000;
  sample(userId, 80, clock);
  expect(tap._held()).toBe(1);
  const timer = tap._sweepTimer();
  expect(timer).toBeTruthy();
  expect(timer.hasRef()).toBe(false);
  tap._sweep(); // before the deadline: the window stays
  expect(tap._held()).toBe(1);
  clock += (20 * 60 + P.LIVE_SET_GRACE_S) * 1000 + 1;
  tap._sweep();
  expect(tap._held()).toBe(0);
  expect(tap._sweepTimer()).toBeNull(); // no window left: the timer is cleared
});

test('RA-27: with the switch off, the sweep frees every window', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  clock += 1000;
  sample(userId, 80, clock);
  expect(tap._held()).toBe(1);
  delete process.env.HR_LEARNING_ENABLED;
  tap._sweep();
  expect(tap._held()).toBe(0);
  expect(tap._sweepTimer()).toBeNull();
});
