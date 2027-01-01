'use strict';

// Wave-4 W4-D05 — the band-transition trigger stops flapping at the cuts.
//
// W4-001 replaced D11's ±10/±25 bpm gates with a BAND trigger, which was the right key
// (the shadow buffer is keyed `bio:<band>:<activity>`) but a symmetric one: any crossing
// of a cut fired, in either direction, as long as it beat the 3 bpm sensor noise floor.
// Reflection #1 measured the consequence on the REAL exported predicate — 88→93 true,
// 93→88 true, 87→92 true, 92→87 true, 119→122 true, 122→119 true — so an ordinary resting
// oscillation across the 90 cut re-served the buffer on every 5-minute watch ping, where
// the retired ±25 bpm gate produced none.
//
// The fix is a Schmitt trigger: asymmetric enter/exit cuts, latched to the band actually
// being SERVED. Fast attack (entering a higher band is unmargined beyond the noise floor,
// so a real activation is never delayed), slow release (falling back demands clearing the
// cut by HR_BAND_RELEASE_MARGIN). Both halves are needed: the margin alone does nothing on
// the watch lane, because `stableHR` tracks every ping and so every oscillation looks like
// a fresh crossing. W4-009 replaces the whole mechanism with taxonomy-state transitions.

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

// W4-003: handleBiometricReading fire-and-forgets a D10 persistence attempt against
// BiometricLog. This suite is pure trigger-logic under test with no real Mongo connection
// and a non-ObjectId fixture userId — mocked so that attempt is a harmless no-op instead of
// a noisy cast-error console.error on every reading.
jest.mock('../app/models/BiometricLog', () => ({
  exists:     jest.fn().mockResolvedValue(false),
  insertMany: jest.fn().mockResolvedValue({ acknowledged: true, insertedCount: 1, insertedIds: {}, mongoose: { validationErrors: [] } }),
}));

const {
  _shouldRecalibrate, _debounceMap, _resetDebounceState, handleBiometricReading,
  HR_NOISE_FLOOR, HR_BAND_RELEASE_MARGIN, RECAL_HYSTERESIS_FLAG,
} = require('../app/sockets/biometricHandler');
const { bandFromHeartRate, BAND_LOWER_CUT } = require('../app/services/moodDescriptors');
const { MAX_AGE_MS, FUTURE_TOLERANCE_MS } = require('../app/agents/runtime/ingestion/anomalyFilter');
const { pinWallClock } = require('./helpers/fixtureClock');

// The ping fixture's fixed timeline: 5-minute watch pings from 08:00Z, the longest series ten of
// them (45 minutes), all inside one hour.
const PING_START_MS = Date.UTC(2026, 7, 19, 8);
const PING_INTERVAL_MS = 5 * 60_000;
const PING_WINDOW_MS = 60 * 60_000;
// The wall clock every test here runs on: the end of that hour, pinned in beforeEach. The S6 gate
// judges each ping against Date.now(), so on the machine's clock these pings go stale on
// 2026-11-17T08:00Z (see tests/helpers/fixtureClock.js).
const FIXTURE_WALL_CLOCK = PING_START_MS + PING_WINDOW_MS;

const call = (prevHR, nextHR, activityChanged = false) =>
  _shouldRecalibrate({ prevHR, nextHR, activityChanged });

const makeSocket = (id) => ({ id, emit: jest.fn(), data: { user: { _id: 'u-d05' } } });

// Drives the watch lane the way integrationsController.watchHrIngest does, and records every ping
// that moved the served-band latch. DEC-208 / R-02: a reading is acked and persisted and nothing else,
// so the latch never moves and the socket hears nothing but the ack. `fired.emitted` lists every
// event other than biometric_ack the series made the socket emit.
function pingSeries(socketId, hrs, { activity } = {}) {
  const socket = makeSocket(socketId);
  const fired = [];
  Object.defineProperty(fired, 'emitted', {
    get: () => socket.emit.mock.calls.map(([event]) => event).filter((event) => event !== 'biometric_ack'),
  });
  hrs.forEach((hr, i) => {
    const before = _debounceMap.get(socket.id)?.servedHR ?? null;
    handleBiometricReading(socket, 'garmin', {
      heartRate: hr,
      activityType: activity,
      // The real adapter builds recordedAt from this, and isValidReading rejects an
      // unparseable one — 5 minutes apart, the way the watch lane actually pings.
      startTimeLocal: new Date(PING_START_MS + i * PING_INTERVAL_MS).toISOString(),
    }, { immediate: true });
    const state = _debounceMap.get(socket.id);
    expect(state).toBeDefined();  // a rejected reading would silently read as "no flap"
    if (state.servedHR !== before) fired.push(hr);
  });
  return fired;
}

beforeEach(() => {
  pinWallClock(FIXTURE_WALL_CLOCK);
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env[RECAL_HYSTERESIS_FLAG];
  _resetDebounceState(); // W4-D06: releases armed 60 s timers, then clears
});

// ── The ping fixture runs on its own clock ────────────────────────────────────

