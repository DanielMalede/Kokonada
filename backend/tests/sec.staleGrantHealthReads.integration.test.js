'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// SEC-BP-1 (security review of the joined server at f8a9912, S1): after the bump to consent version 2 every
// version-1 grant is stale, yet two health reads still ran for it, and for a withdrawn grant or none at all:
//   (a) H-26 (GET /api/pulse/state) decrypted and served the resting heart rate (services/body/restingDisplay.js);
//   (b) the nightly analysis (workers/dailyAnalysis.worker.js) decrypted the vitals and the profile and wrote a
//       fresh baseline cache, checking only that the account exists.
// Both now read only under a current grant, and check again after the read (and, for the job, after its write).
// Real Mongo, the real consent records, the real route and worker; Redis is a stateful in-memory fake.

const mockRedisStore = new Map();
const mockRedis = {
  get: async (k) => (mockRedisStore.has(k) ? mockRedisStore.get(k) : null),
  set: async (k, v) => { mockRedisStore.set(k, v); return 'OK'; },
  del: async (...ks) => ks.filter((k) => mockRedisStore.delete(k)).length,
};
let mockRedisUp = false;
jest.mock('../app/config/redis', () => ({
  getRedis: () => (mockRedisUp ? mockRedis : null),
  connectRedis: async () => {},
  createConnection: () => { throw new Error('no redis'); },
}));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const express = require('express');
const request = require('supertest');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const ConsentRecord = require('../app/models/ConsentRecord');
const VitalSample = require('../app/models/VitalSample');
const MedicalProfile = require('../app/models/MedicalProfile');
const biometricAudit = require('../app/utils/biometricAudit');
const baselinesService = require('../app/services/biosonic/baselines');
const runtime = require('../app/services/offers');
const { process: runDailyAnalysis } = require('../app/workers/dailyAnalysis.worker');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consentState');

jest.setTimeout(120000);
let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_sec_stale_grant_reads');
  app = express();
  app.use(express.json());
  app.use('/api/pulse', require('../app/routes/pulse'));
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await stop(); });

let audits;
beforeEach(async () => {
  mockRedisStore.clear();
  mockRedisUp = false;
  await Promise.all([VitalSample.deleteMany({}), MedicalProfile.deleteMany({}), ConsentRecord.deleteMany({})]);
  audits = [];
  jest.spyOn(biometricAudit, 'logBiometricAccess').mockImplementation((userId, purpose) => { audits.push(purpose); return {}; });
});
afterEach(() => jest.restoreAllMocks());

const DAY = 86400_000;
const tick = () => new Promise((r) => setTimeout(r, 5));
const grantAt = async (userId, consentVersion) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate', 'resting_heart_rate'] });
};
const withdraw = async (userId, grantId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(), withdrawsGrantId: grantId });
};

// The three ways a person holds no current grant, each with a resting reading of the last day left on file.
const STALE = [
  ['no record at all', async () => {}],
  ['a version-1 grant (the bump to version 2)', async (userId) => { await grantAt(userId, 1); }],
  ['a withdrawn grant whose erasure left a vital row', async (userId) => { const g = await grantAt(userId, CURRENT_CONSENT_VERSION); await withdraw(userId, g._id); }],
];

async function seedResting(userId, now = Date.now()) {
  await new VitalSample({ userId, metric: 'restingHeartRate', source: 'health_connect', value: 57, recordedAt: new Date(now - DAY / 2) }).save();
}

