'use strict';

// Pure-unit tests for the Garmin Health API summary normalizer. No DB.
// Field names follow Garmin's documented Health API summary schema (gated docs);
// the normalizer is tolerant of the known rem-sleep name variant. Verify against
// the approved app's sandbox payloads before go-live.

const { normalizeGarminSummaries } = require('../app/services/wearable/adapter');

const START = 1700000000; // epoch seconds
const startDate = new Date(START * 1000);
const HOUR = 60 * 60;
const NIGHT = 8 * HOUR;

// DELIBERATE RE-PIN (W4-004): every canonical record now carries `tzOffsetMinutes` — the wearer's
// own UTC offset, derived from Garmin's `startTimeOffsetInSeconds` when the summary supplies one
// and null otherwise. These assertions stay EXACT (toEqual, not toMatchObject) because their whole
// job is to catch an unexpected field; they simply declare the new one. `rec()` states the default
// once instead of scattering `tzOffsetMinutes: null` through twelve object literals.
const rec = (o) => ({ tzOffsetMinutes: null, ...o });
const recs = (...o) => o.map(rec);

// R-11 (DEC-211, ADR-0018): Garmin Connect is resting heart rate only. Only `dailies` yields a record, its
// resting rate; per-minute heart rate, sleep, HRV, respiration, SpO2, stress and body battery are dropped at
// this door. The suites that pinned the removed mappings (sleep stages, night ends, HRV labelling, the
// one-a-minute heart-rate thinning, the D16 stress lane) went with them; garminScope.restingOnly pins the scope.

describe('normalizeGarminSummaries — dailies', () => {
  it('maps the resting HR and drops the per-minute heart-rate samples', () => {
    const out = normalizeGarminSummaries('dailies', {
      startTimeInSeconds: START,
      restingHeartRateInBeatsPerMinute: 52,
      timeOffsetHeartRateSamples: { '0': 60, '60': 62 },
      steps: 4000,
    });
    expect(out).toEqual(recs({ metric: 'restingHeartRate', value: 52, unit: 'bpm', recordedAt: startDate, source: 'garmin' }));
  });

  it('derives the offset from startTimeOffsetInSeconds, in minutes', () => {
    const out = normalizeGarminSummaries('dailies', { startTimeInSeconds: START, startTimeOffsetInSeconds: 7200, restingHeartRateInBeatsPerMinute: 52 });
    expect(out).toEqual([{ metric: 'restingHeartRate', value: 52, unit: 'bpm', recordedAt: startDate, source: 'garmin', tzOffsetMinutes: 120 }]);
  });
});

describe('normalizeGarminSummaries — every other type yields nothing (R-11)', () => {
  it.each([
    ['sleeps', { durationInSeconds: NIGHT, deepSleepDurationInSeconds: 3600, lightSleepDurationInSeconds: 14400, remSleepInSeconds: 5400 }],
    ['hrv', { durationInSeconds: NIGHT, lastNightAvg: 48 }],
    ['respiration', { timeOffsetEpochToBreaths: { 0: 14 } }],
    ['pulseox', { timeOffsetSpo2Values: { 0: 97 } }],
    ['stressDetails', { timeOffsetStressLevelValues: { 0: 40 }, timeOffsetBodyBatteryValues: { 0: 70 } }],
    ['epochs', { activeKilocalories: 20, steps: 300 }],
  ])('a laden %s summary yields no record', (type, fields) => {
    expect(normalizeGarminSummaries(type, { startTimeInSeconds: START, ...fields })).toEqual([]);
  });
});

describe('normalizeGarminSummaries — robustness', () => {
  it('returns [] for an unknown summary type', () => {
    expect(normalizeGarminSummaries('userMetrics', { startTimeInSeconds: START })).toEqual([]);
  });

  it('drops a non-finite or non-positive resting HR', () => {
    for (const v of [-1, 0, NaN, null, 'x']) {
      expect(normalizeGarminSummaries('dailies', { startTimeInSeconds: START, restingHeartRateInBeatsPerMinute: v })).toEqual([]);
    }
  });

  it('returns [] for a summary with no start', () => {
    expect(normalizeGarminSummaries('dailies', { restingHeartRateInBeatsPerMinute: 52 })).toEqual([]);
  });
});

// RA-2 of #275: a time a Date cannot hold (past ±8.64e12 s) is still a finite number; no record leaves the
// normaliser without a time a Date holds.
describe('normalizeGarminSummaries — a time a Date cannot hold (RA-2 of #275)', () => {
  it.each([['far future', 1e13], ['far past', -1e13]])('a %s start: no record, as for a summary with no start', (_label, start) => {
    expect(Number.isNaN(new Date(start * 1000).getTime())).toBe(true);
    expect(normalizeGarminSummaries('dailies', { startTimeInSeconds: start, restingHeartRateInBeatsPerMinute: 52 })).toEqual([]);
  });
});

describe('normalizeGarminSummaries — physiological range bounds (audit T2.2)', () => {
  it('drops an impossible resting HR (> 260) and keeps a possible one', () => {
    expect(normalizeGarminSummaries('dailies', { startTimeInSeconds: START, restingHeartRateInBeatsPerMinute: 500 })).toEqual([]);
    expect(normalizeGarminSummaries('dailies', { startTimeInSeconds: START, restingHeartRateInBeatsPerMinute: 255 })).toHaveLength(1);
  });

  it('logs a count of the dropped out-of-range values', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      normalizeGarminSummaries('dailies', { startTimeInSeconds: START, restingHeartRateInBeatsPerMinute: 400 });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('dropped 1'));
    } finally {
      warn.mockRestore();
    }
  });
});
