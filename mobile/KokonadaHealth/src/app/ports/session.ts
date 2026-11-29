// The session port (B2 P2 charter §1 "Ports", §2 C-P2-1 and C-P2-3, §3, §4; P3 §2 E-P3-3; PR-SEAMS).
// P2 reads it; src/app/adapters/sessionAdapter.ts implements it over the cold lane's reducers and the
// playbackServices.ts wiring. COLD is written only through the existing reducers, via this port. Types only.
//
// The session-start gate (items 112 and 119) lives in the adapter: while HealthStatePort reports a
// withdrawal owed, a commit, a heart start, Live on and P3's More like this first run the settleOwed the
// composition root hands the adapter (AG4R3-B2-06 A, DEC-202). This port has no owed operation of its own;
// a failed settle comes back as the failure kind `withdrawalOwed`.

import type { PlatePoint } from '../../design/v2/components/Plate/geometry.ts';
import type { PlateHaptics } from '../../design/v2/components/PlateTouch/PlateTouch.tsx';
import type { OnChange, Unsubscribe } from './common.ts';

/** (C-P2-2) The closed reason a playlist_error carries. Its `message` never reaches the page (RA-64). */
export type PlaylistErrorReason =
  | 'TIMEOUT'
  | 'USER_NOT_FOUND'
  | 'NO_PROVIDER'
  | 'TOKEN_REFRESH_FAILED'
  | 'EMPTY'
  | 'NO_PLAYABLE_PROVIDER'
  | 'GENERIC'
  | 'NO_HEART_RATE';

/** (RA-65) The progress codes the server sends while a set is built. */
export type GenerationProgressCode = 'IN_FLIGHT' | 'WARMING_UP' | 'LIBRARY_BUILDING' | 'ASSEMBLING';

/**
 * What the session's last start came to, as the adapter forwards it. P2's failureKeys.ts maps each to its
 * key (`session.failure.*`); `withdrawalOwed` renders the existing offline or generic line (r3, E-P2-2,
 * RA-111), and `abandoned` is the 30 s auto-settle (RA-60).
 */
export type SessionFailure =
  | { readonly source: 'server'; readonly reason: PlaylistErrorReason }
  | { readonly source: 'client'; readonly kind: 'offline' | 'timeout' | 'withdrawalOwed' | 'abandoned' };

export type GenerationView =
  | { readonly phase: 'idle' }
  | { readonly phase: 'pending'; readonly progress: GenerationProgressCode | null }
  | { readonly phase: 'ready' }
  | { readonly phase: 'failed'; readonly failure: SessionFailure };

/**
 * A start's answer. `latched` is a press while one is in flight: no haptic, no packet (P2-I A). The commit
 * haptic fires inside commit(), only when it is `started`.
 */
export type SessionStart =
  | { readonly kind: 'started'; readonly reqId: number }
  | { readonly kind: 'latched' }
  | { readonly kind: 'failed'; readonly failure: SessionFailure };

export interface SessionPort {
  /** The cold lane's taps, oldest first, at most 3; a 4th replaces the oldest. */
  taps(): readonly PlatePoint[];
  place(point: PlatePoint): void;
  removeLatest(): void;
  clear(): void;
  readonly haptics: PlateHaptics;
  commit(): Promise<SessionStart>;
  /** The heart start (C-P2-3): a number is sent only under a current grant, an armed lane and ¬owedWithdrawal. */
  startHeart(): Promise<SessionStart>;
  generation(): GenerationView;
  /** The stored Live preference; the effective mode (effectiveLiveMode.ts) is the adapter's. */
  live(): boolean;
  setLive(on: boolean): void;
  /** (OD-10, RA-93) The note. Without a current grant it is refused and the stored note cleared; it is never shown on `unknown`. */
  note(): string;
  setNote(text: string): 'accepted' | 'refused';
  /** (P2-D) The activity chip chosen, by its id, or null. */
  activity(): string | null;
  setActivity(id: string | null): void;
  subscribe(onChange: OnChange): Unsubscribe;
}
