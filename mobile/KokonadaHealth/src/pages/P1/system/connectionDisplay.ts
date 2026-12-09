// The connection banner's display (B1 P1 spec §3, P1-N A, RA-130, RA-136): a pure reducer over the
// connection port's view on a monotonic clock. DEC-087 values (charter §16): grace 1400 ms, hold 1600 ms.
//   · a drop shorter than the grace shows nothing; before the first connection of a launch the window is
//     INITIAL_CONNECT_GRACE_MS from the display's creation;
//   · the banner changes state at most once per hold;
//   · "Connected again." only after a down or reconnecting banner was visible (RA-17);
//   · a retry that did not bring the connection back is told once as retryFailed;
//   · each change to a visible state is announced once (polite; the host speaks it).

import type { ConnectionView } from '../navigation/contract.ts';

export const BANNER_GRACE_MS = 1400;
export const BANNER_HOLD_MS = 1600;
/** The first connect of a launch: the warm store starts `disconnected` and a cold start reaches the server in seconds,
 *  so nothing is told before this window ends (test build E2E #92); once the socket was up, BANNER_GRACE_MS rules. */
export const INITIAL_CONNECT_GRACE_MS = 8000;

export type BannerState = 'hidden' | 'down' | 'reconnecting' | 'backOnline' | 'retryFailed';

export interface DisplayStep {
  readonly banner: BannerState;
  /** The state to announce now, once, or null. */
  readonly announce: Exclude<BannerState, 'hidden'> | null;
}

export interface ConnectionDisplay {
  next(view: ConnectionView): DisplayStep;
  /** "Try again" was pressed: the next down after the hold is told as retryFailed. */
  retried(): void;
  current(): BannerState;
}

export function createConnectionDisplay({ now }: { readonly now: () => number }): ConnectionDisplay {
  let shown: BannerState = 'hidden';
  let since: number | null = null; // when the raw view last left `up`
  let changedAt = Number.NEGATIVE_INFINITY;
  let retryPending = false;
  let everUp = false;
  const createdAt = now();

  const visible = (s: BannerState) => s === 'down' || s === 'reconnecting' || s === 'retryFailed';

  const desired = (view: ConnectionView, t: number): BannerState => {
    if (view.status === 'up') {
      everUp = true;
      since = null;
      if (visible(shown)) return 'backOnline';
      if (shown === 'backOnline') return t - changedAt >= BANNER_HOLD_MS ? 'hidden' : 'backOnline';
      return 'hidden';
    }
    if (since === null) since = t;
    if (shown === 'hidden' && !everUp && t - createdAt < INITIAL_CONNECT_GRACE_MS) return 'hidden';
    if (shown === 'hidden' && t - since < BANNER_GRACE_MS) return 'hidden';
    if (view.status === 'connecting') return 'reconnecting';
    if (retryPending || shown === 'retryFailed') return 'retryFailed';
    return 'down';
  };

  return {
    next(view) {
      const t = now();
      const want = desired(view, t);
      if (want === shown) return { banner: shown, announce: null };
      const fromHidden = shown === 'hidden';
      if (!fromHidden && t - changedAt < BANNER_HOLD_MS) return { banner: shown, announce: null };
      shown = want;
      changedAt = t;
      if (want === 'retryFailed') retryPending = false;
      return { banner: shown, announce: want === 'hidden' ? null : want };
    },
    retried() {
      retryPending = true;
    },
    current: () => shown,
  };
}
