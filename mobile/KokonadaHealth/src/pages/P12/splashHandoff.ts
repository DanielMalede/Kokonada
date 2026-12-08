// The splash handoff (P12 spec §4): the native splash is the only splash. It hides after the first routed screen's first
// layout plus one frame, with the library's fixed fade at the full and low tiers and none at the still tier; at the
// deadline and on a root error as fallbacks.
//
//   · At most one successful hide per native showing. The latch flips only on a resolved hide; a hide that throws or
//     rejects retries once, at the deadline; a hide in flight is never called again.
//   · Every root mount asks whether the splash shows (RA-25): an activity recreation shows it again, and it is hidden
//     again. A mount that finds none hides nothing. A failed or hung answer counts as showing, so the deadline still runs.
//   · Nothing here waits for anything the route needs (RA-26): every entry returns at once.
//   · The DEC-090 marker (hideCalledAt, hideResolvedAt, tier, reason) is local, test-only evidence (RA-27): it is held in
//     memory and read through marker(); it is never logged and never sent.
//
// The deadline is a fallback dwell bound, not a motion value: the cold start budget (G11P) is measured at the hide call.

import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';

/** The fallback bound from the root mount to a hide nobody routed (the v1 bound, kept). */
export const SPLASH_DEADLINE_MS = 8000;

export type HideReason = 'routed' | 'deadline' | 'rootError';

/** The native splash, as react-native-bootsplash exposes it. */
export interface SplashPort {
  isVisible(): Promise<boolean>;
  hide(config: { fade: boolean }): Promise<void>;
}

export interface HandoffScheduler {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  requestFrame(fn: () => void): void;
}

export interface HideMarker {
  readonly hideCalledAt: number | null;
  readonly hideResolvedAt: number | null;
  readonly tier: MotionTier | null;
  readonly reason: HideReason | null;
}

export interface SplashHandoff {
  /** The app root mounted (a cold start or an activity recreation). */
  rootMounted(): void;
  /** The first routed screen laid out. */
  firstRoutedLayout(): void;
  /** The root failed before routing: call it before the fallback renders. */
  rootError(): void;
  marker(): HideMarker;
}

export interface SplashHandoffDeps {
  readonly port: SplashPort;
  readonly scheduler: HandoffScheduler;
  /** The motion tier, read at the hide call. */
  readonly tier: () => MotionTier;
  readonly deadlineMs?: number;
}

type Visibility = 'unknown' | 'showing' | 'gone';

export function createSplashHandoff({ port, scheduler, tier, deadlineMs = SPLASH_DEADLINE_MS }: SplashHandoffDeps): SplashHandoff {
  let mount = 0;
  let attemptedIn = 0; // the mount whose hide was last called
  let visibility: Visibility = 'unknown';
  let routed = false;
  let frameAsked = false;
  let latched = false;
  let inFlight = false;
  let failed = false;
  let retried = false;
  let deadline: unknown = null;
  let marker: HideMarker = { hideCalledAt: null, hideResolvedAt: null, tier: null, reason: null };

  const clearDeadline = () => {
    if (deadline !== null) scheduler.clearTimeout(deadline);
    deadline = null;
  };

  // A new native showing: the latch and the one retry start again.
  const newShowing = () => {
    latched = false;
    inFlight = false;
    failed = false;
    retried = false;
  };

  // Before this mount's visibility answer, and before any hide in it, a fallback reads the splash as showing.
  const assumeShowing = () => {
    if (visibility === 'unknown' && attemptedIn !== mount) newShowing();
  };

  function hide(reason: HideReason) {
    if (visibility === 'gone' || latched || inFlight) return;
    if (failed) {
      // RA-26: one retry, and only at the deadline.
      if (reason !== 'deadline' || retried) return;
      retried = true;
    }
    const t = tier();
    const within = mount;
    attemptedIn = mount;
    inFlight = true;
    marker = { hideCalledAt: scheduler.now(), hideResolvedAt: null, tier: t, reason };
    const fail = () => {
      if (within !== mount) return;
      inFlight = false;
      failed = true;
    };
    let pending: Promise<void>;
    try {
      pending = port.hide({ fade: t !== 'still' });
    } catch {
      fail();
      return;
    }
    pending.then(() => {
      if (within !== mount) return;
      inFlight = false;
      latched = true;
      marker = { ...marker, hideResolvedAt: scheduler.now() };
      clearDeadline();
    }, fail);
  }

  function maybeRoutedHide() {
    if (!routed || visibility !== 'showing' || frameAsked || latched || inFlight || failed) return;
    frameAsked = true;
    const within = mount;
    scheduler.requestFrame(() => {
      if (within === mount) hide('routed');
    });
  }

  return {
    rootMounted() {
      mount += 1;
      const current = mount;
      visibility = 'unknown';
      routed = false;
      frameAsked = false;
      clearDeadline();
      deadline = scheduler.setTimeout(() => {
        deadline = null;
        if (current !== mount) return;
        assumeShowing();
        hide('deadline');
      }, deadlineMs);
      const answer = (shows: boolean) => {
        // A hide already called in this mount decided this showing; a late answer changes nothing.
        if (current !== mount || attemptedIn === current) return;
        if (shows) {
          visibility = 'showing';
          newShowing();
          maybeRoutedHide();
        } else {
          visibility = 'gone';
          clearDeadline();
        }
      };
      let query: Promise<boolean>;
      try {
        query = port.isVisible();
      } catch {
        answer(true);
        return;
      }
      query.then(answer, () => answer(true));
    },
    firstRoutedLayout() {
      routed = true;
      maybeRoutedHide();
    },
    rootError() {
      assumeShowing();
      hide('rootError');
    },
    marker: () => marker,
  };
}
