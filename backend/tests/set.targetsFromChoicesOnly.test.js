'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// DEC-208 / R-04: the start targets come from the user's own choices — the mood the taps resolve to and the
// chosen context — and the clock. A live heart rate, cached baselines, a stored health profile, stored nights
// and the affect estimate are never read, so they cannot move a number; the regulator never decorates a set.
// Every health source is present and rich here (so a read WOULD change the targets), and the call counts
// prove none is even opened.

const mockReads = { baselines: 0, profile: 0, nights: 0, affect: 0 };
jest.mock('../app/services/biosonic/baselines', () => ({
  peekBaselines: async () => { mockReads.baselines += 1; return { rhrMedian: 48, rhrMAD: 3, hrvMedian: 80, hrvMAD: 9, tzOffsetMinutes: 600 }; },
}));
jest.mock('../app/models/MedicalProfile', () => ({
  findOne: async () => { mockReads.profile += 1; return { lastNightSleep: { deep: 0.1, light: 0.2, rem: 0.05 }, hrv: 20, bodyBattery: 5, dailyReadiness: 10 }; },
}));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({
  readNightHistory: async () => { mockReads.nights += 1; return [{ date: '2026-12-16', debtMin: 300 }, { date: '2026-12-15', debtMin: 280 }]; },
}));
jest.mock('../app/services/biosonic/affectService', () => {
  const real = jest.requireActual('../app/services/biosonic/affectService');
  return {
    ...real,
    resolveAffect: async () => { mockReads.affect += 1; return { label: 'fatigued', confidence: 0.95, axes: { fatigue: 0.9 } }; },
  };
});

const { buildTargets } = require('../app/services/generation/targetsBuilder');

const NOW = Date.UTC(2026, 11, 17, 9, 0, 0);

beforeEach(() => { Object.keys(mockReads).forEach((k) => { mockReads[k] = 0; }); });

test.each([
  ['calm', 'resting'],
  ['energized', 'running'],
  [null, null],
])('mood %s, context %s: a heart rate and every stored health source leave the targets unchanged', async (moodKey, activity) => {
  const plain = await buildTargets({ userId: 'u1', live: { activity }, moodKey, taps: [{ x: 0.2, y: 0.3 }], now: NOW });
  const withHealth = await buildTargets({ userId: 'u1', live: { heartRate: 171, activity }, moodKey, taps: [{ x: 0.2, y: 0.3 }], now: NOW });
  expect(withHealth).toEqual(plain);
  expect(plain.healthShaped).toBe(false);
  expect(plain.healthInputs).toBe(false);
  expect(plain).not.toHaveProperty('confidenceWord');
  expect(plain).not.toHaveProperty('explainKey');
  expect(mockReads).toEqual({ baselines: 0, profile: 0, nights: 0, affect: 0 });
});

test('the chosen context still shapes the targets (it is the user\'s choice)', async () => {
  const resting = await buildTargets({ userId: 'u1', live: { activity: 'resting' }, moodKey: 'calm', now: NOW });
  const running = await buildTargets({ userId: 'u1', live: { activity: 'running' }, moodKey: 'calm', now: NOW });
  expect(running).not.toEqual(resting);
});
