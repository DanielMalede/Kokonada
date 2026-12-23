'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn().mockResolvedValue(null) }));
jest.mock('../app/services/biosonic/baselines', () => ({
  peekBaselines: jest.fn().mockResolvedValue(null),
  getBaselines: jest.fn(),
  computeBaselines: jest.fn(),
  cacheBaselines: jest.fn(),
}));
jest.mock('../app/services/selection/pipeline', () => ({
  selectPlaylist: jest.fn().mockResolvedValue({
    tracks: [
      { id: 'f1', canonicalKey: 'at:a|f1' },
      { id: 'd1', canonicalKey: 'at:a|d1', isDiscovery: true },
    ],
    telemetry: { poolSize: 2, afterFilters: 2, relaxLevel: 0, stageMs: { total: 8 } },
  }),
}));
const MedicalProfile = require('../app/models/MedicalProfile');
const { peekBaselines } = require('../app/services/biosonic/baselines');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const orchestrator = require('../app/services/generation/orchestrator');

beforeEach(() => {
  jest.clearAllMocks();
  MedicalProfile.findOne.mockResolvedValue(null);
  peekBaselines.mockResolvedValue(null);
  delete process.env.SELECTION_V2;
});

describe('orchestrator — sealed (Phase 7)', () => {
  it('the rollback flag is GONE: the v2 engine is unconditional', () => {
    expect(orchestrator.isV2).toBeUndefined();
    expect(typeof orchestrator.generateV2).toBe('function');
  });
});

describe('orchestrator.generateV2', () => {
  it('returns the legacy playlist shape (familiar/discovery/merged) plus telemetry + targets', async () => {
    const out = await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm' });

    expect(out.merged).toHaveLength(2);
    expect(out.familiar.map(t => t.id)).toEqual(['f1']);
    expect(out.discovery.map(t => t.id)).toEqual(['d1']);
    expect(out.telemetry.relaxLevel).toBe(0);
    expect(out.targets.bpmCenter).toBeGreaterThanOrEqual(30);
  });

  it('W4-013 (B7): threads the pipeline gradient capture out to the caller', async () => {
    // The serve-time half of the overlay's write lane. §M.15's `∂` is a residual of the scorer's
    // own per-term values against the weight table in force, and BOTH die with the request — so
    // if this seam drops it, every later play reports an UNKNOWN gradient and the listener simply
    // never learns, silently. Pinned here because no unit test either side can see the drop.
    const gradients = [{ key: 'at:a|f1', g: { taste: 0.2, feature: -0.2, genre: 0, rotation: 0 } }];
    selectPlaylist.mockResolvedValueOnce({ tracks: [{ id: 'f1', canonicalKey: 'at:a|f1' }], telemetry: {}, gradients });

    const out = await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm' });
    expect(out.gradients).toBe(gradients);
  });

  it('W4-013 (B7): reports NO gradients when the overlay is off — the dormant shape', async () => {
    // The pipeline returns `gradients: null` unless `WAVE4_PERSONAL_WEIGHTS` is set, and the
    // default mock above does not return the key at all (a deployment mid-rollout). Both must
    // arrive as a falsy value rather than as `undefined` leaking into a Map lookup.
    const out = await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm' });
    expect(out.gradients ?? null).toBeNull();
  });

  it('R-04: baselines, the stored profile and a heart rate shape nothing; the choices alone set the band', async () => {
    // Before R-04 this pinned the complete biosonic wiring (confidence 1, a wrecked body capping
    // energy, suppressed HRV biasing texture). Now none of those inputs is read: the band is the
    // one a listener with only the same choices (mood + activity) gets.
    await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'energize', live: { activity: 'walking' } });
    const control = selectPlaylist.mock.calls[0][0].targets;

    selectPlaylist.mockClear();
    peekBaselines.mockResolvedValue({ rhrMedian: 60, rhrMAD: 4, hrvMedian: 45, hrvMAD: 8 });
    MedicalProfile.findOne.mockResolvedValue({
      lastNightSleep: { deep: 45, light: 150, rem: 45, date: new Date('2026-07-01') },
      hrv: 25, bodyBattery: 30, dailyReadiness: 20,
    });
    await orchestrator.generateV2({
      userId: 'u1', musicProfile: {}, moodKey: 'energize',
      live: { heartRate: 105, activity: 'walking' },
    });

    const { targets } = selectPlaylist.mock.calls[0][0];
    expect(targets).toEqual(control);
    expect(targets.bpmCenter).toBe(118);             // walking cadence lock: a choice
    expect(targets.healthInputs).toBe(false);
    expect(targets.healthShaped).toBe(false);
    expect(peekBaselines).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  });

  it('a cold-start user (no profile, no baselines) still generates with degraded confidence', async () => {
    const out = await orchestrator.generateV2({ userId: 'ghost', musicProfile: {}, moodKey: 'calm' });

    expect(out.merged).toHaveLength(2);
    const { targets } = selectPlaylist.mock.calls[0][0];
    expect(targets.confidence).toBeLessThanOrEqual(0.55);
  });

  it('profile/baseline read failures degrade — generation never dies on biometrics', async () => {
    MedicalProfile.findOne.mockRejectedValue(new Error('mongo down'));
    peekBaselines.mockRejectedValue(new Error('redis down'));

    const out = await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm' });

    expect(out.merged).toHaveLength(2);
  });

  it('passes aiParams (LLM semantics) and discovery through to the selector untouched', async () => {
    const aiParams = { exclude_genres: ['metal'], allow_genres: ['pop'], seed_genres: ['pop'] };
    const discoveryTracks = [{ id: 'd9', provider: 'spotify' }];

    await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm', aiParams, discoveryTracks });

    expect(selectPlaylist).toHaveBeenCalledWith(expect.objectContaining({ aiParams, discoveryTracks }));
  });

  it('uses a precomputed targets verbatim (no recompute) when one is provided', async () => {
    const T = { bpmCenter: 137, bpmWidth: 12, energyFloor: 0.4, energyCeiling: 0.8, confidence: 0.85 };

    const out = await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm', targets: T });

    // The exact object flows into the selector AND back out — the pipeline and discovery
    // must key off ONE identical band (no second translate, no drift).
    expect(selectPlaylist.mock.calls[0][0].targets).toBe(T);
    expect(out.targets).toBe(T);
    // No biometric read happened — the band was not recomputed.
    expect(peekBaselines).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  });

  it('recomputes the band from the choices when no targets are provided, reading no baselines (R-04)', async () => {
    await orchestrator.generateV2({ userId: 'u1', musicProfile: {}, moodKey: 'calm' });
    const { targets } = selectPlaylist.mock.calls[0][0];
    expect(Number.isFinite(targets.bpmCenter)).toBe(true);
    expect(peekBaselines).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  });
});

describe('orchestrator.buildTargets (extracted biosonic-targets builder)', () => {
  it('is exported and assembles a finite band from the choices alone (R-04: no biometric read)', async () => {
    expect(typeof orchestrator.buildTargets).toBe('function');
    const targets = await orchestrator.buildTargets({ userId: 'u1', moodKey: 'energize', live: { heartRate: 100, activity: 'walking' } });
    expect(targets.bpmCenter).toBe(118);            // walking cadence lock
    expect(Number.isFinite(targets.energyCeiling)).toBe(true);
    expect(peekBaselines).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  });
});
