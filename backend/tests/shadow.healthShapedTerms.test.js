'use strict';

// DEC-208 / R-04 (2026-12-17): buildTargets reads the user's choices only, so every term below is now inert:
// each alone leaves healthShaped false, leaves the targets equal to the control's, and is not even read. The
// rows are kept term by term so a source that starts shaping the targets again is caught on its own.
//
// Before, RA-5 (#362): `targets.healthShaped` (C-P4-1, RA-56) decides whether scalar aims may reach the wire,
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

const build = (live = {}) => buildTargets({ userId: 'user-123', live, moodKey: 'calm', now: NOW });
const shaped = async (live = {}) => (await build(live)).healthShaped;
const nothingRead = () => {
  expect(baselines.peekBaselines).not.toHaveBeenCalled();
  expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  expect(sleepHistoryRepo.readNightHistory).not.toHaveBeenCalled();
  expect(affectService.resolveAffect).not.toHaveBeenCalled();
};

describe('DEC-208: healthShaped is false and the targets unchanged, each former term alone', () => {
  it('nothing health-derived → false (the control)', async () => {
    expect(await shaped()).toBe(false);
    nothingRead();
  });

  it.each([
    ['a warm resting-HR baseline', () => baselines.peekBaselines.mockResolvedValue({ ...COLD_BLOB, rhrMedian: 58 }), {}],
    ['a warm HRV baseline', () => baselines.peekBaselines.mockResolvedValue({ ...COLD_BLOB, hrvMedian: 52 }), {}],
    ['a cold blob with null medians', () => baselines.peekBaselines.mockResolvedValue(COLD_BLOB), {}],
    ['a stored profile', () => MedicalProfile.findOne.mockResolvedValue({}), {}],
    ['one stored night', () => sleepHistoryRepo.readNightHistory.mockResolvedValue([NIGHT]), {}],
    ['a physiological live heart rate', () => {}, { heartRate: 72 }],
    ['a heart rate of 0', () => {}, { heartRate: 0 }],
    ['the regulator\'s estimate', () => affectService.resolveAffect.mockResolvedValue(estimate('post-exertion-recovery', 0.9)), {}],
  ])('%s alone → false, the same targets as the control, and nothing read', async (_name, arrange, live) => {
    const control = await build();
    arrange();
    const t = await build(live);
    expect(t.healthShaped).toBe(false);
    expect(t.healthInputs).toBe(false);
    expect(t).toEqual(control);
    nothingRead();
  });
});
