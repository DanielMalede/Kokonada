import * as fs from 'fs';
import * as path from 'path';
import type { MotionTier } from '../../../design/v2/motion/useMotionPolicy.ts';
import {
  SPLASH_DEADLINE_MS,
  createSplashHandoff,
  type HandoffScheduler,
  type SplashPort,
} from '../splashHandoff.ts';

// P12 spec §4 (QA-160, QA-121, QA-169(p), QA-010, QA-035; RA-25, RA-26, RA-27): the native splash hides after the first
// routed screen's first layout plus one frame; the library's fade at full and low, none at still; at the deadline and on a
// root error as fallbacks; at most one successful hide per native showing; the latch flips only on a resolved hide, and a
// throw retries once at the deadline; a pending hide never blocks routing; a remount that finds the splash showing again
// hides it again. The marker (hideCalledAt, hideResolvedAt, tier, reason) is local evidence only.

/** A native splash with real behaviour: it is showing until a hide resolves; a recreation shows it again. */
class FakeSplash implements SplashPort {
  showing = true;
  calls: Array<{ fade: boolean }> = [];
  successes = 0;
  /** What the next hide() does: resolve, throw synchronously, reject, or hang until released. */
  mode: 'resolve' | 'throw' | 'reject' | 'hang' = 'resolve';
  visibility: 'answer' | 'hang' | 'reject' = 'answer';
  private hung: Array<() => void> = [];
  isVisible(): Promise<boolean> {
    if (this.visibility === 'hang') return new Promise<boolean>(() => undefined);
    if (this.visibility === 'reject') return Promise.reject(new Error('no native module'));
    return Promise.resolve(this.showing);
  }
  hide(config: { fade: boolean }): Promise<void> {
    this.calls.push(config);
    const mode = this.mode;
    if (mode === 'throw') throw new Error('native hide threw');
    if (mode === 'reject') return Promise.reject(new Error('native hide rejected'));
    const done = () => {
      this.showing = false;
      this.successes += 1;
    };
    if (mode === 'hang') return new Promise<void>((resolve) => this.hung.push(() => { done(); resolve(); }));
    done();
    return Promise.resolve();
  }
  releaseHung() {
    const h = this.hung;
    this.hung = [];
    h.forEach((f) => f());
  }
  recreate() {
    this.showing = true;
  }
}

/** A clock with timers and frames the test steps by hand. */
class FakeScheduler implements HandoffScheduler {
  t = 1000;
  private timers: Array<{ at: number; fn: () => void; id: number }> = [];
  private frames: Array<() => void> = [];
  private nextId = 1;
  now() {
    return this.t;
  }
  setTimeout(fn: () => void, ms: number) {
    const id = this.nextId++;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  }
  clearTimeout(handle: unknown) {
    this.timers = this.timers.filter((x) => x.id !== handle);
  }
  requestFrame(fn: () => void) {
    this.frames.push(fn);
  }
  frame(ms = 16) {
    this.t += ms;
    const f = this.frames;
    this.frames = [];
    f.forEach((fn) => fn());
  }
  advance(ms: number) {
    const end = this.t + ms;
    for (;;) {
      const due = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      this.timers = this.timers.filter((x) => x !== due);
      this.t = due.at;
      due.fn();
    }
    this.t = end;
  }
  pendingFrames() {
    return this.frames.length;
  }
}

const settle = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

function setup(tier: MotionTier = 'full') {
  const splash = new FakeSplash();
  const clock = new FakeScheduler();
  let current = tier;
  const handoff = createSplashHandoff({ port: splash, scheduler: clock, tier: () => current });
  return { splash, clock, handoff, setTier: (t: MotionTier) => { current = t; } };
}

