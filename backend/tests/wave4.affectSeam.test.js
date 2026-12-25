'use strict';

// W4-006 (seam half) — WHERE THE AFFECT ENGINE REACHES THE SERVING PATH.
//
// Everything W4-005 and W4-006's pure core built has, until this commit, computed nothing anybody
// hears: `affectEngine` was a module with no caller and `stateTaxonomy`/`wellbeingRegulator` were
// a table and a decorator nothing invoked. `targetsBuilder.buildTargets` is the ONE place biosonic
// model I/O happens, so it is the one place the affect layer can join without a second source of
// truth appearing.
//
// The shape of the seam, and why it is this shape:
//
//   peek carried posterior → updateAffect(live evidence) → translate() → regulator.apply → save
//
// The alternative the mission's wording also permits — peek a WHOLE affect blob written by the
// nightly worker and use it verbatim — was rejected on measurement, not taste: the worker has no
// live heart rate, so its axes abstain, its confidence lands under the regulator's
// MIN_REGULATION_CONFIDENCE floor, and the entire seam would be a decorative no-op that reports
// success. Read-update-write is the design that makes the state a statement about NOW, and it is
// exactly the `(state, input, opts) → {state, result}` convention `updateAffect` was written for.
//
// This suite pins the seam from both ends: that regulation genuinely happens for a strained
// listener, and that NOTHING changes for everybody else — no affect, low confidence, either kill
// switch, or any failure at all leaves the pre-wave `targets` object exactly as it was.
//
// R-04 (2026-12-17): `buildTargets` reads the listener's choices only. The seam above is gone from
// the serving path: no baselines, profile or heart rate are read, no posterior is peeked or saved,
// no regulator decorates and no explain line is attached. The pins that asserted the seam did
// something now assert, on the same inputs, that it does nothing: the target is the choices-only
// target, field for field. The pins that already asserted "nothing changes" keep their meaning.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

jest.mock('../app/models/MedicalProfile', () => ({ findOne: jest.fn() }));
jest.mock('../app/services/biosonic/baselines', () => ({ peekBaselines: jest.fn() }));
jest.mock('../app/services/biosonic/affectCache', () => {
  const actual = jest.requireActual('../app/services/biosonic/affectCache');
  return {
    ...actual,
    peekAffectState: jest.fn(async () => null),
    saveAffectState: jest.fn(async () => true),
  };
});

const MedicalProfile = require('../app/models/MedicalProfile');
const { peekBaselines } = require('../app/services/biosonic/baselines');
const affectCache = require('../app/services/biosonic/affectCache');
const { computeBaselineBlob } = require('../app/agents/runtime/physiology/baselineEngine');
const regulator = require('../app/agents/runtime/translation/wellbeingRegulator');
const { buildTargets } = require('../app/services/generation/targetsBuilder');

const KILL_SWITCHES = ['WAVE4_AFFECT_DISABLED', 'WAVE4_TRAJECTORY_DISABLED'];
const savedEnv = {};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.ENCRYPTION_KEY = 'a'.repeat(64);
  for (const k of KILL_SWITCHES) { savedEnv[k] = process.env[k]; delete process.env[k]; }
  affectCache.peekAffectState.mockResolvedValue(null);
  affectCache.saveAffectState.mockResolvedValue(true);
  MedicalProfile.findOne.mockResolvedValue(null);
  peekBaselines.mockResolvedValue(null);
});

afterEach(() => {
  for (const k of KILL_SWITCHES) {
    if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k];
  }
});

// ── a REAL baseline blob, not a hand-made one ───────────────────────────────────────────────
//
// The axes read `hourly`, `zones`, `hrvMedian/MAD`, `cosinor` and `confidence`, and a blob
// assembled by hand can satisfy a test while being a shape the engine would never see. So the
// fixture is produced by the real `computeBaselineBlob` over a synthetic history, the way
// `baselines.computeBaselines` produces it in production.

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 7, 19, 14, 0, 0); // 14:00 UTC — mid-afternoon, deliberately not a boundary

