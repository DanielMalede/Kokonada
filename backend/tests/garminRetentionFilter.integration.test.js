'use strict';

// T2 — the Garmin lane writes nothing its stores would only reap.
//
// BiometricLog and VitalSample expire rows on `recordedAt` through a TTL index (90 days unless
// BIOMETRIC_RETENTION_DAYS / VITAL_SAMPLE_RETENTION_DAYS say otherwise). Garmin's backfill reaches
// back 182 days, so before this filter the older half of a backfill was written, folded into
// MedicalProfile's medians, and then deleted by the TTL monitor within a minute. Now ingestSummaries drops those metrics before any write, counts them
// in `droppedOutsideRetention`, and keeps every other field of its result as it was.
//
// Real semantics: the REAL ingest seam on a REAL Mongo (mongodb-memory-server). The line the test
// expects is read off the models' own TTL indexes, the same place Mongo reads it, so neither this file
// nor the code under test restates the 90. Redis is absent, so the recompute enqueue is a no-op.
// Every timestamp is relative to the clock, so the suite never ages out of its own fixtures.
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-245 (DEC-047): this suite pins the PERMITTED Garmin pipeline, what the lane does once Garmin permits its data
// to shape music, so the music fence is mocked OPEN here. The shipped, closed fence is pinned by
// garminMusicFence.{unit,integration,structural}.test.js.
jest.mock('../app/services/wearable/garminMusicFence', () => ({
  GARMIN_MAY_SHAPE_MUSIC: true, garminMayShapeMusic: () => true, fencedSources: () => [], generationVitalQuery: () => ({}),
}));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const BiometricLog = require('../app/models/BiometricLog');
const VitalSample = require('../app/models/VitalSample');
const MedicalProfile = require('../app/models/MedicalProfile');
const ConsentRecord = require('../app/models/ConsentRecord');
const { CURRENT_CONSENT_VERSION, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consentState');
const { ingestSummaries } = require('../app/services/wearable/garminIngest');

jest.setTimeout(120000);

// The seam refuses a user without a current Art. 9 grant (BE-205), so every user here holds one.
async function consentedUser() {
  const userId = new mongoose.Types.ObjectId();
  await ConsentRecord.create({
    userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(),
  });
  return userId;
}

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_garmin_retention' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
// Read from the clock at each call, not once at load: a fixed anchor would age a "one day inside"
// fixture past the line whenever a run crossed midnight between loading this file and using it.
const daysAgo = (n) => Math.floor(Date.now() / 1000) - n * DAY;

// The TTL a store enforces, in days, read from its schema index: what Mongo builds and reaps by.
const ttlDays = (Model) => {
  const [, options] = Model.schema.indexes()
    .find(([fields, o]) => fields.recordedAt === 1 && Number.isFinite(o.expireAfterSeconds));
  return options.expireAfterSeconds / DAY;
};

// A day's summary as Garmin sends it: a resting heart rate (→ VitalSample) and two heart-rate
// readings a minute apart (→ BiometricLog). Three metrics.
const daily = (start) => ({
  type: 'dailies',
  summary: { startTimeInSeconds: start, restingHeartRateInBeatsPerMinute: 52, timeOffsetHeartRateSamples: { 0: 61, 60: 62 } },
});

const counts = async (userId) => ({
  heartRate: await BiometricLog.countDocuments({ userId }),
  vitals: await VitalSample.countDocuments({ userId }),
  profile: await MedicalProfile.countDocuments({ userId }),
});

describe('the Garmin lane drops what its stores would reap', () => {
  // R-11 (DEC-211): a dailies summary yields its resting heart rate only; the per-minute samples are dropped
  // at the normaliser, so no BiometricLog row is ever written from Garmin.
  it('a dailies summary 120 days old writes 0 rows, and its one metric is counted as dropped', async () => {
    const userId = await consentedUser();
    const res = await ingestSummaries(userId, [daily(daysAgo(120))]);

    expect(res.accepted).toBe(1); // still what cleared the normaliser and the consent gate
    expect(res.droppedOutsideRetention).toBe(1);
    expect(res.inserted).toBe(0);
    expect(await counts(userId)).toEqual({ heartRate: 0, vitals: 0, profile: 0 });
  });

  it('one 10 days old writes its rows and drops nothing', async () => {
    const userId = await consentedUser();
    const res = await ingestSummaries(userId, [daily(daysAgo(10))]);

    expect(res.droppedOutsideRetention).toBe(0);
    expect(res.inserted).toBe(0); // heart-rate rows: none from Garmin
    expect(await counts(userId)).toEqual({ heartRate: 0, vitals: 1, profile: 1 });
  });

  it('a backfill reaching back 182 days keeps only its in-window summaries', async () => {
    const userId = await consentedUser();
    const res = await ingestSummaries(userId, [182, 120, 60, 10].map((n) => daily(daysAgo(n))));

    expect(res.accepted).toBe(4);
    expect(res.droppedOutsideRetention).toBe(2);
    expect(res.inserted).toBe(0);
    expect(await counts(userId)).toEqual({ heartRate: 0, vitals: 2, profile: 1 });
  });

  it('the line is the stores\' own TTL: a day inside it is written, a day past it is not', async () => {
    const inside = await consentedUser();
    const outside = await consentedUser();
    const shortest = Math.min(ttlDays(BiometricLog), ttlDays(VitalSample));
    const longest = Math.max(ttlDays(BiometricLog), ttlDays(VitalSample));

    await ingestSummaries(inside, [daily(daysAgo(shortest - 1))]);
    await ingestSummaries(outside, [daily(daysAgo(longest + 1))]);

    expect(await counts(inside)).toEqual({ heartRate: 0, vitals: 1, profile: 1 });
    expect(await counts(outside)).toEqual({ heartRate: 0, vitals: 0, profile: 0 });
  });

  it('a night, in the window or out of it, never reaches MedicalProfile (R-11, R-16: no sleep from Garmin)', async () => {
    for (const age of [120, 1]) {
      const userId = await consentedUser(); // eslint-disable-line no-await-in-loop
      const res = await ingestSummaries(userId, [{ // eslint-disable-line no-await-in-loop
        type: 'sleeps',
        summary: { startTimeInSeconds: daysAgo(age), durationInSeconds: 8 * HOUR, deepSleepDurationInSeconds: 3600, lightSleepDurationInSeconds: 14400 },
      }]);
      expect(res.droppedOutsideRetention ?? 0).toBe(0);
      expect(await MedicalProfile.countDocuments({ userId })).toBe(0); // eslint-disable-line no-await-in-loop
    }
  });
});
