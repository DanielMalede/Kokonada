'use strict';

// R-16 (DEC-212): no sleep is stored. Health Connect sleep stages arriving at ingest write nothing (no
// MedicalProfile sleepStages or lastNightSleep), and the nightly analysis writes no MorningState row.
// Real Mongo and real models; only the queue and the baseline cache (Redis) are stood in.

process.env.ENCRYPTION_KEY = 'b'.repeat(64);
process.env.NODE_ENV = 'test';

const mockEnqueue = jest.fn().mockResolvedValue({});
jest.mock('../app/queues/queue', () => ({ enqueue: (...a) => mockEnqueue(...a) }));
jest.mock('../app/services/biosonic/baselines', () => ({
  computeBaselines: jest.fn().mockResolvedValue({ tzOffsetMinutes: 0 }),
  cacheBaselines: jest.fn().mockResolvedValue(true),
}));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const MedicalProfile = require('../app/models/MedicalProfile');
const MorningState = require('../app/models/MorningState');
const User = require('../app/models/User');
const { persistMetrics } = require('../app/services/wearable/metricStore');
const { normalizeHealthStoreSamples } = require('../app/services/wearable/adapter');
const { process: runDailyAnalysis } = require('../app/workers/dailyAnalysis.worker');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_no_sleep' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  await Promise.all([MedicalProfile.deleteMany({}), MorningState.deleteMany({}), User.deleteMany({})]);
  mockEnqueue.mockClear();
});

const NOW = new Date('2026-12-17T08:00:00.000Z');
const night = (h) => new Date(NOW.getTime() - h * 3600_000).toISOString();

test('Health Connect sleep stages are not even normalised: only heart-rate metrics leave the adapter', () => {
  const out = normalizeHealthStoreSamples('health_connect', [
    { type: 'sleep_deep', value: 80, startDate: night(6) },
    { type: 'sleep_light', value: 200, startDate: night(6) },
    { type: 'sleep_rem', value: 90, startDate: night(6) },
    { type: 'resting_heart_rate', value: 58, startDate: night(2) },
  ]);
  expect(out.map((m) => m.metric)).toEqual(['restingHeartRate']);
});

test('a sleep metric reaching the store writes no sleep field; the resting rate still lands', async () => {
  const userId = new mongoose.Types.ObjectId();
  await persistMetrics(userId, [
    { metric: 'sleepDeep', value: 80, unit: 'min', recordedAt: new Date(night(6)), source: 'health_connect' },
    { metric: 'sleepLight', value: 200, unit: 'min', recordedAt: new Date(night(6)), source: 'health_connect' },
    { metric: 'sleepRem', value: 90, unit: 'min', recordedAt: new Date(night(6)), source: 'health_connect' },
    { metric: 'restingHeartRate', value: 58, unit: 'bpm', recordedAt: new Date(night(2)), source: 'health_connect' },
  ], { now: NOW });
  const raw = await MedicalProfile.collection.findOne({ userId });
  expect(raw).not.toBeNull();
  expect(raw.restingHeartRate).toBeDefined();
  expect(raw.sleepStages?.deep ?? null).toBeNull();
  expect(raw.sleepStages?.light ?? null).toBeNull();
  expect(raw.sleepStages?.rem ?? null).toBeNull();
  expect(raw.lastNightSleep?.deep ?? null).toBeNull();
  expect(raw.lastNightSleep?.date ?? null).toBeNull();
  expect(raw.sleepUpdatedAt ?? null).toBeNull();
});

test('the nightly analysis writes no MorningState row', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: 'sso-nosleep', email: 'nosleep@example.com' });
  await MedicalProfile.create({ userId: user._id });
  const out = await runDailyAnalysis({ data: { now: NOW.getTime() } });
  expect(out.failed ?? 0).toBe(0);
  expect(await MorningState.countDocuments({})).toBe(0);
});
