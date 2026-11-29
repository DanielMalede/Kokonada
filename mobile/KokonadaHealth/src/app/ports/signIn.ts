// The sign-in port (B1 P11 charter §1 SHARED BASE, §2 C7, §3; PR-SEAMS). P11's page reads it; only
// src/app/adapters/signInAdapter.ts implements it, over src/auth/auth.ts's googleStep and exchangeGoogle,
// and only that adapter reads an outcome's `stage` (P1 §2, the settle classification). Types only.
//
// The kinds are written out here rather than imported from src/auth/authErrors.ts: a page never imports
// the auth modules (B1 §0.1), and the adapter's Q1 contract test pins these to SignInFailureKind
// structurally (P5 §0: "never by import type").

import type { CatalogLanguage, OnChange, Unsubscribe } from './common.ts';

/** (R3, items 91 and 94; RA-166 hole 1) Where an outcome was produced: Google's own step, or the exchange from the POST on. */
export type SignInStage = 'google' | 'exchange';

/** C7: authErrors.ts's SignInFailureKind (AuthErrorKind plus the two refusal kinds). `unknown` renders the generic key. */
export type SignInFailureKind =
  | 'network'
  | 'playServices'
  | 'noEmail'
  | 'rateLimited'
  | 'rejected'
  | 'server'
  | 'unknown'
  | 'termsOutdated'
  | 'attestationRequired';

/**
 * The port's typed outcome. `busy` ends only on it, and the 15 s exchange deadline arrives as `network`
 * (RA-142): no page timer exists. A Google-stage outcome never reaches P11 as an error, because the route
 * has already left for the age page (item 94).
 *   signedIn     a valid 200, installed (SIGNED_IN was dispatched first, RA-163);
 *   cancelled    a cancel in Google's chooser;
 *   failed       with its stage; a rateLimited exchange carries the server's wait in whole seconds, 1 to 900,
 *                or none (rateLimitedLater; DEC-196, RA-170);
 *   inProgress   a second start while a step is in flight: a silent typed no-op (RA-166 hole 3);
 *   refused      no pass in this process: a silent typed no-op, 0 Google calls (RA-157, invariant 15).
 */
export type SignInOutcome =
  | { readonly type: 'signedIn'; readonly stage: 'exchange' }
  | { readonly type: 'cancelled'; readonly stage: 'google' }
  | { readonly type: 'failed'; readonly stage: SignInStage; readonly kind: SignInFailureKind; readonly retryAfterSec?: number }
  | { readonly type: 'inProgress' }
  | { readonly type: 'refused' };

export interface SignInPort {
  /** (R3, item 93) `language` is the catalog the page rendered, never the device setting. */
  start(request: { readonly language: CatalogLanguage }): Promise<SignInOutcome>;
  /** The single-flight latch (§3 "Busy"). */
  busy(): boolean;
  /** (R3, RA-170, P11-R2-3) The rate-limit hold's monotonic deadline in ms, or null. It survives the page's unmount. */
  waitUntil(): number | null;
  subscribe(onChange: OnChange): Unsubscribe;
}
