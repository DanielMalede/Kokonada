// The body port (B2 P7 charter §1 seam files, §3, §4, §5; PR-SEAMS). P7 reads it; bodyAdapter.ts implements
// it over /api/pulse/state and the warm lane. Types only.
//   · P7 starts no Health Connect read: a refresh reads only /api/pulse/state (behind the consent status) and
//     the warm lane (items 112 and 119). While a withdrawal is owed, no refresh goes out (r3, E-P7-2).
//   · The live heart rate comes from the phone's warm lane only, within the DEC-087 limit, and only with a
//     current grant and an armed lane (items 109 and 116). P7's display sends, logs and persists nothing.
//   · The headline is `affect.domain/band` only, mapped to keys by the page's closed Map (regulatory P7-O2);
//     the confidence is `affect.confidence`, never `stateVector.confidence`, and never a number on screen.
//   · `access` takes the health lane's last known granted set; bodyAdapter.ts never calls
//     getGrantedPermissions itself (r3 build note).
//   · Every number is null unless the grant is current: the adapter fails closed, the page draws no number.

import type { OnChange, Unsubscribe } from './common.ts';

/** The health consent as P7 draws it: no grant and a stale grant are their own states (§4). An owed withdrawal reads as `none`. */
export type BodyGrant = 'current' | 'none' | 'stale' | 'unknown';

/** (r3, RA-114, DEC-201) One error row covers a server error, a non-consent 403, a 5xx, a 429 and a timeout; `malformed` is its own state. */
export type BodyError = 'server' | 'network' | 'timeout' | 'rateLimited' | 'malformed';

export interface BodyAffect {
  /** The taxonomy's coarse domain (rest, stress, focus, movement, rhythm, emotional) as the server sent it. */
  readonly domain: string;
  readonly band: string;
  /** 0..1, or null. The page maps it to one R word; it is never drawn as a number. */
  readonly confidence: number | null;
}

/** Where a heart-rate reading came from: the strap (BLE) or Health Connect (never spoken as live). */
export type LiveHrSource = 'sensor' | 'healthConnect';

export interface BodyLiveHr {
  readonly value: number;
  readonly source: LiveHrSource;
}

/** Last night's sleep stages, in minutes, with the night's date (ISO) and when the server last updated it. */
export interface BodySleep {
  readonly deep: number | null;
  readonly light: number | null;
  readonly rem: number | null;
  readonly night: string | null;
  readonly at: number | null;
}

export interface BodyView {
  readonly grant: BodyGrant;
  readonly affect: BodyAffect | null;
  /** Epoch ms of the server's computation and of the last good read; the page shows max(0, …). */
  readonly computedAt: number | null;
  readonly updatedAt: number | null;
  /** Owner-only numbers under a current grant (M1 Q5, ADR-0019); each null when absent. */
  readonly restingHr: number | null;
  readonly hrv: number | null;
  /** Epoch ms the resting HR and HRV were analysed. */
  readonly vitalsAt: number | null;
  /** True when this phone's Health Connect is the vitals' source (client-local, P7-C option C). */
  readonly vitalsFromHc: boolean;
  readonly sleep: BodySleep;
  /** The warm lane's on-phone reading within the DEC-087 limit, or null. */
  readonly liveHr: BodyLiveHr | null;
  /** (C-P7-3) The categories this phone read through Health Connect, each with its source app's label from the closed table. */
  readonly hcSources: readonly { readonly category: string; readonly app: string }[];
  /** This phone has a Health Connect grant: the "manage Health Connect" link shows. */
  readonly hcLinked: boolean;
  readonly access: 'full' | 'partial' | 'none';
  /** Shown only when linked; the device model from C-P7-1's fact, or null ("Garmin" alone). */
  readonly garmin: { readonly linked: boolean; readonly model: string | null; readonly bodyBattery: number | null };
  readonly refreshing: boolean;
  /** The last data is kept with its age while an error shows; retryAfterMs honours Retry-After. */
  readonly error: { readonly kind: BodyError; readonly retryAfterMs: number | null } | null;
}

/** Why a refresh was asked: a focus refresh is at most once per window; the button always reads. */
export type BodyRefreshTrigger = 'focus' | 'button';

export interface BodyPort {
  view(): BodyView;
  subscribe(onChange: OnChange): Unsubscribe;
  /** On focus (single-flight, once per window) and from the Refresh button. No RefreshControl. */
  refresh(trigger: BodyRefreshTrigger): void;
  /** (CMP-070) Health Connect's app-permissions screen. False when it could not open. */
  openHcPermissions(): Promise<boolean>;
}