/** 21 days of a calm-bodied person: RHR ≈ 58, HRV ≈ 55, a shallow nocturnal dip. */
function personalBaselines({ days = 21, rhr = 58, hrv = 55 } = {}) {
  const hrSamples = [];
  const vitalSamples = [];
  for (let d = days; d >= 1; d--) {
    const dayStart = NOW - d * DAY;
    for (let h = 0; h < 24; h += 1) {
      const nocturnal = h >= 0 && h < 6 ? -6 : 0;
      const diurnal = 8 * Math.sin(((h - 4) / 24) * 2 * Math.PI);
      hrSamples.push({
        value: Math.round(rhr + nocturnal + Math.max(0, diurnal)),
        activity: h >= 0 && h < 6 ? 'resting' : 'unknown',
        recordedAt: new Date(dayStart + h * 3600 * 1000),
        tzOffsetMinutes: 0,
      });
    }
    vitalSamples.push({ metric: 'hrv', value: hrv, recordedAt: new Date(dayStart + 5 * 3600 * 1000), tzOffsetMinutes: 0 });
    vitalSamples.push({ metric: 'restingHeartRate', value: rhr, recordedAt: new Date(dayStart + 5 * 3600 * 1000), tzOffsetMinutes: 0 });
  }
  return computeBaselineBlob({
    hrSamples, vitalSamples, profile: { maxHeartRate: 185 }, now: NOW, tzOffsetMinutes: 0,
  });
}

const profileDoc = (over = {}) => ({
  lastNightSleep: { deep: 45, light: 200, rem: 70 },
  hrv: 52,
  bodyBattery: 70,
  dailyReadiness: 68,
  ...over,
});

/** The 13 keys §0.2.5 freezes. Every consumer in the tree pins some subset of these. */
/** What a listener with only these choices gets: translate() over the activity and mood alone. */
function choicesOnly({ activity = null, moodKey = null } = {}) {
  const { translate } = require('../app/services/biosonic/translate');
  const { resolveHourContext } = require('../app/services/generation/targetsBuilder');
  const { hourOfDay } = resolveHourContext(NOW, null);
  return {
    ...translate({ live: { activity }, baselines: {}, sleep: {}, state: {}, hourOfDay, moodKey }),
    hourOfDay, healthInputs: false, healthShaped: false,
  };
}

const SEAM_KEYS = ['stateId', 'trajectory', 'regulator', 'explain', 'explainKey', 'confidenceWord', 'telemetry'];
const expectUndecorated = (t) => { for (const k of SEAM_KEYS) expect(t[k]).toBeUndefined(); };

const LEGACY_TARGET_KEYS = [
  'bpmCenter', 'bpmWidth', 'energyFloor', 'energyCeiling', 'valenceTarget',
  'acousticnessBias', 'instrumentalBias', 'tempoBand', 'confidence',
  'activityDriven', 'activityIntensity', 'state',
];

// ── the seam does something ─────────────────────────────────────────────────────────────────

