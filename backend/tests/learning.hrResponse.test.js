'use strict';

// BE-583 T2 · hrResponse: did the body follow the set's chosen direction? Pure: no clock, no store, no network.
// One track's in-process window of heart-rate samples → a follow value in [-1, 1] (+1 the heart rate moved the
// way the user chose at HR_SLOPE_REF bpm/min or more, -1 the other way), or null when the track tells nothing:
// a direction other than down/up, a context other than none/resting, fewer than HR_LEARN_MIN_SAMPLES samples or
// a span under HR_LEARN_MIN_SPAN_S. A set's value is the mean of its tracks' follows, only from
// HR_LEARN_MIN_TRACKS tracks on. Skips and their cause are never an input (DEC-213; owner B1, 2026-12-22).

const P = require('../app/services/set/params');
const hr = require('../app/services/learning/hrResponse');

const T0 = 1_000_000;
// n samples, evenly spaced over spanS seconds, on a straight line from bpm0 at slope bpm per minute
function ramp({ n = 8, spanS = 120, bpm0 = 80, slope = 0 }) {
  return Array.from({ length: n }, (_, i) => {
    const s = (spanS * i) / (n - 1);
    return { bpm: bpm0 + (slope * s) / 60, at: T0 + s * 1000 };
  });
}

describe('parameters (OPEN placeholders, owner 2026-12-22)', () => {
  test('values', () => {
    expect(P.HR_LEARN_MIN_SAMPLES).toBe(6);
    expect(P.HR_LEARN_MIN_SPAN_S).toBe(60);
    expect(P.HR_LEARN_MIN_TRACKS).toBe(3);
    expect(P.HR_SLOPE_REF).toBe(2);
    // BE-588: the follow divides by it, so whatever value is ruled must stay positive
    expect(P.HR_SLOPE_REF).toBeGreaterThan(0);
    expect(P.HR_LEARN_OPEN_LAG_S).toBe(30);
    expect(P.LEARN_HR_BIAS_MAX).toBe(0.06);
    expect(P.HR_LEARN_DIRS).toEqual(['down', 'up']);
    expect(P.HR_LEARN_CONTEXTS).toEqual([null, 'resting']);
    expect(Object.isFrozen(P.HR_LEARN_DIRS) && Object.isFrozen(P.HR_LEARN_CONTEXTS)).toBe(true);
  });
});

describe('admits', () => {
  test.each([
    ['down', null, true], ['up', null, true], ['down', 'resting', true], ['up', 'resting', true],
    ['auto', null, false], ['steady', null, false], [undefined, null, false],
    ['down', 'walking', false], ['up', 'running', false], ['down', 'workout', false], ['down', 'commuting', false],
  ])('dir %p context %p → %p', (dir, contextKey, ok) => {
    expect(hr.admits({ dir, contextKey })).toBe(ok);
  });
});

describe('trackFollow', () => {
  test('a heart rate falling at HR_SLOPE_REF bpm/min under "down" follows fully (+1); rising, -1', () => {
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: ramp({ slope: -P.HR_SLOPE_REF }) })).toBe(1);
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: ramp({ slope: P.HR_SLOPE_REF }) })).toBe(-1);
  });

  test('"up" is the mirror', () => {
    expect(hr.trackFollow({ dir: 'up', contextKey: 'resting', samples: ramp({ slope: P.HR_SLOPE_REF }) })).toBe(1);
    expect(hr.trackFollow({ dir: 'up', contextKey: 'resting', samples: ramp({ slope: -P.HR_SLOPE_REF }) })).toBe(-1);
  });

  test('proportional below the reference, capped at ±1 above it, 0 when flat', () => {
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: ramp({ slope: -1 }) })).toBe(0.5);
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: ramp({ slope: -9 }) })).toBe(1);
    expect(hr.trackFollow({ dir: 'up', contextKey: null, samples: ramp({ slope: 0 }) })).toBe(0);
  });

  test('the slope is least squares over time, whatever the order the samples arrive in', () => {
    const s = ramp({ slope: -1 });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: [...s].reverse() })).toBe(0.5);
    // ISO times read the same as ms
    const iso = s.map((x) => ({ bpm: x.bpm, at: new Date(x.at).toISOString() }));
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: iso })).toBe(0.5);
  });

  test('too few samples or too short a span tells nothing', () => {
    const few = ramp({ n: P.HR_LEARN_MIN_SAMPLES - 1, slope: -2 });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: few })).toBeNull();
    const enough = ramp({ n: P.HR_LEARN_MIN_SAMPLES, slope: -2 });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: enough })).toBe(1);
    const short = ramp({ spanS: P.HR_LEARN_MIN_SPAN_S - 1, slope: -2 });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: short })).toBeNull();
    const just = ramp({ spanS: P.HR_LEARN_MIN_SPAN_S, slope: -2 });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: just })).toBe(1);
  });

  test('a sample that is not a finite bpm in 30..230 with a readable time does not count', () => {
    const s = ramp({ n: P.HR_LEARN_MIN_SAMPLES, slope: -2 });
    const junk = [{ bpm: 'x', at: T0 }, { bpm: 400, at: T0 + 5 }, { bpm: 20, at: T0 + 6 }, { bpm: 80, at: 'nope' }, null, { bpm: NaN, at: T0 }];
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: [...s, ...junk] })).toBe(1);
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: [...s.slice(1), ...junk] })).toBeNull();
  });

  test('a direction or a context it does not learn tells nothing, even with a clean ramp', () => {
    expect(hr.trackFollow({ dir: 'auto', contextKey: null, samples: ramp({ slope: -2 }) })).toBeNull();
    expect(hr.trackFollow({ dir: 'down', contextKey: 'running', samples: ramp({ slope: -2 }) })).toBeNull();
  });

  test('no input but direction, context and samples: skips and their cause are not parameters', () => {
    const s = ramp({ slope: -1 });
    const base = hr.trackFollow({ dir: 'down', contextKey: null, samples: s });
    expect(hr.trackFollow({ dir: 'down', contextKey: null, samples: s, skipped: true, cause: 'not_my_style' })).toBe(base);
    expect(hr.trackFollow.length).toBe(1);
  });
});

describe('setValue', () => {
  test('the mean of the tracks, only from HR_LEARN_MIN_TRACKS tracks on', () => {
    expect(hr.setValue({ sum: 1.5, n: P.HR_LEARN_MIN_TRACKS - 1 })).toBeNull();
    expect(hr.setValue({ sum: 1.5, n: 3 })).toBe(0.5);
    expect(hr.setValue({ sum: -2.4, n: 4 })).toBe(-0.6);
  });

  test('an unreadable fold is null, and a mean outside [-1, 1] is clamped', () => {
    expect(hr.setValue(null)).toBeNull();
    expect(hr.setValue({ sum: 'x', n: 3 })).toBeNull();
    expect(hr.setValue({ sum: 1, n: 3.5 })).toBeNull();
    expect(hr.setValue({ sum: 9, n: 3 })).toBe(1);
  });

  test('add folds one track into {sum, n}; a null follow leaves it as it was', () => {
    expect(hr.add(undefined, 0.5)).toEqual({ sum: 0.5, n: 1 });
    expect(hr.add({ sum: 0.5, n: 1 }, -0.25)).toEqual({ sum: 0.25, n: 2 });
    expect(hr.add({ sum: 0.5, n: 1 }, null)).toEqual({ sum: 0.5, n: 1 });
  });
});
