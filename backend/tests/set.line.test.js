'use strict';

// DEC-208, DEC-209 (D-02, P-07, P-08): the set is an energy line from a start the user's own choices give
// (taps, context) to an end chosen in music words (planDir). "רך יותר / חי יותר" shifts the rest of the line;
// the cumulative shift is capped at STEER_MAX_CUM from the planned line. Pure functions, real arithmetic.

const P = require('../app/services/set/params');
const line = require('../app/services/set/line');

describe('energy line (D-02)', () => {
  test('start is derived from the taps and the context only, and is inside [0,1]', () => {
    const calm = line.startEnergy([{ x: 0.2, y: -0.8 }], 'resting');
    const lively = line.startEnergy([{ x: 0.2, y: 0.8 }], 'running');
    expect(calm).toBeGreaterThanOrEqual(0);
    expect(lively).toBeLessThanOrEqual(1);
    expect(lively).toBeGreaterThan(calm);
    // same inputs → same start (no hidden input)
    expect(line.startEnergy([{ x: 0.2, y: -0.8 }], 'resting')).toBe(calm);
  });

  test('a running context starts higher than a resting one for the same taps', () => {
    const taps = [{ x: 0, y: 0 }];
    expect(line.startEnergy(taps, 'running')).toBeGreaterThan(line.startEnergy(taps, 'resting'));
    expect(line.startEnergy(taps, null)).toBeGreaterThan(line.startEnergy(taps, 'resting'));
  });

  test('the end follows the direction in music words', () => {
    const s = 0.5;
    expect(line.planLine(s, 'stay')).toEqual({ start: 0.5, end: 0.5, shape: 'flat' });
    expect(line.planLine(s, 'auto')).toEqual({ start: 0.5, end: 0.5, shape: 'auto' });
    const down = line.planLine(s, 'down');
    expect(down.shape).toBe('ease_down');
    expect(down.end).toBeLessThan(s);
    const up = line.planLine(s, 'up');
    expect(up.shape).toBe('ease_up');
    expect(up.end).toBeGreaterThan(s);
    expect(() => line.planLine(s, 'sideways')).toThrow();
  });

  test('the end never leaves [0,1]', () => {
    expect(line.planLine(0.98, 'up').end).toBeLessThanOrEqual(1);
    expect(line.planLine(0.02, 'down').end).toBeGreaterThanOrEqual(0);
  });

  test('energyAt walks from start to end and adds the shift, clamped', () => {
    const l = { start: 0.3, end: 0.7, shape: 'ease_up' };
    expect(line.energyAt(l, 0, 5, 0)).toBeCloseTo(0.3);
    expect(line.energyAt(l, 4, 5, 0)).toBeCloseTo(0.7);
    expect(line.energyAt(l, 2, 5, 0)).toBeCloseTo(0.5);
    expect(line.energyAt(l, 2, 5, -P.STEER_STEP)).toBeCloseTo(0.5 - P.STEER_STEP);
    expect(line.energyAt({ start: 0.99, end: 0.99, shape: 'flat' }, 0, 1, 0.5)).toBe(1);
  });

  test('a steer moves the line by STEER_STEP and stops at STEER_MAX_CUM either way', () => {
    let shift = 0;
    const steps = Math.round(P.STEER_MAX_CUM / P.STEER_STEP);
    for (let i = 0; i < steps; i += 1) {
      const r = line.applySteer(shift, 'softer');
      expect(r.ok).toBe(true);
      shift = r.shift;
    }
    expect(shift).toBeCloseTo(-P.STEER_MAX_CUM);
    expect(line.applySteer(shift, 'softer')).toEqual({ ok: false, code: 'STEER_LIMIT' });
    // the other way is still open
    const back = line.applySteer(shift, 'livelier');
    expect(back.ok).toBe(true);
    expect(back.shift).toBeCloseTo(-P.STEER_MAX_CUM + P.STEER_STEP);
  });

  test('a steer applies from the next track, or the one after it inside the late-change cutoff', () => {
    expect(line.appliesFrom(P.LATE_CHANGE_CUTOFF_S * 1000 + 1)).toBe('next');
    expect(line.appliesFrom(P.LATE_CHANGE_CUTOFF_S * 1000 - 1)).toBe('after_next');
    expect(line.appliesFrom(undefined)).toBe('next');
  });

  test('the parameters are the contract values (P-06…P-09, P-12, P-18, P-29)', () => {
    expect(P.LATE_CHANGE_CUTOFF_S).toBe(15);
    expect(P.STEER_STEP).toBe(0.08);
    expect(P.STEER_MAX_CUM).toBe(0.24);
    expect(P.OFFER_STEP).toBe(P.STEER_STEP);
    expect(P.FIT_ASK_RATE_STABLE).toBeCloseTo(1 / 3);
    expect(P.LEARN_MIN_N).toBe(3);
    expect(P.LEARN_WEIGHTS).toEqual({ plan: 0.5, steer: 1, answerAsked: 1, answerVolunteered: 0.5 });
    expect(P.PENDING_SET_TTL_S).toBe(900);
    expect(P.LEARN_RETENTION_DAYS_ADULT).toBe(365);
    expect(P.LEARN_RETENTION_DAYS_MINOR).toBe(90);
    expect(P.HR_ROW_RETENTION_DAYS).toBe(30);
  });
});
