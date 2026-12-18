'use strict';

// DEC-211, ADR-0018, R-10, R-11, OPEN-12: Garmin Connect is display only, and only its resting heart rate. The
// backfill asks Garmin for `dailies` only, over HISTORY_DAYS-sized windows ending now (never sleep, HRV, stress,
// respiration, pulse-ox, and never 182 days); a payload of EVERY Garmin summary type normalises to resting heart
// rate records only (no per-minute heart rate, no sleep, HRV, body battery, stress, respiration, SpO2 or steps).

process.env.GARMIN_CONSUMER_KEY = 'test_key';
process.env.GARMIN_CONSUMER_SECRET = 'test_secret';

jest.mock('axios');
const axios = require('axios');
const garmin = require('../app/services/wearable/garmin');
const { normalizeGarminSummaries } = require('../app/services/wearable/adapter');

const DAY = 24 * 60 * 60;

describe('the Garmin backfill asks for resting heart rate only', () => {
  beforeEach(() => { jest.clearAllMocks(); axios.get.mockResolvedValue({ status: 202, data: '' }); });

  test('only dailies, inside the last GARMIN_BACKFILL_DAYS, ending now', async () => {
    const before = Math.floor(Date.now() / 1000);
    await garmin.requestRestingHrBackfill('access');
    const after = Math.floor(Date.now() / 1000);
    const urls = axios.get.mock.calls.map((c) => c[0]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) {
      expect(u).toMatch(/\/backfill\/dailies\?summaryStartTimeInSeconds=\d+&summaryEndTimeInSeconds=\d+$/);
      const [, from, to] = u.match(/summaryStartTimeInSeconds=(\d+)&summaryEndTimeInSeconds=(\d+)/).map(Number);
      expect(from).toBeGreaterThanOrEqual(before - garmin.GARMIN_BACKFILL_DAYS * DAY);
      expect(to).toBeLessThanOrEqual(after);
    }
    expect(garmin.GARMIN_BACKFILL_DAYS).toBeLessThanOrEqual(30);
  });

  test('a 409 (window already requested) is benign', async () => {
    axios.get.mockRejectedValue({ response: { status: 409 }, message: 'conflict' });
    await expect(garmin.requestRestingHrBackfill('access')).resolves.toBeUndefined();
  });

  test('the six-month, every-type backfill is gone', () => {
    expect(garmin.requestSixMonthBackfill).toBeUndefined();
  });
});

describe('a full Garmin payload of every type normalises to resting heart rate only', () => {
  const start = 1_766_000_000;
  const offsets = { 0: 61, 60: 64, 120: 66 };
  const payloads = {
    dailies: {
      startTimeInSeconds: start, durationInSeconds: DAY, restingHeartRateInBeatsPerMinute: 54,
      timeOffsetHeartRateSamples: offsets, steps: 9000,
    },
    sleeps: {
      startTimeInSeconds: start, durationInSeconds: 8 * 3600,
      deepSleepDurationInSeconds: 5400, lightSleepDurationInSeconds: 14400, remSleepInSeconds: 6000,
    },
    hrv: { startTimeInSeconds: start, durationInSeconds: 8 * 3600, lastNightAvg: 48 },
    stressDetails: {
      startTimeInSeconds: start, timeOffsetBodyBatteryValues: { 0: 60 }, timeOffsetStressLevelValues: { 0: 30 },
    },
    respiration: { startTimeInSeconds: start, timeOffsetEpochToBreaths: { 0: 14 } },
    pulseox: { startTimeInSeconds: start, timeOffsetSpo2Values: { 0: 97 } },
  };

  const prevEnv = { ...process.env };
  afterEach(() => { process.env = { ...prevEnv }; });

  test.each(Object.keys(payloads))('%s', (type) => {
    // Even with every dormant consent-v2 capability switched on, nothing but resting HR comes out.
    process.env.WAVE4_CONSENT_V2_METRICS = 'steps,stressLevel,bodyBattery,respirationRate,spO2,hrv';
    const out = normalizeGarminSummaries(type, payloads[type]);
    for (const r of out) {
      expect(r.metric).toBe('restingHeartRate');
      expect(r.source).toBe('garmin');
    }
    expect(out).toHaveLength(type === 'dailies' ? 1 : 0);
    if (type === 'dailies') expect(out[0].value).toBe(54);
  });
});
