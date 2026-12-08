// The account port (B3 P9 charter §1 "Ports and adapters": identity, export, deletion, logout, the legal
// reader and the contact open; §2 C-P9-2, C-P9-4 and "Pinned and unchanged"; §3; §4). P9 reads it;
// src/app/adapters/accountAdapter.ts implements it over profileController (C9's teardown) and consentApi.
// Types only.
//
// Every call is the person's own, from a confirm (rule: none runs on mount, on focus or from a test), is
// bounded inside the adapter (T_timeout, P5 §0.5) and is held to the session epoch it started under (§0.4):
// an answer that arrives after the session or the account moved settles `abandoned` and is never drawn.

import type { LegalDocName } from './shell.ts';

/** (P9-F) What the identity zone draws: a monogram from the name, never a remote photo. */
export interface AccountIdentity {
  readonly displayName: string | null;
  readonly email: string | null;
}

/** `GET /api/auth/me`. `unreachable` is a network failure or the bound; `failed` is any other refusal. */
export type IdentityRead =
  | { readonly kind: 'loaded'; readonly identity: AccountIdentity }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'abandoned' };

/**
 * (§4 "Withdraw") `done` when the server recorded it, also on a re-read after a lost answer; `failed`
 * when the re-read still finds a grant or cannot tell. A partial server erasure still reads `done` (OD-8).
 */
export type WithdrawOutcome = { readonly kind: 'done' } | { readonly kind: 'failed' } | { readonly kind: 'abandoned' };

/** (§4 "Download") The export's ends. `unavailable`: this build carries no file module (C-P9-2 not landed). */
export type ExportOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly reason: 'network' | 'write' | 'tooLarge' | 'busy' }
  | { readonly kind: 'abandoned' }
  | { readonly kind: 'unavailable' };

/** (§4 "Delete", RA-117) `deleted` when the server confirmed, or a lost answer's re-read finds no session. */
export type DeleteOutcome = { readonly kind: 'deleted' } | { readonly kind: 'failed' } | { readonly kind: 'abandoned' };

export interface AccountPort {
  identity(): Promise<IdentityRead>;
  /**
   * (MB-049) The person's own withdrawal from P9's confirm: the local feed stops first; then `POST
   * /api/consent/withdraw`; a lost answer re-reads the status. Never an owed send: ConsentPort.settleOwed stays
   * the only owed-withdrawal operation (DEC-202).
   */
  revokeHealthConsent(): Promise<WithdrawOutcome>;
  /** (C-P9-2) `GET /api/auth/account/export` with the Bearer header only, streamed to a file the person picks. */
  exportData(): Promise<ExportOutcome>;
  /** `DELETE /api/auth/account`, server-first; the deletion teardown runs only on a confirmed or re-read end. */
  deleteAccount(): Promise<DeleteOutcome>;
  /** `POST /api/auth/logout`, best effort, then the local teardown (C9). Never rejects. */
  logout(): Promise<void>;
  /** (REG-050, item 22) The bound privacy contact, shown as selectable text when no mail app opens. */
  readonly privacyContact: string;
  /** `openURL('mailto:' + privacyContact)` only, never canOpenURL (RA-121). False when nothing opened. */
  openPrivacyContact(): Promise<boolean>;
  /** P1's in-app reader (DEC-194 items 88 and 89). */
  openLegalDoc(doc: LegalDocName): void;
}
