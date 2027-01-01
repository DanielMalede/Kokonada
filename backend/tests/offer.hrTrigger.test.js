'use strict';

// P-10 HR_TRIGGER: a one-sided CUSUM each way on bpm against the set's own rolling median, counted only from
// `settled` samples. Pure: the state is a plain object the engine stores in Redis, so any instance can
// continue it. Tests read the constants, never literals.

const { HR_TRIGGER } = require('../app/services/offers/params');
const { emptyTrigger, stepTrigger } = require('../app/services/offers/hrTrigger');

const feed = (state, bpms, settled = true) => {
  let s = state;
  const fired = [];
  for (const bpm of bpms) {
    const out = stepTrigger(s, { bpm, settled });
    s = out.state;
    if (out.fired) fired.push(out.fired);
  }
  return { state: s, fired };
};

const flat = (bpm, n) => Array.from({ length: n }, () => bpm);

describe('hrTrigger (P-10 CUSUM)', () => {
  test('a flat heart rate never fires', () => {
    const { fired } = feed(emptyTrigger(), flat(70, 200));
    expect(fired).toEqual([]);
  });

  test('noise within k around the median never fires', () => {
    const k = HR_TRIGGER.k;
    const bpms = Array.from({ length: 300 }, (_, i) => 70 + (i % 2 === 0 ? k - 0.5 : -(k - 0.5)));
    expect(feed(emptyTrigger(), bpms).fired).toEqual([]);
  });

  test('a sustained rise fires "up" once, then the sums reset', () => {
    const warm = feed(emptyTrigger(), flat(70, HR_TRIGGER.minSamples));
    const jump = HR_TRIGGER.k + 10;
    const { fired, state } = feed(warm.state, flat(70 + jump, 3));
    expect(fired).toEqual(['up']);
    expect(state.sUp).toBe(0);
    expect(state.sDown).toBe(0);
  });

  test('a sustained fall fires "down"', () => {
    const warm = feed(emptyTrigger(), flat(80, HR_TRIGGER.minSamples));
    const { fired } = feed(warm.state, flat(80 - (HR_TRIGGER.k + 10), 3));
    expect(fired).toEqual(['down']);
  });

  test('it never fires before minSamples settled samples', () => {
    const { fired } = feed(emptyTrigger(), [70, 140, 140, 140].slice(0, Math.min(4, HR_TRIGGER.minSamples)));
    expect(fired).toEqual([]);
  });

  test('an unsettled sample resets the trigger (counting starts again from settled)', () => {
    const warm = feed(emptyTrigger(), flat(70, HR_TRIGGER.minSamples));
    const half = feed(warm.state, [70 + HR_TRIGGER.k + 10]);
    expect(half.state.sUp).toBeGreaterThan(0);
    const reset = stepTrigger(half.state, { bpm: 75, settled: false }).state;
    expect(reset).toEqual(emptyTrigger());
  });

  test('the window is bounded and holds no more than HR_TRIGGER.window samples', () => {
    const { state } = feed(emptyTrigger(), flat(70, HR_TRIGGER.window * 3));
    expect(state.win.length).toBe(HR_TRIGGER.window);
  });

  test('a non-finite or out-of-range bpm is ignored', () => {
    const warm = feed(emptyTrigger(), flat(70, HR_TRIGGER.minSamples)).state;
    for (const bpm of [NaN, Infinity, -5, 0, 400, '90', null]) {
      const out = stepTrigger(warm, { bpm, settled: true });
      expect(out.fired).toBeNull();
      expect(out.state).toEqual(warm);
    }
  });
});
