// backend/tests/shadow.hrLearnTapOrphanWindow.test.js — RA-20, RED at 3ba9326 (proposed by resilience-auditor)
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
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const momentRepo = require('../app/repositories/momentRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
const realNow = Date.now.bind(Date);
let clock;
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_hr_tap_orphan'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });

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
const sampleNow = (userId) => { clock += 1000; setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date(clock).toISOString(), settled: true }); };

test('control: a playing set holds its samples', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  sampleNow(userId);
  expect(tap._held()).toBe(1);
});

test('RA-20: a set that ends while set_playing\'s read is in flight leaves no window and holds no sample', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const real = momentRepo.findOwned;
  jest.spyOn(momentRepo, 'findOwned').mockImplementation(async (...a) => {
    const m = await real(...a);
    setBus.emit(setBus.EVENTS.SET_ENDED, { userId: String(a[0]), setId: String(a[1]), reason: 'user_stopped' });
    return m;
  });
  await playingSet(userId);
  jest.restoreAllMocks();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  sampleNow(userId);
  expect(tap._held()).toBe(0);
});