describe('W4-D05 — the ping fixture runs on its own clock, inside the S6 window', () => {
  it('every test here runs on the fixture\'s clock, never the machine\'s', () => {
    // Without this, the pings below aged past the anomaly filter's 90-day floor on 2026-11-17 and
    // every latch test read a refused reading as "the trigger did not fire".
    expect(Date.now()).toBe(FIXTURE_WALL_CLOCK);
    // The first ping is younger than the floor, and the last one the window allows is not "future".
    expect(PING_START_MS).toBeGreaterThan(FIXTURE_WALL_CLOCK - MAX_AGE_MS);
    expect(PING_START_MS + PING_WINDOW_MS).toBeLessThanOrEqual(FIXTURE_WALL_CLOCK + FUTURE_TOLERANCE_MS);
  });

  it('so every ping a series sends reaches the trigger: the filter refuses none of them', () => {
    // `expect(state).toBeDefined()` in pingSeries cannot see this: the state exists whether or not
    // the reading was refused.
    pingSeries('d05-clock', [88, 93, 88, 93, 88, 93, 88, 93, 88, 93]);
    const { filterState } = _debounceMap.get('d05-clock');
    expect(filterState.sampleCount).toBe(10);
    expect(filterState.rejectedCount).toBe(0);
  });
});

// ── The cuts have ONE definition ──────────────────────────────────────────────
// D11's lesson was that a trigger keyed on anything but the cut disagrees with the buffer.
// A release margin measured against a second, hand-copied 90/120 would re-open exactly that.

describe('W4-D05 — the band cuts are defined once and the trigger reads them', () => {
  it('exports the lower cut of every band above resting', () => {
    expect(BAND_LOWER_CUT).toEqual({ resting: null, active: 90, peak: 120 });
    expect(Object.isFrozen(BAND_LOWER_CUT)).toBe(true);
  });

  it('bandFromHeartRate agrees with the cut table across the whole physiological range', () => {
    for (let hr = 30; hr <= 220; hr += 1) {
      const expected = hr < BAND_LOWER_CUT.active ? 'resting'
        : hr < BAND_LOWER_CUT.peak ? 'active' : 'peak';
      expect(bandFromHeartRate(hr)).toBe(expected);
    }
  });
});

// ── The margin ────────────────────────────────────────────────────────────────

describe('W4-D05 — the release margin is asymmetric by construction', () => {
  it('is strictly wider than the sensor noise floor, or there is no asymmetry at all', () => {
    expect(HR_BAND_RELEASE_MARGIN).toBeGreaterThan(HR_NOISE_FLOOR);
  });

  it('covers the oscillation amplitudes reflection #1 actually measured (3-5 bpm)', () => {
    expect(HR_BAND_RELEASE_MARGIN).toBeGreaterThan(5);
  });
});

// ── Attack: a real activation is never delayed ────────────────────────────────

describe('W4-D05 — entering a higher band stays fast (attack is unmargined)', () => {
  it('still fires on the crossings W4-001 promised, including the DoD 115→121 case', () => {
    expect(call(115, 121)).toBe(true);  // the reflection's own genuine-crossing pin
    expect(call(115, 125)).toBe(true);
    expect(call(100, 120)).toBe(true);  // lands exactly ON the cut
    expect(call(85, 95)).toBe(true);
  });

  it('keeps the noise floor on the way up, so 1-2 bpm across a cut is still not a crossing', () => {
    expect(call(119, 120)).toBe(false);
    expect(call(89, 91)).toBe(false);
  });

  it('never fires inside one band, however large the jump', () => {
    expect(call(60, 85)).toBe(false);
    expect(call(95, 119)).toBe(false);
    expect(call(130, 190)).toBe(false);
  });
});

// ── Release: falling back demands clearing the cut ────────────────────────────

describe('W4-D05 — leaving a band downward requires clearing its cut by the margin', () => {
  it('refuses every downward flap reflection #1 measured as firing', () => {
    expect(call(93, 88)).toBe(false);    // was true — the 90-cut resting oscillation
    expect(call(92, 87)).toBe(false);    // was true
    expect(call(122, 119)).toBe(false);  // was true — the 120-cut case
  });

  it('holds the band right up to the release threshold, then lets go', () => {
    const floor = BAND_LOWER_CUT.active - HR_BAND_RELEASE_MARGIN; // 84
    expect(call(93, floor)).toBe(false);      // exactly at the threshold — still active
    expect(call(93, floor - 1)).toBe(true);   // one bpm past it — genuinely resting
  });

  it('releases peak the same way, from the peak cut', () => {
    const floor = BAND_LOWER_CUT.peak - HR_BAND_RELEASE_MARGIN; // 114
    expect(call(121, floor)).toBe(false);
    expect(call(121, floor - 1)).toBe(true);
  });

  it('a real recovery from a workout still drops the band immediately', () => {
    expect(call(165, 110)).toBe(true);  // peak → active
    expect(call(165, 70)).toBe(true);   // peak → resting, two levels at once
    expect(call(110, 62)).toBe(true);   // active → resting
  });
});