describe('(a) H-26 serves no resting heart rate without a current grant', () => {
  test.each(STALE)('%s: restingHr is null and nothing is read', async (_name, consentOf) => {
    const { userId, auth } = await makeUser();
    await seedResting(userId);
    await consentOf(userId);
    const res = await request(app).get('/api/pulse/state').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body.restingHr).toBeNull();
    expect(audits).not.toContain('pulse.restingDisplay');
  });

  test('the control: under a current grant the tile is served (the test is not vacuous)', async () => {
    const { userId, auth } = await makeUser();
    await seedResting(userId);
    await grantAt(userId, CURRENT_CONSENT_VERSION);
    const res = await request(app).get('/api/pulse/state').set('Authorization', auth);
    expect(res.body.restingHr).toEqual(expect.objectContaining({ bpm: 57, source: 'health_connect' }));
    expect(audits).toContain('pulse.restingDisplay');
  });

  test('a withdrawal that lands while the read is held: the value read is not served', async () => {
    const { userId, auth } = await makeUser();
    await seedResting(userId);
    const g = await grantAt(userId, CURRENT_CONSENT_VERSION);
    const findOne = VitalSample.findOne.bind(VitalSample);
    jest.spyOn(VitalSample, 'findOne').mockImplementation((...a) => {
      const q = findOne(...a);
      const exec = q.exec.bind(q);
      q.exec = async () => { const doc = await exec(); await withdraw(userId, g._id); return doc; };
      return q;
    });
    const res = await request(app).get('/api/pulse/state').set('Authorization', auth);
    expect(res.body.restingHr).toBeNull();
  });
});

describe('(b) the nightly analysis processes nobody without a current grant', () => {
  // The worker holds its own reference to the audit helper, so its access line is read where it is written.
  let lines;
  beforeEach(() => {
    lines = [];
    jest.spyOn(console, 'info').mockImplementation((...a) => { lines.push(a.map(String).join(' ')); });
  });
  const analysisLines = () => lines.filter((l) => l.startsWith('[biometric-access]') && l.includes('purpose=daily-analysis'));
  async function seedProfile(userId, now) {
    const rows = [];
    for (let d = 20; d >= 1; d -= 1) {
      rows.push({ userId, metric: 'restingHeartRate', value: 60 + (d % 2), recordedAt: new Date(now - d * DAY), source: 'health_connect' });
    }
    await VitalSample.insertMany(rows);
    await MedicalProfile.create({ userId });
  }

  test.each(STALE)('%s: processed 0, no baseline key, no access line', async (_name, consentOf) => {
    mockRedisUp = true;
    const { userId } = await makeUser();
    const now = Date.now();
    await seedProfile(userId, now);
    await consentOf(userId);
    const summary = await runDailyAnalysis({ data: { now } });
    expect(summary).toEqual(expect.objectContaining({ eligible: 1, processed: 0, failed: 0 }));
    expect(mockRedisStore.has(`bio:baseline:${userId}`)).toBe(false);
    expect(analysisLines()).toEqual([]);
  });

  test('the control: under a current grant the user is processed and the baseline cached', async () => {
    mockRedisUp = true;
    const { userId } = await makeUser();
    const now = Date.now();
    await seedProfile(userId, now);
    await grantAt(userId, CURRENT_CONSENT_VERSION);
    const summary = await runDailyAnalysis({ data: { now } });
    expect(summary).toEqual(expect.objectContaining({ eligible: 1, processed: 1, failed: 0 }));
    expect(mockRedisStore.has(`bio:baseline:${userId}`)).toBe(true);
    expect(analysisLines()).toHaveLength(1);
  });

  test('a withdrawal during the run: the baseline it cached is taken back and the user is not counted', async () => {
    mockRedisUp = true;
    const { userId } = await makeUser();
    const now = Date.now();
    await seedProfile(userId, now);
    const g = await grantAt(userId, CURRENT_CONSENT_VERSION);
    const cache = baselinesService.cacheBaselines.bind(baselinesService);
    jest.spyOn(baselinesService, 'cacheBaselines').mockImplementation(async (id, stats) => {
      await cache(id, stats);
      await withdraw(userId, g._id);
    });
    const summary = await runDailyAnalysis({ data: { now } });
    expect(summary).toEqual(expect.objectContaining({ eligible: 1, processed: 0, failed: 0 }));
    expect(mockRedisStore.has(`bio:baseline:${userId}`)).toBe(false);
  });
});
