'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-730 (security review S3-3): an account erasure must drop the learning tap's in-process window of heart-rate
// samples FIRST, before the set ends, so no sample held for the account is folded or kept while the cascade runs.
// Real Mongo, the real set engine, setBus and tap; only Redis (absent) and Sentry are replaced.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_erase_user_tap'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); tap._reset(); process.env.HR_LEARNING_ENABLED = 'true'; });
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });

test('eraseUser forgets the tap\'s window before the set ends, and none is left', async () => {
  const { userId } = await makeUser();
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date(Date.now() + 1000).toISOString(), settled: true });
  expect(tap._held()).toBeGreaterThan(0);

  const order = [];
  const forget = tap.forgetUser;
  jest.spyOn(tap, 'forgetUser').mockImplementation((u) => { order.push('forget'); return forget(u); });
  const onEnded = () => order.push('ended');
  setBus.on(setBus.EVENTS.SET_ENDED, onEnded);
  try {
    await engine.eraseUser({ userId });
  } finally {
    setBus.off(setBus.EVENTS.SET_ENDED, onEnded);
  }
  expect(order[0]).toBe('forget');
  expect(order).toContain('ended');
  expect(tap._held()).toBe(0);
});
