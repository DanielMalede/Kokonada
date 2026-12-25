// T-15 reduced motion, T-16 motion values, T-11 splash timing.
import fs from 'node:fs';
import path from 'node:path';
import { PEBBLE } from '../../tokens/pebble.generated';
import { breathScale as inkBreath } from '../../ink/pebbleModel';
import { resolveEnv } from '../../theme/PGProvider';
import { EASE, motionPlan, toastMs } from '../motion';
import { createSplashController, splashHideAfterMs, type SplashScheduler } from '../splash';

const M = PEBBLE.motion;

describe('T-16 motion values', () => {
  const plan = motionPlan(false);
  it('press is 100 ms at scale 0.98 (OPEN-2)', () => {
    expect(plan.press).toEqual({ durationMs: M.press.durationMs, scale: M.press.scale, easing: EASE });
    expect(plan.press.durationMs).toBe(100);
    expect(plan.press.scale).toBe(0.98);
  });
  it('the sheet rises in the prototype\'s .38 s (:80) and falls with the contract duration, on the same curve', () => {
    expect(plan.sheet).toEqual({ riseMs: 380, fallMs: M.sheet.fallMs, easing: M.sheet.easing });
    expect(plan.sheet.easing).toEqual([0.2, 0.8, 0.2, 1]);
    expect(plan.sheet.fallMs).toBe(240);
  });
  it('the dialog pops in 300 ms from scale 0.97, 8 dp down (:96)', () => {
    expect(plan.dialog).toEqual({ popMs: M.dialog.popMs, fromScale: M.dialog.fromScale, fromTranslateYDp: 8, easing: M.dialog.easing });
  });
  it('a screen enters in .45 s from 10 dp down, on the prototype\'s curve (:89, :93)', () => {
    expect(plan.enter).toEqual({ durationMs: 450, fromTranslateYDp: 10, easing: [0.2, 0.8, 0.2, 1] });
  });
  it('the scrim fades and the toast pops in .3 s (:79, :84), a row colours in .2 s (:117), a step dot grows in .2 s (:151)', () => {
    expect([plan.scrimFadeMs, plan.toastPopMs, plan.rowPressMs, plan.stepDotMs]).toEqual([300, 300, 200, 200]);
    expect(plan.popFrom).toEqual({ translateYDp: 8, scale: 0.97 });
  });
  it('the skeleton\'s light, the pulse and the late fade carry the prototype\'s numbers (:102, :573)', () => {
    expect(plan.skeletonMs).toBe(1600);
    expect(plan.pulse).toEqual({ durationMs: 1200, stepMs: 100 });
    expect(plan.lateFade).toEqual({ delayMs: 450, durationMs: 350 });
  });
  it('a toast stays 4 s, longer when it is long (:368)', () => {
    expect(toastMs('נשמר.')).toBe(4000);
    expect(toastMs('א'.repeat(84))).toBe(6000);
  });
  it('the pebble breath is 6 s, from 1 up to 1.02 and back (docs/build-plan/prototype.html, strip 09): the ink\'s own, one breath in the app', () => {
    expect(M.pebbleBreath.periodMs).toBe(6000);
    expect(M.pebbleBreath.scaleAmplitude).toBe(0.02);
    let lo = 2;
    let hi = 0;
    for (let t = 0; t <= M.pebbleBreath.periodMs; t += 10) {
      const s = inkBreath(t / 1000);
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
    expect(hi).toBeCloseTo(1 + M.pebbleBreath.scaleAmplitude, 3);
    expect(lo).toBeCloseTo(1, 3);
  });
  it('the breath repeats every period', () => {
    expect(inkBreath(1.234)).toBeCloseTo(inkBreath(1.234 + M.pebbleBreath.periodMs / 1000), 9);
  });
  it('the breath inhales over its inhale fraction of the period', () => {
    const peak = M.pebbleBreath.periodMs * M.pebbleBreath.inhaleFraction;
    expect(inkBreath(peak / 1000)).toBeCloseTo(1 + M.pebbleBreath.scaleAmplitude, 3);
    expect(inkBreath(0)).toBeCloseTo(1, 3);
  });
  it('the breath has no link to heart rate: one time input, and nothing about heart in the module', () => {
    expect(inkBreath.length).toBe(1);
    const breath = fs.readFileSync(path.join(__dirname, '../../ink/pebbleModel.ts'), 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
    expect(breath).not.toMatch(/heart|bpm|\bhr\b|hrv|biometric/i);
    const src = fs.readFileSync(path.join(__dirname, '../motion.ts'), 'utf8');
    expect(src).not.toMatch(/heart|bpm|\bhr\b|hrv|biometric/i);
    expect(M.pebbleBreath.tiedToHeartRate).toBe(false);
  });
  it('the pebble glides between screens in 600 ms and a state change takes 200 ms', () => {
    expect(plan.pebbleGlideMs).toBe(PEBBLE.layout.pebblePlacement.glideMs);
    expect(plan.stateChangeMs).toBe(M.stateChange);
  });
});

describe('the battery saver (:398, :403, :585)', () => {
  it('slows the field and drops its bloom, and leaves every shared motion as it is', () => {
    const env = { theme: 'night', direction: 'rtl', reducedMotion: false, fontScale: 1, widthDp: 390, blur: true } as const;
    expect(resolveEnv({ ...env, lowPower: true }).motion).toEqual(resolveEnv({ ...env, lowPower: false }).motion);
  });
});

describe('T-15 reduced motion', () => {
  const plan = motionPlan(true);
  it('no press scale and no press duration', () => {
    expect(plan.press.scale).toBe(1);
    expect(plan.press.durationMs).toBe(0);
  });
  it('the field is frozen on one frame and the breath is stopped', () => {
    expect(plan.fieldFrozen).toBe(true);
    expect(plan.breathRunning).toBe(false);
  });
  it('a screen transition is a 200 ms crossfade', () => {
    expect(plan.screenTransition).toEqual({ kind: 'crossfade', durationMs: M.reducedMotion.screenTransition.durationMs });
    expect(plan.screenTransition.durationMs).toBe(200);
  });
  it('sheets, dialogs, toasts and the scrim do not animate', () => {
    expect(plan.sheet.riseMs).toBe(0);
    expect(plan.sheet.fallMs).toBe(0);
    expect(plan.dialog.popMs).toBe(0);
    expect(plan.dialog.fromScale).toBe(1);
    expect(plan.scrimFadeMs).toBe(0);
    expect(plan.toastPopMs).toBe(0);
    expect(plan.pebbleGlideMs).toBe(0);
    expect(plan.toggleSlideMs).toBe(0);
    expect(plan.popFrom).toEqual({ translateYDp: 0, scale: 1 });
  });
  it('a loading card holds still, and nothing arrives late or takes its leave', () => {
    expect([plan.skeletonMs, plan.pulse, plan.lateFade, plan.leaveMs]).toEqual([0, { durationMs: 0, stepMs: 0 }, { delayMs: 0, durationMs: 0 }, 0]);
  });
  it('the touch bloom is a plain colour transition', () => {
    expect(plan.touchBloom).toBe('plain-colour');
  });
  it('nothing in the reduced plan runs longer than the crossfade', () => {
    const durations = [plan.press.durationMs, plan.sheet.riseMs, plan.sheet.fallMs, plan.dialog.popMs, plan.scrimFadeMs, plan.toastPopMs, plan.pebbleGlideMs, plan.toggleSlideMs, plan.stateChangeMs, plan.rowPressMs, plan.stepDotMs, plan.leaveMs, plan.skeletonMs, plan.pulse.durationMs, plan.pulse.stepMs, plan.lateFade.durationMs, plan.lateFade.delayMs];
    for (const d of durations) expect(d).toBeLessThanOrEqual(plan.screenTransition.durationMs);
  });
});

describe('T-11 splash timing (a fake clock)', () => {
  const { minMs, maxMs } = M.splash;

  function fakeClock() {
    let now = 0;
    const timers: Array<{ at: number; fn: () => void; live: boolean }> = [];
    const scheduler: SplashScheduler = {
      now: () => now,
      after(ms, fn) {
        const timer = { at: now + ms, fn, live: true };
        timers.push(timer);
        return () => { timer.live = false; };
      },
    };
    const advanceTo = (t: number) => {
      for (;;) {
        const next = timers.filter((x) => x.live && x.at <= t).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        next.live = false;
        now = next.at;
        next.fn();
      }
      now = t;
    };
    return { scheduler, advanceTo };
  }

  it('the bounds are the owner ruling: 600 ms and 1500 ms (DEC-217, R-09)', () => {
    expect(minMs).toBe(600);
    expect(maxMs).toBe(1500);
  });

  it('ready at 0.2 s: still shown at 0.59 s, hidden at 0.6 s', () => {
    const { scheduler, advanceTo } = fakeClock();
    const hidden: number[] = [];
    const splash = createSplashController(scheduler, () => hidden.push(scheduler.now()));
    advanceTo(200);
    splash.markReady();
    advanceTo(minMs - 1);
    expect(hidden).toEqual([]);
    advanceTo(minMs);
    expect(hidden).toEqual([minMs]);
  });

  it('ready at 1.0 s: hides at 1.0 s', () => {
    const { scheduler, advanceTo } = fakeClock();
    const hidden: number[] = [];
    const splash = createSplashController(scheduler, () => hidden.push(scheduler.now()));
    advanceTo(1000);
    expect(hidden).toEqual([]);
    splash.markReady();
    expect(hidden).toEqual([1000]);
  });

  it('never ready: hides at 1.5 s', () => {
    const { scheduler, advanceTo } = fakeClock();
    const hidden: number[] = [];
    createSplashController(scheduler, () => hidden.push(scheduler.now()));
    advanceTo(maxMs - 1);
    expect(hidden).toEqual([]);
    advanceTo(maxMs + 500);
    expect(hidden).toEqual([maxMs]);
  });

  it('ready after the maximum changes nothing: hidden once, at 1.5 s', () => {
    const { scheduler, advanceTo } = fakeClock();
    const hidden: number[] = [];
    const splash = createSplashController(scheduler, () => hidden.push(scheduler.now()));
    advanceTo(2000);
    splash.markReady();
    splash.markReady();
    expect(hidden).toEqual([maxMs]);
  });

  it('is never shorter than 600 ms, never longer than 1500 ms, whenever readiness arrives', () => {
    for (let ready = 0; ready <= 2400; ready += 50) {
      const { scheduler, advanceTo } = fakeClock();
      const hidden: number[] = [];
      const splash = createSplashController(scheduler, () => hidden.push(scheduler.now()));
      advanceTo(ready);
      splash.markReady();
      advanceTo(3000);
      expect(hidden).toHaveLength(1);
      expect(hidden[0]).toBeGreaterThanOrEqual(minMs);
      expect(hidden[0]).toBeLessThanOrEqual(maxMs);
      expect(hidden[0]).toBe(Math.min(maxMs, Math.max(minMs, ready)));
    }
  });

  it('the pure rule agrees', () => {
    expect(splashHideAfterMs(200)).toBe(minMs);
    expect(splashHideAfterMs(1000)).toBe(1000);
    expect(splashHideAfterMs(null)).toBe(maxMs);
    expect(splashHideAfterMs(9999)).toBe(maxMs);
  });
});