describe('the affect layer no longer reaches the serving path (R-04)', () => {
  test('a resting listener with real baselines gets no state id, trajectory, regulator or explain line', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const targets = await buildTargets({
      userId: 'u1', live: { heartRate: 60, activity: 'resting' }, now: NOW,
    });

    // Before R-04 this pinned a state id and a trajectory on the target.
    expectUndecorated(targets);
    expect(peekBaselines).not.toHaveBeenCalled();
    expect(MedicalProfile.findOne).not.toHaveBeenCalled();
  });

  test('the baselines, the profile and the reading move nothing: the target is the choices-only target', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 64, activity: 'resting' }, now: NOW });

    // Before R-04 this pinned the trajectory's endpoints inside the hard band; there is no trajectory.
    expect(t).toEqual(choicesOnly({ activity: 'resting' }));
  });

  test('regulation only ever TIGHTENS: the decorated target is never louder than translate()\'s', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc({ bodyBattery: 12, dailyReadiness: 15, hrv: 26 }));

    const regulated = await buildTargets({ userId: 'u1', live: { heartRate: 88, activity: 'resting' }, now: NOW });

    process.env.WAVE4_AFFECT_DISABLED = '1';
    const plain = await buildTargets({ userId: 'u1', live: { heartRate: 88, activity: 'resting' }, now: NOW });

    // VISION §6's "regulator, not a mirror" as an inequality over the serving path rather than a
    // property of a module nothing calls.
    expect(regulated.energyCeiling).toBeLessThanOrEqual(plain.energyCeiling);
    expect(regulated.acousticnessBias).toBeGreaterThanOrEqual(plain.acousticnessBias);
    expect(regulated.instrumentalBias).toBeGreaterThanOrEqual(plain.instrumentalBias);
    expect(regulated.bpmWidth).toBeLessThanOrEqual(plain.bpmWidth);
    // D4's structural replacement: valence is NEVER moved. The arc regulates; the mood is left
    // alone, which is the whole difference between guiding somebody and contradicting them.
    expect(regulated.valenceTarget).toBe(plain.valenceTarget);
  });

  test('a depleted, strained listener gets exactly what a rested one gets (no health input regulates a set)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc({
      bodyBattery: 8, dailyReadiness: 10, hrv: 22, lastNightSleep: { deep: 10, light: 90, rem: 20 },
    }));
    const strained = await buildTargets({ userId: 'u1', live: { heartRate: 92, activity: 'resting' }, now: NOW });

    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const rested = await buildTargets({ userId: 'u1', live: { heartRate: 58, activity: 'resting' }, now: NOW });

    // Before R-04: a regulator demand above 0 and a trajectory scaled below 1.
    expect(strained).toEqual(rested);
    expect(strained.regulator).toBeUndefined();
    expect(strained.trajectory).toBeUndefined();
  });
});

// ── the seam does NOTHING to everybody else ─────────────────────────────────────────────────

describe('§0.2.5 — the targets object stays a strict superset', () => {
  test('every legacy key survives regulation', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });

    for (const key of LEGACY_TARGET_KEYS) expect(t).toHaveProperty(key);
    expect(t.state).toMatchObject({
      recovery: expect.any(Number), stress: expect.any(Number), exertion: expect.any(Number),
    });
    expect(t.version).toBeDefined();
  });

  test('the keys the regulator does not own are byte-identical to the undecorated target', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 70, activity: 'resting' };

    const decorated = await buildTargets({ userId: 'u1', live, now: NOW });
    process.env.WAVE4_AFFECT_DISABLED = '1';
    const plain = await buildTargets({ userId: 'u1', live, now: NOW });

    // The regulator declares exactly five fields it may move. Anything else changing would be a
    // silent widening of its remit, which no amount of reading the module would catch later.
    const MAY_CHANGE = new Set(['energyFloor', 'energyCeiling', 'acousticnessBias', 'instrumentalBias', 'bpmWidth']);
    for (const key of Object.keys(plain)) {
      if (MAY_CHANGE.has(key)) continue;
      expect({ [key]: decorated[key] }).toEqual({ [key]: plain[key] });
    }
  });

  test('a user the engine cannot read gets the pre-wave target, undecorated', async () => {
    // No baselines, no profile, no reading — a cold-start user on their first generation.
    const t = await buildTargets({ userId: 'u1', live: {}, now: NOW });

    expect(t.stateId).toBeUndefined();
    expect(t.trajectory).toBeUndefined();
    expect(t.regulator).toBeUndefined();
    for (const key of LEGACY_TARGET_KEYS) expect(t).toHaveProperty(key);
  });

  // W4-011 (wiring half): the learner's bucket needs the LISTENER's hour, not the server's — D13's
  // whole complaint. `resolveHourContext` already resolves it here from the user's habitual offset,
  // so publishing it additively costs one read and means the reward and the wind-down cannot
  // disagree about what time it is. A clock reading, never a vital (§0.2.2).
  test('the listener\'s own hour is published additively, on the undecorated target too', async () => {
    const t = await buildTargets({ userId: 'u1', live: {}, now: NOW });
    expect(t.stateId).toBeUndefined();                       // genuinely undecorated
    expect(Number.isInteger(t.hourOfDay)).toBe(true);
    expect(t.hourOfDay).toBeGreaterThanOrEqual(0);
    expect(t.hourOfDay).toBeLessThan(24);
  });

  test('the published hour is the one translate() actually reasoned with: the server\'s, never the baselines\' (R-04)', async () => {
    peekBaselines.mockResolvedValue({ ...personalBaselines(), tzOffsetMinutes: 720 });
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });
    const { resolveHourContext } = require('../app/services/biosonic/affectService');
    // Before R-04 the offset declared in the baselines set the hour; the baselines are health data
    // and are no longer read, so the hour is the server's.
    expect(t.hourOfDay).toBe(resolveHourContext(NOW, null).hourOfDay);
    expect(t).toEqual(choicesOnly({ activity: 'resting' }));
  });

  test('a confident-sounding guess buys nothing — below the confidence floor there is no decoration', async () => {
    // Baselines exist but nothing else does, so every axis abstains and confidence collapses.
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(null);

    const t = await buildTargets({ userId: 'u1', live: {}, now: NOW });
    expect(t.trajectory).toBeUndefined();
  });
});

