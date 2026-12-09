'use strict';

// RA-5 (#362): `targets.healthShaped` (C-P4-1, RA-56) decides whether scalar aims may reach the wire,
// so each of its terms is pinned ALONE: a warm baseline (resting-HR median, HRV median), a stored
// profile, one stored night, a physiological live heart rate, and the regulator's decoration. Each
// alone → true; nothing, a cold blob with null medians, or a heart rate of 0 → false.
//
// The REAL buildTargets, translate() and regulator run. Only leaf I/O is faked: the baseline cache,
// the profile model and the night history answer from fixtures, and the affect read is held at null
// (no estimate) unless a case hands it one, so no term leaks in through the regulator.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
delete process.env.WAVE4_AFFECT_DISABLED;

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn(), connectRedis: jest.fn() }));
jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn() }));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn() }));
jest.mock('../app/services/biosonic/affectService', () => {
  const actual = jest.requireActual('../app/services/biosonic/affectService');
  return { ...actual, resolveAffect: jest.fn() };
});

const MedicalProfile   = require('../app/models/MedicalProfile');
const baselines        = require('../app/services/biosonic/baselines');
const sleepHistoryRepo = require('../app/repositories/sleepHistoryRepo');
const affectService    = require('../app/services/biosonic/affectService');
const { buildTargets } = require('../app/services/generation/targetsBuilder');

const NOW = Date.UTC(2026, 11, 9, 18, 30);
const COLD_BLOB = { rhrMedian: null, rhrMAD: null, hrvMedian: null, hrvMAD: null, sampleCount: 0, computedAt: new Date(NOW).toISOString() };
const NIGHT = { date: '2026-12-08', deep: 80, light: 200, rem: 90 };

function estimate(label, confidence = 0.9) {
  const axes = {};
  for (const a of ['arousal', 'stress', 'exertion', 'recovery', 'fatigue', 'valence', 'circadianAlertness']) {
    axes[a] = { value: 0.5, mass: 0.9 };
  }
  return { label, confidence, axes };
}

beforeEach(() => {
  jest.clearAllMocks();
  baselines.peekBaselines.mockResolvedValue(null);
  MedicalProfile.findOne.mockResolvedValue(null);
  sleepHistoryRepo.readNightHistory.mockResolvedValue([]);
  affectService.resolveAffect.mockResolvedValue(null);
});

const shaped = async (live = {}) => (await buildTargets({ userId: 'user-123', live, moodKey: 'calm', now: NOW })).healthShaped;

describe('RA-5: healthShaped, each term alone', () => {
  it('nothing health-derived → false (the control)', async () => {
    expect(await shaped()).toBe(false);
  });

  it('a warm resting-HR baseline alone → true', async () => {
    baselines.peekBaselines.mockResolvedValue({ ...COLD_BLOB, rhrMedian: 58 });
    expect(await shaped()).toBe(true);
  });

  it('a warm HRV baseline alone → true', async () => {
    baselines.peekBaselines.mockResolvedValue({ ...COLD_BLOB, hrvMedian: 52 });
    expect(await shaped()).toBe(true);
  });

  it('a cold blob with null medians → false (it moves no number)', async () => {
    baselines.peekBaselines.mockResolvedValue(COLD_BLOB);
    expect(await shaped()).toBe(false);
  });

  it('a stored profile alone → true', async () => {
    MedicalProfile.findOne.mockResolvedValue({});
    expect(await shaped()).toBe(true);
  });

  it('one stored night alone → true', async () => {
    sleepHistoryRepo.readNightHistory.mockResolvedValue([NIGHT]);
    expect(await shaped()).toBe(true);
  });

  it('a physiological live heart rate alone → true', async () => {
    expect(await shaped({ heartRate: 72 })).toBe(true);
  });

  it('a heart rate of 0 → false (not physiological)', async () => {
    expect(await shaped({ heartRate: 0 })).toBe(false);
  });

  it('the regulator\'s decoration alone → true', async () => {
    affectService.resolveAffect.mockResolvedValue(estimate('post-exertion-recovery', 0.9));
    expect(await shaped()).toBe(true);
  });
});
