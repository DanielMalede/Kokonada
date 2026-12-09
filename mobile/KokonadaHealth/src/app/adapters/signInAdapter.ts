// The sign-in port (B1 P11 charter §2 C7; P1 charter §2 "The settle classification", §4 SIGN_IN_PENDING,
// invariants 15, 16, 18, 19; F-ABANDON A). It composes auth.ts's googleStep and exchangeGoogle and
// prodBootstrap's completeSignIn; only this file reads an outcome's `stage`.
//   · No pass in this process: a silent `refused`, 0 Google calls, 0 requests (invariant 15, RA-157).
//   · A second press while a step is in flight: a silent `inProgress`, no SDK call and no `off` (hole 3).
//   · SIGN_IN_PENDING on is raised before the Play services check (RA-162); off carries the settle that
//     classifySettle() reads from the typed outcome, and it is the one place that decides a reset.
//   · On success SIGNED_IN (completeSignIn's own dispatch) comes before the off (hole 5, RA-163).
//   · An exit (back, Close) while pending clears the pending window in the machine; this adapter sees it,
//     aborts the exchange and releases its latch, and a late 200 installs nothing (F-ABANDON A).
//   · Nothing here logs an id, a token or any input (T1).

import type { SignInOutcome, SignInPort } from '../ports/signIn.ts';
import type { CatalogLanguage, OnChange } from '../ports/common.ts';
import type { ExchangeOutcome, ExchangeSends, GoogleStepOutcome } from '../../auth/auth.ts';
import type { SignInCompletion, SignInCompletionResult } from '../../prodBootstrap.ts';
import type { BootStore } from '../../pages/P1/boot/useBoot.ts';
import type { SignInSettle } from '../../pages/P1/boot/bootMachine.ts';

/** The settle table (charter §2): a Google-stage cancel or error resets the age state; an exchange failure keeps it. */
export function classifySettle(outcome: SignInOutcome): SignInSettle | null {
  switch (outcome.type) {
    case 'signedIn': return { signedIn: true, resetAge: false };
    case 'cancelled': return { signedIn: false, resetAge: true };
    case 'failed': return { signedIn: false, resetAge: outcome.stage === 'google' };
    default: return null; // inProgress and refused are not settles
  }
}

export interface SignInAdapterDeps {
  readonly store: Pick<BootStore, 'getState' | 'dispatch' | 'subscribe'>;
  readonly appActive: () => boolean;
  readonly googleStep: () => Promise<GoogleStepOutcome>;
  readonly exchangeGoogle: (idToken: string, sends: ExchangeSends, signal?: AbortSignal) => Promise<ExchangeOutcome>;
  readonly completeSignIn: (input: SignInCompletion) => Promise<SignInCompletionResult>;
  /** What the exchange carries beside the idToken (P11 C7); nothing while every switch is off. */
  readonly sends?: (language: CatalogLanguage) => ExchangeSends;
  readonly now?: () => number;
}

interface Attempt {
  readonly id: number;
  readonly abort: AbortController;
}

export function createSignInAdapter(deps: SignInAdapterDeps): SignInPort & { dispose(): void } {
  const { store } = deps;
  let attempt: Attempt | null = null;
  let counter = 0;
  let waitUntil: number | null = null;
  const listeners = new Set<OnChange>();
  const notify = () => { for (const fn of [...listeners]) fn(); };
  const now = deps.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  // An exit that cleared the machine's pending window abandons the attempt: abort, release the latch.
  const unsubscribe = store.subscribe(() => {
    if (attempt && !store.getState().facts.signInPending) {
      attempt.abort.abort();
      attempt = null;
      notify();
    }
  });

  const settle = (own: Attempt, outcome: SignInOutcome): SignInOutcome => {
    const s = classifySettle(outcome);
    if (attempt === own) {
      attempt = null;
      if (s) store.dispatch({ type: 'SIGN_IN_PENDING', on: false, attempt: own.id, settle: s });
      notify();
    }
    return outcome;
  };

  return {
    async start({ language }) {
      if (attempt) return { type: 'inProgress' };
      const state = store.getState();
      if (state.facts.age !== 'passed' || state.facts.session !== 'none') return { type: 'refused' };
      const own: Attempt = { id: (counter += 1), abort: new AbortController() };
      attempt = own;
      store.dispatch({ type: 'SIGN_IN_PENDING', on: true, attempt: own.id });
      notify();

      let google: GoogleStepOutcome;
      try { google = await deps.googleStep(); } catch { google = { type: 'failed', stage: 'google', kind: 'unknown' }; }
      if (attempt !== own) return { type: 'refused' }; // abandoned by an exit meanwhile
      if (google.type === 'inProgress') {
        // The SDK's own IN_PROGRESS: release the latch this call raised; no reset and no line.
        attempt = null;
        store.dispatch({ type: 'SIGN_IN_PENDING', on: false, attempt: own.id, settle: { signedIn: false, resetAge: false } });
        notify();
        return { type: 'inProgress' };
      }
      if (google.type === 'cancelled') return settle(own, { type: 'cancelled', stage: 'google' });
      if (google.type === 'failed') return settle(own, { type: 'failed', stage: 'google', kind: google.kind });

      const passed = store.getState().facts.age === 'passed';
      const sends = deps.sends?.(language) ?? {};
      let exchange: ExchangeOutcome;
      try { exchange = await deps.exchangeGoogle(google.idToken, sends, own.abort.signal); } catch { exchange = { type: 'failed', stage: 'exchange', kind: 'network' }; }
      if (attempt !== own) return { type: 'refused' }; // F-ABANDON A: a late 200 installs nothing
      if (exchange.type === 'failed') {
        if (exchange.kind === 'rateLimited' && exchange.retryAfterSec) waitUntil = now() + exchange.retryAfterSec * 1000;
        return settle(own, { type: 'failed', stage: 'exchange', kind: exchange.kind, ...(exchange.retryAfterSec ? { retryAfterSec: exchange.retryAfterSec } : {}) });
      }
      const attestation = store.getState().attestation;
      const done = await deps.completeSignIn({
        record: exchange.record,
        user: exchange.user,
        ...(exchange.policyVersion !== undefined ? { policyVersion: exchange.policyVersion } : {}),
        ...(attestation && sends.ageAttestation ? { age: { over16: true, on: attestation.on } } : {}),
        passed,
      }).catch((): SignInCompletionResult => ({ ok: false, reason: 'storeFailed' }));
      if (!done.ok) return settle(own, { type: 'failed', stage: 'exchange', kind: 'server' });
      return settle(own, { type: 'signedIn', stage: 'exchange' });
    },
    busy: () => attempt !== null,
    waitUntil: () => (waitUntil !== null && waitUntil > now() ? waitUntil : null),
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    dispose: unsubscribe,
  };
}
