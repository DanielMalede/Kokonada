// P11's fake sign-in port (B1 P11 charter §1 PAGE SLICE, here so the page's tests reach it without an edge into the lab, which src/design/lab/pages/P11/fakeSignInPort.ts re-exports; spec S.2, Q P11-08h and P11-17; RA-166, RA-170). A stateful
// stand-in with the adapter's real behaviour where the page can see it, for the lab and for the page's tests:
//
//   · the single-flight latch: a start while one is in flight is a silent inProgress with 0 Google calls (RA-166 hole 3);
//   · the pass: without one, a start is a silent refused with 0 Google calls (RA-157);
//   · the rate-limit hold on a monotonic clock, kept across the page's unmount (RA-170): a rateLimited outcome holds for
//     its retryAfterSec (1–900), 900 s above that, and 60 s with none (DEC-196, DEC-197);
//   · each start records the catalog language the page passed (item 93; the field travels now so the contract is not
//     cut twice). It records nothing else: no terms, no age, no person.
//
// An attempt settles only when the test or the scene settles it, so a busy frame holds as long as it is wanted.

import type { CatalogLanguage, OnChange, Unsubscribe } from '../../app/ports/common.ts';
import type { SignInOutcome, SignInPort } from '../../app/ports/signIn.ts';

const WAIT_MAX_SEC = 900;
const DEFAULT_HOLD_SEC = 60;

export interface FakeSignInPort extends SignInPort {
  /** One entry per Google step started (each start that passed the pass and the latch). */
  readonly googleCalls: readonly { readonly language: CatalogLanguage }[];
  /** Settles the attempt in flight with this outcome. A rateLimited outcome starts the hold. */
  settle(outcome: SignInOutcome): void;
  /** Sets the pass, as P1's machine would. */
  setPassed(passed: boolean): void;
  /** Abandons the attempt in flight (back while busy, F-ABANDON A): the latch is freed, and a late settle does nothing. */
  abandon(): void;
}

export interface FakeSignInOptions {
  /** The monotonic clock in ms (the page and the hold read the same one). */
  readonly now: () => number;
  readonly passed?: boolean;
}

/** The hold a rateLimited outcome starts, in seconds (serverWait.ts's table). */
export function holdSecFor(retryAfterSec: number | undefined): number {
  if (typeof retryAfterSec !== 'number' || !Number.isInteger(retryAfterSec) || retryAfterSec < 1) return DEFAULT_HOLD_SEC;
  return Math.min(retryAfterSec, WAIT_MAX_SEC);
}

export function createFakeSignInPort({ now, passed: initialPassed = true }: FakeSignInOptions): FakeSignInPort {
  const listeners = new Set<OnChange>();
  const googleCalls: { language: CatalogLanguage }[] = [];
  let passed = initialPassed;
  let pending: ((outcome: SignInOutcome) => void) | null = null;
  let until: number | null = null;
  const notify = () => listeners.forEach((l) => l());

  return {
    googleCalls,
    start({ language }) {
      if (!passed) return Promise.resolve({ type: 'refused' });
      if (pending !== null) return Promise.resolve({ type: 'inProgress' });
      googleCalls.push({ language });
      const attempt = new Promise<SignInOutcome>((resolve) => {
        pending = resolve;
      });
      notify();
      return attempt;
    },
    busy: () => pending !== null,
    waitUntil() {
      if (until === null) return null;
      if (until <= now()) {
        until = null;
        return null;
      }
      return until;
    },
    subscribe(onChange: OnChange): Unsubscribe {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    settle(outcome) {
      const resolve = pending;
      if (resolve === null) return;
      pending = null;
      if (outcome.type === 'failed' && outcome.kind === 'rateLimited') until = now() + holdSecFor(outcome.retryAfterSec) * 1000;
      notify();
      resolve(outcome);
    },
    setPassed(next) {
      passed = next;
    },
    abandon() {
      if (pending === null) return;
      pending = null;
      notify();
    },
  };
}
