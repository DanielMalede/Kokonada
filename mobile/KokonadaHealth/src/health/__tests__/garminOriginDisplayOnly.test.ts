// R-09 (DEC-211): Health Connect records whose data origin is Garmin Connect are display-only. They are
// never uploaded (the history batch), never pushed live (the Health Connect fallback feeds /watch/hr,
// which drives the body word and offers), whatever else the store holds beside them.
const mockReadRecords = jest.fn();
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  readRecords: (...a: unknown[]) => mockReadRecords(...a),
}));

import { GARMIN_CONNECT_PACKAGE, GARMIN_ORIGIN_PREFIX, isGarminOrigin, toBackendSamples } from '../mapToBackend';
import { readLatestHealthConnectSample } from '../restFallback';
import { fetchSixMonthHistory } from '../fetchHistory';

const GARMIN = { dataOrigin: 'com.garmin.android.apps.connectmobile' };
const STRAP_APP = { dataOrigin: 'com.example.polarbeat' };

const hr = (origin: { dataOrigin: string }, time: string, bpm: number) => ({ metadata: origin, samples: [{ time, beatsPerMinute: bpm }] });
const resting = (origin: { dataOrigin: string }, time: string, bpm: number) => ({ metadata: origin, time, beatsPerMinute: bpm });

beforeEach(() => mockReadRecords.mockReset());

describe('the Garmin origin', () => {
  // Compliance review of #381, C6: every Garmin package is display-only (Connect, its betas, any other Garmin
  // app writing to Health Connect), so the match is the `com.garmin.` namespace, not one exact package.
  it('is every package in the com.garmin. namespace', () => {
    expect(GARMIN_CONNECT_PACKAGE).toBe('com.garmin.android.apps.connectmobile');
    expect(GARMIN_ORIGIN_PREFIX).toBe('com.garmin.');
    expect(isGarminOrigin({ metadata: GARMIN })).toBe(true);
    expect(isGarminOrigin({ metadata: { dataOrigin: 'com.garmin.android.apps.connectmobile.beta' } })).toBe(true);
    expect(isGarminOrigin({ metadata: { dataOrigin: 'com.garmin.android.apps.explore' } })).toBe(true);
    expect(isGarminOrigin({ metadata: { dataOrigin: 'COM.GARMIN.android.apps.connectmobile' } })).toBe(true);
  });

  it('is nothing outside it', () => {
    expect(isGarminOrigin({ metadata: STRAP_APP })).toBe(false);
    expect(isGarminOrigin({ metadata: { dataOrigin: 'com.garminfan.hr' } })).toBe(false); // no dot: not Garmin's
    expect(isGarminOrigin({ metadata: { dataOrigin: 'com.garmin' } })).toBe(false);
    expect(isGarminOrigin({ metadata: { dataOrigin: 'org.example.com.garmin.relay' } })).toBe(false);
    expect(isGarminOrigin({ metadata: { dataOrigin: 42 } })).toBe(false);
    expect(isGarminOrigin({})).toBe(false);
    expect(isGarminOrigin(null)).toBe(false);
  });

  it('drops a Garmin beta\'s records from the upload and the live fallback too', async () => {
    const BETA = { dataOrigin: 'com.garmin.android.apps.connectmobile.beta' };
    expect(toBackendSamples({ heartRate: [hr(BETA, '2026-12-01T10:00:00Z', 140)], restingHeartRate: [resting(BETA, '2026-12-01T00:00:00Z', 50)] })).toEqual([]);
    mockReadRecords.mockResolvedValue({ records: [hr(BETA, '2026-12-17T11:59:30Z', 150)] });
    expect(await readLatestHealthConnectSample(new Date('2026-12-17T12:00:00Z'), () => true)).toBeNull();
  });
});

describe('the history upload drops Garmin Connect records', () => {
  it('keeps the other origins\' heart rate and resting heart rate, and none of Garmin\'s', () => {
    const samples = toBackendSamples({
      heartRate: [hr(GARMIN, '2026-12-01T10:00:00Z', 140), hr(STRAP_APP, '2026-12-01T10:01:00Z', 90)],
      restingHeartRate: [resting(GARMIN, '2026-12-01T00:00:00Z', 50), resting(STRAP_APP, '2026-12-02T00:00:00Z', 55)],
    });
    expect(samples).toEqual([
      { type: 'heart_rate', value: 90, startDate: '2026-12-01T10:01:00Z' },
      { type: 'resting_heart_rate', value: 55, startDate: '2026-12-02T00:00:00Z' },
    ]);
  });

  it('sends no sleep and no HRV even when a caller hands them over', () => {
    const samples = toBackendSamples({
      heartRate: [],
      hrv: [{ metadata: STRAP_APP, time: 't', heartRateVariabilityMillis: 40 }],
      sleep: [{ metadata: STRAP_APP, startTime: 's', endTime: 'e', stages: [{ stage: 5, startTime: '2026-12-01T00:00:00Z', endTime: '2026-12-01T01:00:00Z' }] }],
    } as any);
    expect(samples).toEqual([]);
  });
});

describe('the live Health Connect fallback never pushes a Garmin Connect reading', () => {
  it('takes the newest non-Garmin sample even when Garmin\'s is newer', async () => {
    const now = new Date('2026-12-17T12:00:00Z');
    mockReadRecords.mockResolvedValue({ records: [hr(GARMIN, '2026-12-17T11:59:30Z', 150), hr(STRAP_APP, '2026-12-17T11:58:00Z', 88)] });
    expect(await readLatestHealthConnectSample(now, () => true)).toEqual({ bpm: 88, at: Date.parse('2026-12-17T11:58:00Z') });
  });

  it('answers null when only Garmin Connect has a reading', async () => {
    mockReadRecords.mockResolvedValue({ records: [hr(GARMIN, '2026-12-17T11:59:30Z', 150)] });
    expect(await readLatestHealthConnectSample(new Date('2026-12-17T12:00:00Z'), () => true)).toBeNull();
  });
});

describe('the history read is heart rate only, 30 days', () => {
  it('reads HeartRate and RestingHeartRate, over a 30-day window', async () => {
    mockReadRecords.mockResolvedValue({ records: [] });
    const h = await fetchSixMonthHistory({ allowed: () => true });
    expect(mockReadRecords.mock.calls.map((c) => c[0]).sort()).toEqual(['HeartRate', 'RestingHeartRate']);
    const { startTime, endTime } = mockReadRecords.mock.calls[0][1].timeRangeFilter;
    expect((Date.parse(endTime) - Date.parse(startTime)) / 86_400_000).toBe(30);
    expect(h.hrv).toEqual([]);
    expect(h.sleep).toEqual([]);
  });
});