// ── S11: the two kill switches ──────────────────────────────────────────────────────────────

describe('S11 kill switches restore the previous behaviour without a revert', () => {
  test('WAVE4_AFFECT_DISABLED skips the affect layer entirely — no peek, no compute, no save', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    process.env.WAVE4_AFFECT_DISABLED = '1';

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });

    expect(t.stateId).toBeUndefined();
    expect(t.trajectory).toBeUndefined();
    expect(affectCache.peekAffectState).not.toHaveBeenCalled();
    expect(affectCache.saveAffectState).not.toHaveBeenCalled();
  });

  test('WAVE4_TRAJECTORY_DISABLED changes nothing: there is no decoration and no posterior to advance (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 70, activity: 'resting' };

    const on = await buildTargets({ userId: 'u1', live, now: NOW });
    process.env.WAVE4_TRAJECTORY_DISABLED = '1';
    const t = await buildTargets({ userId: 'u1', live, now: NOW });

    // Before R-04 the posterior kept advancing under this flag; the serving path holds none now.
    expect(t).toEqual(on);
    expectUndecorated(t);
    expect(affectCache.peekAffectState).not.toHaveBeenCalled();
    expect(affectCache.saveAffectState).not.toHaveBeenCalled();
  });

  test('both switches together are still just the pre-wave target', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    process.env.WAVE4_AFFECT_DISABLED = '1';
    process.env.WAVE4_TRAJECTORY_DISABLED = '1';

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });
    expect(t.trajectory).toBeUndefined();
  });

  test('toggling the flags per call changes nothing on the serving path (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 70, activity: 'resting' };

    process.env.WAVE4_AFFECT_DISABLED = '1';
    const off = await buildTargets({ userId: 'u1', live, now: NOW });
    delete process.env.WAVE4_AFFECT_DISABLED;
    const on = await buildTargets({ userId: 'u1', live, now: NOW });
    // Before R-04 clearing the flag brought a state id back on the next call.
    expect(on.stateId).toBeUndefined();
    expect(on).toEqual(off);
  });
});

// ── best-effort: the seam can never cost a generation ───────────────────────────────────────

