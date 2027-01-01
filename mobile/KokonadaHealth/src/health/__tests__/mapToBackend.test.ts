import {
  mapHeartRate,
  toBackendSamples,
} from '../mapToBackend';

describe('mapHeartRate', () => {
  it('flattens per-record samples into heart_rate entries', () => {
    const records = [
      { samples: [{ time: '2026-01-01T10:00:00Z', beatsPerMinute: 70 }, { time: '2026-01-01T10:01:00Z', beatsPerMinute: 72 }] },
      { samples: [{ time: '2026-01-01T11:00:00Z', beatsPerMinute: 65 }] },
    ];
    expect(mapHeartRate(records)).toEqual([
      { type: 'heart_rate', value: 70, startDate: '2026-01-01T10:00:00Z' },
      { type: 'heart_rate', value: 72, startDate: '2026-01-01T10:01:00Z' },
      { type: 'heart_rate', value: 65, startDate: '2026-01-01T11:00:00Z' },
    ]);
  });

  it('tolerates records with no samples array', () => {
    expect(mapHeartRate([{}])).toEqual([]);
  });
});

describe('toBackendSamples (DEC-212: heart rate only)', () => {
  it('keeps heart rate, drops non-finite values, and sends no HRV even when handed some', () => {
    const out = toBackendSamples({
      heartRate: [{ samples: [{ time: 't1', beatsPerMinute: 80 }, { time: 't2', beatsPerMinute: null }] }],
      hrv: [{ time: 't3', heartRateVariabilityMillis: 50 }],
    } as any);
    expect(out).toEqual([{ type: 'heart_rate', value: 80, startDate: 't1' }]);
  });

  it('sends no sleep stage samples (R-15)', () => {
    const out = toBackendSamples({
      heartRate: [{ samples: [{ time: 't', beatsPerMinute: 70 }] }],
      sleep: [{ startTime: 's', endTime: 'e', stages: [{ stage: 5, startTime: '2026-01-01T00:00:00Z', endTime: '2026-01-01T01:00:00Z' }] }],
    } as any);
    expect(out).toEqual([{ type: 'heart_rate', value: 70, startDate: 't' }]);
  });

  it('no longer exports a sleep or HRV mapper', () => {
    const mod = require('../mapToBackend');
    expect(mod.mapSleep).toBeUndefined();
    expect(mod.mapHrv).toBeUndefined();
    expect(mod.summarizeSleep).toBeUndefined();
  });
});

describe('mapRestingHeartRate (D-4a — the classifier input that was never sent)', () => {
  it('maps RestingHeartRate records to resting_heart_rate samples', () => {
    const { mapRestingHeartRate } = require('../mapToBackend');
    expect(mapRestingHeartRate([{ time: '2026-01-01T08:00:00Z', beatsPerMinute: 52 }])).toEqual([
      { type: 'resting_heart_rate', value: 52, startDate: '2026-01-01T08:00:00Z' },
    ]);
  });

  it('toBackendSamples includes resting HR and drops non-numeric values', () => {
    const { toBackendSamples } = require('../mapToBackend');
    const out = toBackendSamples({
      heartRate: [], hrv: [], sleep: [],
      restingHeartRate: [
        { time: 't1', beatsPerMinute: 51 },
        { time: 't2', beatsPerMinute: null },
        { time: 't3', beatsPerMinute: NaN },
      ],
    });
    expect(out).toEqual([{ type: 'resting_heart_rate', value: 51, startDate: 't1' }]);
  });
});
