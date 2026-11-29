// The health-state port (B2 P2 charter §1 "Ports", §2 C-P2-3 and C-P2-4, §3, §4; P4 §3; PR-SEAMS).
// Presence and grant, never a number. Types only.
//
// (AG4R3-B2-06 A, DEC-202) owedWithdrawal is a READ here and nothing else: ConsentPort.settleOwed() is the
// only owed-withdrawal operation, and the composition root hands it to the sessionAdapter. The marker
// (`koko.consent.<uid>.owedWithdraw`, B3X-3) is B3's; this port never exposes its storage.
// (r3, E-P2-3) `grant` and `owedWithdrawal` stay two separate fields; "no current grant while the flag is
// set" is the derived predicate grantCurrent ∧ ¬owedWithdrawal, which effectiveLiveMode.ts names.

import type { OnChange, Unsubscribe } from './common.ts';

/** (RA-61; r3, DEC-203 AG4-B3-11 A) `open` means armed: opt-in ∧ a current grant ∧ healthReadAllowed(uid). */
export type LaneVerdict = 'open' | 'closed' | 'unknown';

/** Why the lane is closed. Live is stored off only on `withdrawn` or `noOptIn`. */
export type LaneClosedReason = 'withdrawn' | 'stale' | 'noOptIn';

/** (R2) The health consent, as P2's machine reads it. */
export type HealthGrant = 'current' | 'none' | 'unknown';

export interface HealthStateView {
  readonly verdict: LaneVerdict;
  /** Set only while the verdict is `closed`. */
  readonly closedReason: LaneClosedReason | null;
  /** (RA-62) A reading within the DEC-087 limit is present; a stale one is absent. Never the value. */
  readonly reading: 'present' | 'absent';
  readonly grant: HealthGrant;
  /** (R2, items 112 and 119) A withdrawal is owed for this uid. A read only (AG4R3-B2-06 A). */
  readonly owedWithdrawal: boolean;
}

export interface HealthStatePort {
  view(): HealthStateView;
  subscribe(onChange: OnChange): Unsubscribe;
  /** (P4 §3, r3 build note) `receipt.manageHc`: Health Connect's app-permissions screen. False when it could not open. */
  openHcPermissions(): Promise<boolean>;
}