describe('every new dependency is best-effort (the file\'s standing contract)', () => {
  test('a Redis-less peek degrades to a cold start, not a failure', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    affectCache.peekAffectState.mockResolvedValue(null);

    await expect(buildTargets({ userId: 'u1', live: { heartRate: 70 }, now: NOW })).resolves.toBeDefined();
  });

  test('a THROWING peek still returns targets', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    affectCache.peekAffectState.mockRejectedValue(new Error('redis down'));

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });
    for (const key of LEGACY_TARGET_KEYS) expect(t).toHaveProperty(key);
  });

  test('a REJECTING save never surfaces to the caller', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    affectCache.saveAffectState.mockRejectedValue(new Error('READONLY'));

    await expect(buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW }))
      .resolves.toBeDefined();
  });

  test('a failed affect layer returns targets untouched — not a rebuilt copy of them', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    affectCache.peekAffectState.mockRejectedValue(new Error('redis down'));

    const failed = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });

    process.env.WAVE4_AFFECT_DISABLED = '1';
    const plain = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });

    // The seam deliberately has no `if (!affect) return targets` guard — the regulator's own
    // no-op contract covers it, and a second guard proved unfalsifiable under stub-out. The
    // guarantee is therefore pinned HERE: a failed affect layer is indistinguishable from the
    // kill switch, field for field.
    expect(failed).toEqual(plain);
    expect(failed.trajectory).toBeUndefined();
  });

  test('a corrupt carried posterior does not poison the generation', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    affectCache.peekAffectState.mockResolvedValue({ alpha: 'not-a-vector', label: 'nonsense-state' });

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 70, activity: 'resting' }, now: NOW });
    for (const key of LEGACY_TARGET_KEYS) expect(t).toHaveProperty(key);
  });
});

// ── the temporal layer is genuinely temporal ────────────────────────────────────────────────

describe('the serving path carries no posterior (R-04)', () => {
  test('nothing is peeked or written back, across consecutive generations', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 70, activity: 'resting' };

    const first = await buildTargets({ userId: 'u1', live, now: NOW });
    const second = await buildTargets({ userId: 'u1', live, now: NOW + 60_000 });

    // Before R-04 the second generation advanced the saved posterior (updates 1 → 2).
    expect(affectCache.peekAffectState).not.toHaveBeenCalled();
    expect(affectCache.saveAffectState).not.toHaveBeenCalled();
    expect(second).toEqual(first);
  });

  test('no posterior is read or saved under the generating user either', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    await buildTargets({ userId: 'user-abc', live: { heartRate: 70 }, now: NOW });

    expect(affectCache.peekAffectState).not.toHaveBeenCalled();
    expect(affectCache.saveAffectState).not.toHaveBeenCalled();
  });
});

// ── D13's serving-path half: the hour is the LISTENER's, not the server's ───────────────────

