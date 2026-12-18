'use strict';

// T1 — what a Garmin night writes, read back from a REAL Mongo (mongodb-memory-server) through the
// REAL ingest seam: consent gate → normaliser → version gate → persistMetrics → VitalSample / MedicalProfile.
// Nothing on the write path is mocked; Redis is absent, so the recompute enqueue at the tail of
// persistMetrics is a no-op.
//
//   · HRV is stamped at the END of its measurement window and labelled RMSSD. Garmin's HRV is the
//     night's RMSSD, and VitalSample keeps the method so the baseline engine never mixes it with
//     Apple's SDNN (baselineEngine.computeBaselineBlob reads `hrvMethod` per row).
//   · A night lands on MedicalProfile.lastNightSleep under the UTC date of its END, the convention
//     computeLastNightSleep buckets by. Stamped at its start, a night that began before UTC midnight
//     was filed a day early.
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
const VitalSample = require('../app/models/VitalSample');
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
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_garmin_vitalsample' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
// Yesterday's UTC midnight. The night below starts two hours before it and ends six hours after, so
// its start and its end fall on DIFFERENT UTC dates: the case end-stamping exists for. Relative to the
// clock, so the fixture never ages out of the retention window.
const MIDNIGHT = Math.floor(Date.now() / 1000 / DAY) * DAY - DAY;
const NIGHT_START = MIDNIGHT - 2 * HOUR;
const NIGHT_LENGTH = 8 * HOUR;
const NIGHT_END = NIGHT_START + NIGHT_LENGTH;
const utcDate = (sec) => new Date(sec * 1000).toISOString().slice(0, 10);

// R-11 (DEC-211) and R-16 (DEC-212): Garmin is resting heart rate only, and no sleep is stored. These cases
// used to pin the Garmin HRV row (rmssd, stamped at its window's end) and the Garmin night on lastNightSleep.
describe('a Garmin HRV summary in VitalSample (R-11)', () => {
  it('writes no row, whatever its window and offset', async () => {
    const userId = await consentedUser();
    await ingestSummaries(userId, [{
      type: 'hrv',
      summary: { startTimeInSeconds: NIGHT_START, startTimeOffsetInSeconds: 3 * HOUR, durationInSeconds: NIGHT_LENGTH, lastNightAvg: 48 },
    }]);
    expect(await VitalSample.countDocuments({ userId })).toBe(0);
    expect(await mongoose.connection.db.collection('vitalsamples').countDocuments({ userId })).toBe(0);
  });

  it('beside a dailies summary, only the resting-HR row lands, and it carries no method', async () => {
    const userId = await consentedUser();
    await ingestSummaries(userId, [
      { type: 'hrv', summary: { startTimeInSeconds: NIGHT_START, durationInSeconds: NIGHT_LENGTH, lastNightAvg: 48 } },
      { type: 'dailies', summary: { startTimeInSeconds: MIDNIGHT, restingHeartRateInBeatsPerMinute: 52 } },
    ]);
    const rows = await VitalSample.find({ userId }).sort({ metric: 1 });
    expect(rows.map((r) => [r.metric, r.hrvMethod])).toEqual([['restingHeartRate', null]]);
  });
});

describe('a Garmin night in MedicalProfile.lastNightSleep (R-11, R-16)', () => {
  it('is never stored, on either side of midnight', async () => {
    expect(utcDate(NIGHT_START)).not.toBe(utcDate(NIGHT_END)); // the fixture really straddles midnight
    const userId = await consentedUser();
    await ingestSummaries(userId, [{
      type: 'sleeps',
      summary: {
        startTimeInSeconds: NIGHT_START,
        durationInSeconds: NIGHT_LENGTH,
        deepSleepDurationInSeconds: 3600,
        lightSleepDurationInSeconds: 14400,
        remSleepInSeconds: 5400,
      },
    }]);
    const profile = await mongoose.connection.db.collection('medicalprofiles').findOne({ userId });
    expect(profile?.lastNightSleep?.date ?? null).toBeNull();
    expect(profile?.sleepStages?.deep ?? null).toBeNull();
  });
});
