'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

jest.mock('../app/models/BiometricLog', () => ({
  // W4-D08: the real return is an accounting object, not an array of docs.
    insertMany: jest.fn(async (docs) => ({
      acknowledged: true,
      insertedCount: docs.length,
      insertedIds: {},
      mongoose: { validationErrors: [], results: docs },
    })),
  find: jest.fn(() => ({ select: () => ({ lean: () => Promise.resolve([]) }) })),
}));
jest.mock('../app/models/MedicalProfile', () => ({
  findOneAndUpdate: jest.fn().mockResolvedValue({}),
  findOne: jest.fn(() => ({ select: () => ({ lean: () => Promise.resolve(null) }) })),
}));
jest.mock('../app/queues/queue', () => ({
  enqueue: jest.fn().mockResolvedValue({ queued: true }),
}));

const MedicalProfile = require('../app/models/MedicalProfile');
const { enqueue } = require('../app/queues/queue');
const { computeLastNightSleep } = require('../app/services/medicalProfileService');
const { persistMetrics } = require('../app/services/wearable/metricStore');
const { stateVectorJobId } = require('../app/queues/stateVectorJob');
const { summarizeSleepIntervals } = require('../app/services/wearable/healthSampleReconciliation');

const sleep = (metric, value, iso) => ({ metric, value, unit: 'min', recordedAt: new Date(iso), source: 'health_connect' });

function mockExistingNight(dateStr) {
  MedicalProfile.findOne.mockReturnValue({
    select: () => ({ lean: () => Promise.resolve(dateStr ? { lastNightSleep: { date: new Date(dateStr) } } : null) }),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockExistingNight(null);
});

describe('computeLastNightSleep (pure)', () => {
  it('sums per-stage minutes for the LATEST night only', () => {
    const out = computeLastNightSleep([
      sleep('sleepDeep', 55, '2026-06-30T06:30:00Z'),   // older night
      sleep('sleepDeep', 60, '2026-07-01T06:00:00Z'),
      sleep('sleepLight', 200, '2026-07-01T06:00:00Z'),
      sleep('sleepRem', 45, '2026-07-01T06:00:00Z'),
      sleep('sleepDeep', 15, '2026-07-01T07:10:00Z'),   // second session, same night → summed
    ]);

    expect(out).toEqual({ deep: 75, light: 200, rem: 45, date: '2026-07-01' });
  });

  it('returns null with no sleep samples (a median batch must not fabricate a night)', () => {
    expect(computeLastNightSleep([sleep('restingHeartRate', 60, '2026-07-01T06:00:00Z')])).toBeNull();
    expect(computeLastNightSleep([])).toBeNull();
  });

  it('drops corrupt values and dates instead of crashing', () => {
    const out = computeLastNightSleep([
      sleep('sleepDeep', NaN, '2026-07-01T06:00:00Z'),
      sleep('sleepDeep', -30, '2026-07-01T06:00:00Z'),
      { metric: 'sleepDeep', value: 60, recordedAt: 'not-a-date' },
      sleep('sleepDeep', 40, '2026-07-01T06:00:00Z'),
    ]);

    expect(out).toEqual({ deep: 40, light: 0, rem: 0, date: '2026-07-01' });
  });
});

describe('summarizeSleepIntervals (authoritative HealthKit intervals)', () => {
  it('groups stage durations per night, then derives long-run medians and the latest night', () => {
    const interval = (metric, startAt, endAt) => ({ metric, startAt, endAt });
    const summary = summarizeSleepIntervals([
      interval('sleep_deep', '2026-07-01T05:00:00Z', '2026-07-01T06:00:00Z'),
      interval('sleep_light', '2026-07-01T02:00:00Z', '2026-07-01T05:00:00Z'),
      interval('sleep_rem', '2026-07-01T06:00:00Z', '2026-07-01T06:40:00Z'),
      interval('sleep_deep', '2026-07-02T04:30:00Z', '2026-07-02T05:00:00Z'),
      interval('sleep_deep', '2026-07-02T05:00:00Z', '2026-07-02T05:50:00Z'),
      interval('sleep_light', '2026-07-02T01:30:00Z', '2026-07-02T04:50:00Z'),
      interval('sleep_rem', '2026-07-02T05:50:00Z', '2026-07-02T06:40:00Z'),
    ]);

    expect(summary).toEqual({
      sleepStages: { deep: 70, light: 190, rem: 45 },
      lastNightSleep: { deep: 80, light: 200, rem: 50, date: new Date('2026-07-02') },
      sleepUpdatedAt: new Date('2026-07-02T06:40:00.000Z'),
    });
  });

  it('ignores invalid and non-sleep rows rather than inventing minutes', () => {
    expect(summarizeSleepIntervals([
      { metric: 'hrv', startAt: '2026-07-01T05:00:00Z', endAt: '2026-07-01T06:00:00Z' },
      { metric: 'sleep_deep', startAt: 'bad', endAt: '2026-07-01T06:00:00Z' },
      { metric: 'sleep_rem', startAt: '2026-07-01T07:00:00Z', endAt: '2026-07-01T06:00:00Z' },
    ])).toBeNull();
  });
});

// R-16 (DEC-212): no sleep is stored. These cases used to pin the latest-night sums, the backfill guard on a
// fresher night and the recompute a sleep batch queued; a sleep batch now writes and queues nothing.
describe('persistMetrics — a sleep batch stores nothing (R-16)', () => {
  const batch = [
    sleep('sleepDeep', 60, '2026-07-01T06:00:00Z'),
    sleep('sleepLight', 200, '2026-07-01T06:00:00Z'),
    sleep('sleepRem', 45, '2026-07-01T06:00:00Z'),
  ];

  it('writes no MedicalProfile field and queues no recompute', async () => {
    const res = await persistMetrics('u1', batch);

    expect(MedicalProfile.findOneAndUpdate).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
    expect(res).toEqual(expect.objectContaining({ inserted: 0, profileMetrics: {} }));
  });

  it('beside a resting rate, only the resting rate is written and the recompute is queued for it', async () => {
    await persistMetrics('u1', [...batch, sleep('restingHeartRate', 55, '2026-07-01T06:00:00Z')]);

    const $set = MedicalProfile.findOneAndUpdate.mock.calls[0][1].$set;
    expect(Object.keys($set)).toEqual(['restingHeartRate']);
    expect(enqueue).toHaveBeenCalledWith(
      'state-vector-recompute',
      { userId: 'u1' },
      expect.objectContaining({ jobId: stateVectorJobId('u1') }),
    );
  });

  it('a queue failure never breaks ingestion', async () => {
    enqueue.mockRejectedValueOnce(new Error('redis down'));

    await expect(persistMetrics('u1', [sleep('restingHeartRate', 55, '2026-07-01T06:00:00Z')])).resolves.toEqual(
      expect.objectContaining({ inserted: 0 }),
    );
  });
});