describe('hour-of-day on the serving path is the server\'s; the resolver still honours a declared offset (D13, R-04)', () => {
  test('a tz offset carried by the baselines no longer moves the target: the baselines are not read', async () => {
    peekBaselines.mockResolvedValue({ ...personalBaselines(), tzOffsetMinutes: 600 });
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    process.env.WAVE4_AFFECT_DISABLED = '1';

    const east = await buildTargets({ userId: 'u1', live: { heartRate: 60, activity: 'resting' }, now: NOW });

    peekBaselines.mockResolvedValue({ ...personalBaselines(), tzOffsetMinutes: 0 });
    const utc = await buildTargets({ userId: 'u1', live: { heartRate: 60, activity: 'resting' }, now: NOW });

    // Before R-04 the +600 listener sat in the wind-down window and got a lower energy ceiling.
    expect(east).toEqual(utc);
    expect(peekBaselines).not.toHaveBeenCalled();
  });

  test('the unknown-offset fallback is the SERVER\'s offset, not zero', () => {
    const { resolveHourContext } = require('../app/services/generation/targetsBuilder');
    const { hourOfDay, tzOffsetMinutes } = resolveHourContext(NOW, {});

    // Box-independent: whatever this machine's zone is, the resolved hour must equal the hour
    // `new Date(now).getHours()` has always produced. Zero would be UTC, which coincides only on
    // a UTC box — the exact way a silent hour shift would slip through CI in one region.
    expect(hourOfDay).toBe(new Date(NOW).getHours());
    expect(tzOffsetMinutes).toBe(-new Date(NOW).getTimezoneOffset());
  });

  test('a declared offset wins over the server\'s', () => {
    const { resolveHourContext } = require('../app/services/generation/targetsBuilder');
    expect(resolveHourContext(NOW, { tzOffsetMinutes: 600 }).hourOfDay).toBe(0); // 14:00 UTC + 10 h
    expect(resolveHourContext(NOW, { tzOffsetMinutes: 0 }).hourOfDay).toBe(14);
  });

  test('a user with NO tz data keeps the server-hour behaviour, over the choices alone (R-04)', async () => {
    const blob = personalBaselines();
    delete blob.tzOffsetMinutes;
    peekBaselines.mockResolvedValue(blob);
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    process.env.WAVE4_AFFECT_DISABLED = '1';

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 60, activity: 'resting' }, now: NOW });

    const { translate } = require('../app/services/biosonic/translate');
    const expected = translate({
      live: { activity: 'resting' },
      baselines: {},
      sleep: {},
      state: {},
      hourOfDay: new Date(NOW).getHours(), // the server hour, as it has always been
      moodKey: null,
    });
    // Before R-04 translate() also read the baselines, the profile's last night and scalars and the
    // heart rate, and healthInputs and healthShaped were true. Now it reads the activity alone.
    expect(t).toEqual({ ...expected, hourOfDay: new Date(NOW).getHours(), healthInputs: false, healthShaped: false });
  });
});

// ── §0.2.2: nothing numeric about a body leaves this seam ───────────────────────────────────

describe('zero-knowledge', () => {
  test('no vital, in any field, at any depth of the emitted target', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 137, activity: 'running' }, now: NOW });

    const json = JSON.stringify(t);
    // The exact reading, the HRV and the battery are the three numbers that must never appear.
    // bpmCenter is a MUSIC tempo and is allowed — hence pinning the specific vitals rather than
    // "no three-digit number", which the tempo would trip on.
    expect(json).not.toMatch(/\b137\b/);
    expect(json).not.toMatch(/"heartRate"/);
    expect(json).not.toMatch(/"hrv"/);
    expect(json).not.toMatch(/"bodyBattery"/);
  });

  test('no regulator telemetry line is attached at all (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc({ bodyBattery: 9, dailyReadiness: 11, hrv: 21 }));

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 143, activity: 'resting' }, now: NOW });

    // Before R-04: a telemetry string of tokens and ratios. There is no regulator run to describe.
    expect(t.telemetry).toBeUndefined();
    expect(JSON.stringify(t)).not.toMatch(/\b143\b|\b21\b/);
  });
});

// ── declared mood reaches the engine ────────────────────────────────────────────────────────

