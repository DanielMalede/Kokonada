// The consent port (B3 P5 charter §0.10 B3X-1 C and B3X-3 B, §3; P9 §3; P6 §3; PR-SEAMS). P5 is a modal
// reached from P6, P9 and B2's P2 and P7; each caller asks this port and acts only on `proceed`, exactly
// once, after the modal is gone (rule 5). consentAdapter.ts implements it. Types only.
//
// (AG4R3-B2-06 A, DEC-202) settleOwed() is the ONLY owed-withdrawal operation across B2 and B3: one
// single-flight per uid, shared by P2's commit, the launch and foreground retry, P5's `checking` and P9.
// HealthStatePort exposes owedWithdrawal as a read only; the composition root hands settleOwed to the
// sessionAdapter.

/** (B3X-1) Why consent is asked; the framing on screen follows the machine (r3, AG4-B3-02). */
export type ConsentIntent = 'connectHealth' | 'pairStrap' | 'linkGarmin' | 'enableEstimate' | 'renew';

/** (B3X-1 rule 4, REG-041) `auto` after a real `declined` for the same intent in the session settles `declined` without presenting. */
export type ConsentOrigin = 'person' | 'auto';

/**
 * (B3X-1 C) How a request settled. `unavailable` is P5 before M4 (preview only), and never suppresses a
 * later `auto` request (RA-134). `unknown` never leads to an OS ask, whatever a later read says (rule 5).
 */
export type ConsentOutcome = 'proceed' | 'declined' | 'needsUpdate' | 'unavailable' | 'unknown';

/** (P9 §3 "Health data") On only for a current grant (MB-050); Review when stale; Off; unknown when the read failed. */
export type ConsentStatus = {
  readonly grant: 'current' | 'stale' | 'none' | 'unknown';
  /** (B3X-3) This uid's owed marker stands: P9 shows `you.withdrawing`, runs settleOwed(), and never shows On. */
  readonly owed: boolean;
  /** (RA-101) A positive safe integer, or null when the read was malformed (P5 then shows check_error). */
  readonly currentVersion: number | null;
};

export interface ConsentPort {
  /** (B3X-1 rules 1 to 3, 6) One fresh GET per request; one request at a time; a standing owed withdrawal is settled first. */
  request(request: { readonly intent: ConsentIntent; readonly origin: ConsentOrigin }): Promise<ConsentOutcome>;
  status(): Promise<ConsentStatus>;
  /** (§3 "Categories") The exact list a grant sends (CMP-075, REG-030), one-to-one with the Health Connect sheet. */
  categories(): readonly string[];
  /**
   * (B3X-3 rule 4) Sends a standing marker, bounded by T_timeout: clear on any of the server's four confirmations
   * (compensated, notRecorded, alreadyWithdrawn, superseded), blocked on a network error, a timeout or a 401.
   */
  settleOwed(): Promise<'clear' | 'blocked'>;
}
