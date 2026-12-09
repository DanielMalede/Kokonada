// P12 · Splash, mark and icon: the page entry (charter §1). The splash itself is native (BootTheme, react-native-bootsplash;
// the vectors under android/app/src/main/res/drawable*/bootsplash_logo.xml). What runs in JS is the handoff alone: the
// app root calls rootMounted on every mount, firstRoutedLayout once its first routed screen has laid out, and rootError
// before an error fallback renders. There is no JS splash.

import BootSplash from 'react-native-bootsplash';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { createSplashHandoff, type HandoffScheduler, type SplashHandoff, type SplashPort } from './splashHandoff.ts';

export { SPLASH_DEADLINE_MS, createSplashHandoff } from './splashHandoff.ts';
export type { HandoffScheduler, HideMarker, HideReason, SplashHandoff, SplashPort } from './splashHandoff.ts';

/** The native splash through the library. Version 7 answers isVisible() synchronously; a throw becomes a rejection. */
export const bootSplashPort: SplashPort = {
  isVisible: () => new Promise<boolean>((resolve) => resolve(BootSplash.isVisible())),
  hide: (config) => BootSplash.hide(config),
};

/** The platform's clock, timers and next frame. */
export const frameScheduler: HandoffScheduler = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  requestFrame: (fn) => {
    requestAnimationFrame(() => fn());
  },
};

/** The app's one handoff, on the real library and the platform's frames; `tier` is read at the hide call. */
export function createAppSplashHandoff(tier: () => MotionTier): SplashHandoff {
  return createSplashHandoff({ port: bootSplashPort, scheduler: frameScheduler, tier });
}

/**
 * The shell's `hideSplash` (P1's ShellRoot calls it once its route leaves boot, and at its boot deadline): the handoff
 * with the root mounted now, and each call read as the first routed layout. So the shell's hide gets P12's one frame,
 * the tier's fade (none at still), one hide per showing, the retry and P12's own deadline.
 */
export function createSplashHide(tier: () => MotionTier): () => void {
  const handoff = createAppSplashHandoff(tier);
  handoff.rootMounted();
  return () => handoff.firstRoutedLayout();
}