// ── Unchanged contract ────────────────────────────────────────────────────────

describe('W4-D05 — the rest of the trigger contract is untouched', () => {
  it('an activity change always fires, whatever the HR did', () => {
    expect(call(100, 100, true)).toBe(true);
    expect(call(60, 61, true)).toBe(true);
    expect(call(93, 88, true)).toBe(true);  // even a suppressed release
  });

  it('is total: a missing or unusable heart rate never throws', () => {
    expect(call(null, 120)).toBe(true);
    expect(call(120, null)).toBe(false);
    expect(call(null, null)).toBe(false);
    expect(call(undefined, 95)).toBe(true);
    expect(call(NaN, 95)).toBe(true);
    expect(call(95, NaN)).toBe(false);
    expect(call(Infinity, 95)).toBe(true);
    expect(call(95, Infinity)).toBe(false);
    expect(call(0, 95)).toBe(true);
    expect(call(95, -5)).toBe(false);
  });
});

// ── The latch: the watch lane compares against the band it is SERVING ─────────

// DEC-208 / R-02 (2026-12-17): the heart rate never shapes a set, so the served-band recalibration this
// block bounded is deleted. Its guarantee is now total: no oscillation, crossing or climb serves anything.
describe('W4-D05 — the immediate lane serves nothing on any heart-rate pattern (DEC-208)', () => {
  it('an 88↔93 resting oscillation costs zero recalibrations, the baseline included', () => {
    const fired = pingSeries('d05-osc', [88, 93, 88, 93, 88, 93, 88, 93, 88, 93]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('the same oscillation at the 120 cut serves nothing either', () => {
    const fired = pingSeries('d05-osc-peak', [119, 122, 119, 122, 119, 122]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('bounds the wide oscillation the plain margin cannot catch (114↔121)', () => {
    // Without the latch this alternates: 114 releases peak, 121 re-enters it, forever.
    const fired = pingSeries('d05-osc-wide', [121, 114, 121, 114, 121, 114]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('a genuine band change (resting to peak and back) serves nothing', () => {
    const fired = pingSeries('d05-real', [88, 93, 88, 130, 128, 70]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('a sustained climb through every band serves nothing', () => {
    const fired = pingSeries('d05-ramp', [70, 80, 95, 110, 125, 150]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('every ping was still acked: the series reached the handler', () => {
    const socket = makeSocket('d05-acked');
    [70, 95, 125].forEach((hr, i) => handleBiometricReading(socket, 'garmin', {
      heartRate: hr, startTimeLocal: new Date(PING_START_MS + i * PING_INTERVAL_MS).toISOString(),
    }, { immediate: true }));
    expect(socket.emit.mock.calls.map(([event]) => event)).toEqual(['biometric_ack', 'biometric_ack', 'biometric_ack']);
  });
});

// ── S11 kill-switch ───────────────────────────────────────────────────────────

describe('W4-D05 — WAVE4_RECAL_STATE_TRIGGER_DISABLED restores W4-001 behaviour', () => {
  it('names the flag §0.4 S11 reserved', () => {
    expect(RECAL_HYSTERESIS_FLAG).toBe('WAVE4_RECAL_STATE_TRIGGER_DISABLED');
  });

  it('brings back the symmetric noise-floor release', () => {
    process.env[RECAL_HYSTERESIS_FLAG] = 'true';
    expect(call(93, 88)).toBe(true);      // W4-001: |Δ|=5 ≥ noise floor → fires
    expect(call(122, 119)).toBe(true);    // W4-001: |Δ|=3 ≥ noise floor → fires
    expect(call(93, 91)).toBe(false);     // W4-001: |Δ|=2 < noise floor → still suppressed
  });

  it('cannot bring back a heart-rate serve on the immediate lane (DEC-208): the flap is gone with the serve', () => {
    process.env[RECAL_HYSTERESIS_FLAG] = 'true';
    const fired = pingSeries('d05-flag-osc', [88, 93, 88, 93, 88, 93]);
    expect(fired).toEqual([]);
    expect(fired.emitted).toEqual([]);
  });

  it('leaves the attack side identical either way', () => {
    const attack = [[115, 121], [115, 125], [100, 120], [85, 95], [119, 120], [89, 91]];
    const withFix = attack.map(([a, b]) => call(a, b));
    process.env[RECAL_HYSTERESIS_FLAG] = 'true';
    expect(attack.map(([a, b]) => call(a, b))).toEqual(withFix);
  });

  it('is a kill-switch, so it answers to the values an operator would actually type', () => {
    for (const v of ['true', '1', 'yes', 'on', 'TRUE']) {
      process.env[RECAL_HYSTERESIS_FLAG] = v;
      expect(call(93, 88)).toBe(true);
    }
    for (const v of ['', 'false', '0']) {
      process.env[RECAL_HYSTERESIS_FLAG] = v;
      expect(call(93, 88)).toBe(false);
    }
  });
});