describe('splashHandoff', () => {
  it('QA-160: hides after the first routed layout plus one frame, with the library fade at full', async () => {
    const { splash, clock, handoff } = setup('full');
    handoff.rootMounted();
    await settle();
    expect(splash.calls).toHaveLength(0);
    handoff.firstRoutedLayout();
    expect(splash.calls).toHaveLength(0);
    expect(clock.pendingFrames()).toBe(1);
    clock.frame();
    expect(splash.calls).toEqual([{ fade: true }]);
    await settle();
    expect(splash.showing).toBe(false);
    expect(handoff.marker()).toEqual({ hideCalledAt: 1016, hideResolvedAt: 1016, tier: 'full', reason: 'routed' });
  });

  it('QA-035: the low tier keeps the fade; QA-010: the still tier hides with no fade', async () => {
    const low = setup('low');
    low.handoff.rootMounted();
    low.handoff.firstRoutedLayout();
    await settle();
    low.clock.frame();
    expect(low.splash.calls).toEqual([{ fade: true }]);
    const still = setup('still');
    still.handoff.rootMounted();
    still.handoff.firstRoutedLayout();
    await settle();
    still.clock.frame();
    expect(still.splash.calls).toEqual([{ fade: false }]);
    await settle();
    expect(still.handoff.marker()).toMatchObject({ tier: 'still', reason: 'routed' });
  });

  it('a routed layout that comes before the visibility answer still hides once the splash is known to show', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    clock.frame();
    await settle();
    clock.frame();
    expect(splash.calls).toHaveLength(1);
    await settle();
    expect(splash.successes).toBe(1);
  });

  it('slow JS: the deadline hides when no route has laid out', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    await settle();
    clock.advance(SPLASH_DEADLINE_MS - 1);
    expect(splash.calls).toHaveLength(0);
    clock.advance(1);
    expect(splash.calls).toEqual([{ fade: true }]);
    await settle();
    expect(handoff.marker()).toMatchObject({ hideCalledAt: 1000 + SPLASH_DEADLINE_MS, reason: 'deadline' });
    expect(splash.showing).toBe(false);
  });

  it('the deadline fires even when the visibility answer never comes', async () => {
    const { splash, clock, handoff } = setup();
    splash.visibility = 'hang';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    clock.frame();
    expect(splash.calls).toHaveLength(0);
    clock.advance(SPLASH_DEADLINE_MS);
    expect(splash.calls).toHaveLength(1);
    await settle();
    expect(splash.showing).toBe(false);
  });

  it('a visibility query that fails is read as showing (hiding a hidden splash is harmless; a stuck one is not)', async () => {
    const { splash, clock, handoff } = setup();
    splash.visibility = 'reject';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    expect(splash.calls).toHaveLength(1);
  });

  it('QA-121: a root error hides at once, before the fallback renders, and the deadline then does nothing', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.rootError();
    expect(splash.calls).toHaveLength(1);
    await settle();
    expect(handoff.marker()).toMatchObject({ reason: 'rootError' });
    clock.advance(SPLASH_DEADLINE_MS * 2);
    handoff.firstRoutedLayout();
    clock.frame();
    expect(splash.calls).toHaveLength(1);
  });

  it('at most one successful hide per showing: a second routed layout, a root error and the deadline add nothing', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    await settle();
    handoff.firstRoutedLayout();
    clock.frame();
    handoff.rootError();
    clock.advance(SPLASH_DEADLINE_MS * 2);
    await settle();
    expect(splash.calls).toHaveLength(1);
    expect(splash.successes).toBe(1);
  });

  it('RA-26: a hide that throws leaves the latch open and retries once at the deadline, then never again', async () => {
    const { splash, clock, handoff } = setup();
    splash.mode = 'throw';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    expect(() => clock.frame()).not.toThrow();
    expect(splash.calls).toHaveLength(1);
    expect(splash.showing).toBe(true);
    splash.mode = 'resolve';
    clock.advance(SPLASH_DEADLINE_MS);
    expect(splash.calls).toHaveLength(2);
    await settle();
    expect(splash.successes).toBe(1);
    expect(handoff.marker()).toMatchObject({ reason: 'deadline' });
    clock.advance(SPLASH_DEADLINE_MS * 2);
    expect(splash.calls).toHaveLength(2);
  });

  it('RA-26: a rejected hide retries once at the deadline; a second failure gives up', async () => {
    const { splash, clock, handoff } = setup();
    splash.mode = 'reject';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    await settle();
    expect(handoff.marker()).toMatchObject({ reason: 'routed', hideResolvedAt: null });
    clock.advance(SPLASH_DEADLINE_MS);
    await settle();
    expect(splash.calls).toHaveLength(2);
    clock.advance(SPLASH_DEADLINE_MS * 3);
    handoff.rootError();
    await settle();
    expect(splash.calls).toHaveLength(2);
    expect(splash.successes).toBe(0);
  });

  it('RA-26: a hide pending forever never blocks routing, adds no second call at the deadline, and resolves later', async () => {
    const { splash, clock, handoff } = setup();
    splash.mode = 'hang';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    expect(splash.calls).toHaveLength(1);
    expect(handoff.marker()).toMatchObject({ hideCalledAt: 1016, hideResolvedAt: null, reason: 'routed' });
    clock.advance(SPLASH_DEADLINE_MS * 2);
    expect(splash.calls).toHaveLength(1);
    clock.t = 5000;
    splash.releaseHung();
    await settle();
    expect(handoff.marker()).toMatchObject({ hideResolvedAt: 5000 });
    expect(splash.successes).toBe(1);
  });

  it('RA-25 / QA-169(p): a remount with the latch set that finds the splash showing again hides it again', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    await settle();
    expect(splash.successes).toBe(1);
    splash.recreate();
    handoff.rootMounted();
    await settle();
    handoff.firstRoutedLayout();
    clock.frame();
    expect(splash.calls).toHaveLength(2);
    await settle();
    expect(splash.showing).toBe(false);
    expect(splash.successes).toBe(2);
  });

  it('RA-25: a remount after a resolved hide whose visibility answer never comes still hides at the deadline', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    await settle();
    splash.recreate();
    splash.visibility = 'hang';
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    clock.frame();
    expect(splash.calls).toHaveLength(1);
    clock.advance(SPLASH_DEADLINE_MS);
    expect(splash.calls).toHaveLength(2);
    await settle();
    expect(splash.showing).toBe(false);
    expect(handoff.marker()).toMatchObject({ reason: 'deadline' });
  });

  it('a remount that finds no splash showing hides nothing, not at the layout and not at the deadline', async () => {
    const { splash, clock, handoff } = setup();
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    clock.frame();
    await settle();
    handoff.rootMounted();
    await settle();
    handoff.firstRoutedLayout();
    clock.frame();
    clock.advance(SPLASH_DEADLINE_MS * 2);
    expect(splash.calls).toHaveLength(1);
  });

  it('the tier is read at the hide call', async () => {
    const { splash, clock, handoff, setTier } = setup('full');
    handoff.rootMounted();
    handoff.firstRoutedLayout();
    await settle();
    setTier('still');
    clock.frame();
    expect(splash.calls).toEqual([{ fade: false }]);
  });

  it('the marker is local only and the deadline is no motion token: the module logs and sends nothing', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'splashHandoff.ts'), 'utf8');
    expect(src).not.toMatch(/console\.|fetch\(|XMLHttpRequest|WebSocket|analytics|Sentry/);
    expect(src).not.toMatch(/tokens|motion\./);
    expect(SPLASH_DEADLINE_MS).toBeGreaterThan(1000);
  });
});