describe('emotion taps are threaded through to the engine', () => {
  test('taps reach no engine on the serving path, and leave the target unchanged (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 70, activity: 'resting' };

    const without = await buildTargets({ userId: 'u1', live, now: NOW });
    const withTaps = await buildTargets({
      userId: 'u1', live, now: NOW,
      taps: [{ x: -0.8, y: -0.2 }, { x: -0.75, y: -0.25 }, { x: -0.85, y: -0.15 }],
    });

    // Before R-04 the taps moved the saved posterior's valence. The mood reaches the set through
    // the mood key and the engine prompt, not through an affect posterior here.
    expect(affectCache.saveAffectState).not.toHaveBeenCalled();
    expect(withTaps).toEqual(without);
  });

  test('both real call sites actually pass them (a parameter nobody supplies is a dead parameter)', () => {
    const fs = require('fs');
    const path = require('path');
    const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

    // Structural rather than behavioural, deliberately and with its limits acknowledged: these
    // two call sites live inside a socket handler and a fallback ladder whose own suites mock
    // `buildTargets` wholesale, so a behavioural assertion there would be asserting the mock.
    // What must not regress is that the argument is SUPPLIED — the seam above is already pinned
    // to use it, and a `taps` nobody passes would make all of that green and useless.
    // BE-732 (RA-106): the handler's calls read the taps the run froze (`runTaps`, taken once from
    // state.lastEmotionTaps), so a newer emotion_update never changes a running generation. Every
    // call passes them: one that drops `taps` fails here.
    const handler = read('app/sockets/biometricHandler.js');
    expect(handler).toMatch(/const runTaps = state\.lastEmotionTaps;/);
    const calls = handler.match(/buildTargets\(\{[^)]*\}\)/g) || [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const c of calls) expect(c).toMatch(/taps:\s*runTaps\b/);
    expect(read('app/services/generation/deterministicFallback.js')).toMatch(/buildTargets\(\{[^)]*taps[,\s}]/);
  });

  test('a malformed taps payload is survivable, not fatal', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    await expect(buildTargets({
      userId: 'u1', live: { heartRate: 70 }, now: NOW, taps: 'not-an-array',
    })).resolves.toBeDefined();
  });
});

// ── S13: the explain line is resolved where the evidence is ─────────────────────────────────

describe('the explain line is attached at the seam, not at the DTO', () => {
  test('no target carries an explain line or key, whatever was held (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 66, activity: 'resting' }, now: NOW });

    // Before R-04: the decorated state's own sentence. Nothing is decorated now.
    expect(t.explain).toBeUndefined();
    expect(t.explainKey).toBeUndefined();
    expect(t.stateId).toBeUndefined();
  });

  test('an UNDECORATED target never carries one', async () => {
    // No regulation happened, so there is no state to explain. A line here would be describing
    // something that did not take part in choosing the music.
    const t = await buildTargets({ userId: 'u1', live: {}, now: NOW });
    expect(t.explain).toBeUndefined();
  });

  test('the kill switch takes the line with it', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    process.env.WAVE4_TRAJECTORY_DISABLED = '1';

    const t = await buildTargets({ userId: 'u1', live: { heartRate: 66, activity: 'resting' }, now: NOW });
    expect(t.explain).toBeUndefined();
  });

  test('a full run and a degraded run both carry no line (R-04)', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc());
    const live = { heartRate: 66, activity: 'resting' };

    const full = await buildTargets({ userId: 'u1', live, now: NOW });
    const degraded = await buildTargets({ userId: 'u1', live: { ...live, degraded: 'mood-only' }, now: NOW });

    // Before R-04 the full run spoke and the degraded run withheld an HR-claiming line.
    expect(full.explain).toBeUndefined();
    expect(degraded.explain).toBeUndefined();
    expect(degraded).toEqual(full);
  });
});

// ── the regulator is reached with what it needs ─────────────────────────────────────────────

describe('the regulator is not reached from the serving path (R-04)', () => {
  test('the target is the undecorated choices-only target, and regulator.apply is never called', async () => {
    peekBaselines.mockResolvedValue(personalBaselines());
    MedicalProfile.findOne.mockResolvedValue(profileDoc({ bodyBattery: 15, dailyReadiness: 18, hrv: 28 }));
    const live = { heartRate: 84, activity: 'resting' };
    const apply = jest.spyOn(regulator, 'apply');

    const seam = await buildTargets({ userId: 'u1', live, now: NOW });
    apply.mockRestore();

    // Before R-04 the seam equalled regulator.apply over the real AffectState, plus the explain
    // line and the confidence word, with healthShaped true.
    expect(apply).not.toHaveBeenCalled();
    expect(seam).toEqual(choicesOnly({ activity: 'resting' }));
  });
});
