// DEC-217 / A-02 / T-11: the splash stays until the app is ready, never shorter than SPLASH_MIN_MS and never
// longer than SPLASH_MAX_MS. Two timers and a flag; hides exactly once.
import { SPLASH_MAX_MS, SPLASH_MIN_MS } from '../app/params';

export type SplashHide = { reason: 'ready' | 'max'; atMs: number };

export function createSplashGate(opts: { onHide: (e: SplashHide) => void; now?: () => number }) {
  const now = opts.now ?? (() => Date.now());
  const t0 = now();
  let ready = false;
  let minDone = false;
  let hidden = false;
  const hide = (reason: SplashHide['reason']) => {
    if (hidden) return;
    hidden = true;
    clearTimeout(minTimer);
    clearTimeout(maxTimer);
    opts.onHide({ reason, atMs: now() - t0 });
  };
  const minTimer = setTimeout(() => {
    minDone = true;
    if (ready) hide('ready');
  }, SPLASH_MIN_MS);
  const maxTimer = setTimeout(() => hide('max'), SPLASH_MAX_MS);
  return {
    markReady() {
      ready = true;
      if (minDone) hide('ready');
    },
    cancel() {
      hidden = true;
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    },
  };
}
