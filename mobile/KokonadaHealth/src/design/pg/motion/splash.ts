// The splash length (DEC-217, R-09): shown until the app is ready, never less than 0.6 s, never more than 1.5 s. The
// controller is the rule with the clock injected, so a test runs it on a fake clock and the app on timers.
import { PEBBLE } from '../tokens/pebble.generated';

const { minMs, maxMs } = PEBBLE.motion.splash;

/** How long after launch the splash hides, given when readiness arrived (null: it has not). */
export function splashHideAfterMs(readyAtMs: number | null): number {
  return readyAtMs === null ? maxMs : Math.min(maxMs, Math.max(minMs, readyAtMs));
}

export type SplashScheduler = {
  now(): number;
  /** Runs `fn` after `ms`; returns a cancel. */
  after(ms: number, fn: () => void): () => void;
};

export type SplashController = { markReady(): void };

/** Starts the splash at the scheduler's now. `onHide` is called exactly once. */
export function createSplashController(scheduler: SplashScheduler, onHide: () => void): SplashController {
  const startedAt = scheduler.now();
  let hidden = false;
  let cancelNext: (() => void) | null = null;
  const hide = () => {
    if (hidden) return;
    hidden = true;
    cancelNext?.();
    cancelNext = null;
    onHide();
  };
  // Never ready: the maximum hides it.
  cancelNext = scheduler.after(maxMs, hide);
  return {
    markReady() {
      if (hidden) return;
      const elapsed = scheduler.now() - startedAt;
      if (elapsed >= maxMs) return hide();
      cancelNext?.();
      const wait = Math.max(0, minMs - elapsed);
      if (wait === 0) return hide();
      cancelNext = scheduler.after(wait, hide);
    },
  };
}
