'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// SEC-BP-3 (security review of the joined server at f8a9912): the version-2 grant names heart rate and resting heart
// rate only, yet both /health/batch doors stored more: the legacy lane maps hrv (adapter.js HEALTH_METRIC_MAP) and
// the v2 contract accepts hrv and the sleep types. An old phone, or a crafted batch, stored HRV under a version-2
// grant. Both doors now drop every upsert whose type the grant does not name; a delete still runs (it only removes).
// Real Mongo, the real router, auth, consent gate, contract and stores.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
// The HealthKit v2 lane ends a projection by queueing a state recompute (healthSampleReconciliation.enqueueStateRecompute), and with
// no Redis the real queue answers { queued: false }, which the store reports as 503 health_projection_pending: the first
// version of the v2 control got that 503 before it proved anything (r24). The queue is the one outside dependency here, so it
// is the one thing replaced, by a queue that accepts, as shadow.reconcileRefusal does; the stores, the consent fence and the grant
// filter are real.
jest.mock('../app/queues/queue', () => ({ enqueue: jest.fn().mockResolvedValue({ queued: true }) }));

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const VitalSample = require('../app/models/VitalSample');
const BiometricLog = require('../app/models/BiometricLog');
const MedicalProfile = require('../app/models/MedicalProfile');
const HealthSample = require('../app/models/HealthSample');
const { withinGrant } = require('../app/services/wearable/healthBatchContract');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consentState');

jest.setTimeout(120000);
let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_sec_batch_categories');
  app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/integrations', require('../app/routes/integrations'));
});
afterAll(async () => { await stop(); });
beforeEach(async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  await Promise.all([VitalSample, BiometricLog, MedicalProfile, HealthSample, ConsentRecord].map((M) => M.deleteMany({})));
});
afterEach(() => jest.restoreAllMocks());

async function grantedHealthConnectUser(provider = 'health_connect') {
  const u = await makeUser();
  await User.updateOne({ _id: u.userId }, { $set: { wearableProvider: provider } });
  await ConsentRecord.create({ userId: u.userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate', 'resting_heart_rate'] });
  return u;
}
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const HOUR = 3600_000;

describe('withinGrant: the one filter both doors apply', () => {
  test('keeps heart rate, resting heart rate and every delete; drops hrv, sleep and anything else', () => {
    const kept = withinGrant([
      { type: 'heart_rate' }, { type: 'resting_heart_rate' }, { type: 'hrv' }, { type: 'sleep_deep' },
      { type: 'sleep_light' }, { type: 'sleep_rem' }, { type: 'spo2' }, { operation: 'delete', sampleId: 'x' },
      { operation: 'upsert', type: 'hrv' }, null,
    ]);
    expect(kept).toEqual([{ type: 'heart_rate' }, { type: 'resting_heart_rate' }, { operation: 'delete', sampleId: 'x' }]);
  });

  test('a value that is not a list passes through for the store to refuse as before', () => {
    expect(withinGrant(undefined)).toBeUndefined();
    expect(withinGrant('x')).toBe('x');
  });
});

test('the legacy batch: hrv leaves no row in any store; the heart-rate types still land (not vacuous)', async () => {
  const { userId, auth } = await grantedHealthConnectUser();
  const res = await request(app).post('/api/integrations/health/batch').set('Authorization', auth).send({
    platform: 'health_connect',
    samples: [
      { type: 'heart_rate', value: 64, startDate: iso(2 * HOUR) },
      { type: 'resting_heart_rate', value: 55, startDate: iso(3 * HOUR) },
      { type: 'hrv', value: 42, startDate: iso(3 * HOUR) },
      { type: 'sleep_deep', value: 80, startDate: iso(8 * HOUR) },
    ],
  });
  expect(res.status).toBe(200);
  expect(await VitalSample.countDocuments({ userId, metric: 'hrv' })).toBe(0);
  expect(await VitalSample.countDocuments({ userId, metric: 'restingHeartRate' })).toBe(1);
  expect(await BiometricLog.countDocuments({ userId })).toBe(1);
  const profile = await MedicalProfile.findOne({ userId });
  expect(profile?.hrv ?? null).toBeNull();
});

// The version-2 lane is HealthKit's: healthStoreV2.ingestV2Batch answers 400 health_v2_platform_not_supported for any other
// platform, and a real Android phone never sends schemaVersion 2 (mobile/.../health/mapToBackend.ts posts
// { platform: 'health_connect', samples } to the legacy lane, which the test above covers). This case first sent
// platform 'health_connect' with schemaVersion 2, a batch no phone sends, so it got that 400 before the grant filter ran
// and proved nothing (RA r22). A HealthKit batch is the one real v2 shape: platform 'healthkit', HRV method 'sdnn'.
test('the v2 batch: hrv and a sleep stage leave no row in any store; the resting rate still lands (not vacuous)', async () => {
  const { userId, auth } = await grantedHealthConnectUser('apple_health');
  const s = (over) => ({ sampleId: crypto.randomUUID(), operation: 'upsert', startDate: iso(3 * HOUR), endDate: iso(3 * HOUR), ...over });
  const res = await request(app).post('/api/integrations/health/batch').set('Authorization', auth).send({
    schemaVersion: 2,
    batchId: crypto.randomUUID(),
    platform: 'healthkit',
    samples: [
      s({ type: 'resting_heart_rate', value: 55, unit: 'bpm' }),
      s({ type: 'hrv', value: 42, unit: 'ms', method: 'sdnn' }),
      s({ type: 'sleep_deep', value: 60, unit: 'min', startDate: iso(9 * HOUR), endDate: iso(8 * HOUR) }),
    ],
  });
  expect(res.status).toBe(200);
  expect(await HealthSample.countDocuments({ userId, metric: { $nin: ['heart_rate', 'resting_heart_rate'] } })).toBe(0);
  expect(await HealthSample.countDocuments({ userId })).toBe(1);
  expect(await VitalSample.countDocuments({ userId, metric: 'hrv' })).toBe(0);
  const profile = await MedicalProfile.findOne({ userId });
  expect(profile?.hrv ?? null).toBeNull();
});
