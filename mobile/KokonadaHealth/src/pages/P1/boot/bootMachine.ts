// P1's boot route machine (B1 P1 charter §4): pure and total. Facts in, one route out. Every event is
// answered on every state (an event that does not apply returns the same state object), nothing here
// touches a store, a timer, the network or a log line: the shell's store holds the state (useBoot.ts)
// and the adapters dispatch the events.
//
// Resolution, in order (§4):
//   1. reading -> boot;  2. ending -> boot (a ground-only hold);
//   3. no active session, or no uid -> the pre-sign-in flow, never onboarding, connect or main:
//      blocked -> ageBlocked, unasked -> age{notice}, passed -> signIn;
//   4. flags missing or of another uid -> boot, until the deadline, which fails toward onboarding;
//   5. !onboardingSeen -> onboarding;  6. !connectResolved -> connect;  7. main.
// The age state lives in process memory only (item 66), and every reset of it bumps ageEpoch, which
// keys the age screen and closes the reader over it (P1-R2-4).

import type { AgeNotice, EndReason, ExitCause } from '../navigation/contract.ts';

export type { AgeNotice, EndReason, ExitCause };

export type AgeState = 'unasked' | 'passed' | 'blocked';

/** (R2b, items 80 and 83) Built only while AGE_ATTESTATION_RECORDING is on. */
export interface AgeConsent {
  readonly version: string;
  readonly language: 'en' | 'he';
  readonly hash: string;
}

/** (R2b, RA-154) Memory only until SIGNED_IN. */
export interface Attestation {
  readonly over16: true;
  readonly on: string;
  readonly consent?: AgeConsent;
}

/** (R3, items 91 and 94) From the sign-in adapter's settle table (§2). */
export interface SignInSettle {
  readonly signedIn: boolean;
  readonly resetAge: boolean;
}

export interface BootFlags {
  readonly uid: string;
  readonly onboardingSeen: boolean;
  readonly connectResolved: boolean;
}

export interface BootFacts {
  readonly phase: 'reading' | 'ready';
  readonly session: 'none' | 'active' | 'ending';
  readonly uid: string | null;
  readonly flags: BootFlags | null;
  readonly age: AgeState;
  readonly endReason: EndReason;
  /** (R2b, RA-159; R3, RA-162) The Google step is in flight, from before the Play services check to its typed outcome. */
  readonly signInPending: boolean;
  /** (R3, items 94 and 95) A Google step was cancelled or failed in the foreground. */
  readonly signInIncomplete: boolean;
}

export type Route =
  | { readonly name: 'boot' }
  | { readonly name: 'age'; readonly notice: AgeNotice }
  | { readonly name: 'ageBlocked' }
  | { readonly name: 'signIn' }
  | { readonly name: 'onboarding' }
  | { readonly name: 'connect' }
  | { readonly name: 'main' };

export type RouteName = Route['name'];

/** The profile the shell draws: a display name only (RA-125: never avatarUrl). */
export interface BootProfile {
  readonly displayName: string | null;
}

export interface BootState {
  readonly facts: BootFacts;
  /** Not a fact: never routes. Bumped at every reset of the age state (P1-R2-4). */
  readonly ageEpoch: number;
  readonly attestation: Attestation | null;
  /** The epoch of the session the facts describe, when known. */
  readonly epoch: number | null;
  /** The epoch whose teardown is running, while `session === 'ending'`. */
  readonly endingEpoch: number | null;
  /** A v1-era record (active, no uid): hold `reading` once, until /me or the deadline. */
  readonly v1Hold: boolean;
  /** The app's foreground state, as the lifecycle port last reported it. */
  readonly appActive: boolean;
  /** The background reported while the Google step was pending (RA-166): applied or dropped at the settle. */
  readonly deferredBackground: boolean;
  /** The attempt the pending window belongs to: an off of another (abandoned) attempt changes nothing. */
  readonly attempt: number | null;
  readonly profile: BootProfile | null;
  /** A held deep link, for its uid only (invariant 11). */
  readonly link: { readonly url: string; readonly uid: string | null } | null;
}

export interface ProfileUser {
  readonly id: string;
  readonly displayName?: string | null;
}

export type BootEvent =
  | { readonly type: 'LOCAL_READ'; readonly session: 'none' | 'active'; readonly uid: string | null; readonly flags: BootFlags | null; readonly epoch?: number }
  | { readonly type: 'DEADLINE' }
  | { readonly type: 'AGE_PASSED'; readonly attestation: Attestation }
  | { readonly type: 'AGE_BLOCKED' }
  | { readonly type: 'PRE_SIGNIN_EXIT'; readonly cause: ExitCause }
  | { readonly type: 'LIFECYCLE'; readonly active: boolean }
  | { readonly type: 'SIGN_IN_PENDING'; readonly on: true; readonly attempt: number }
  | { readonly type: 'SIGN_IN_PENDING'; readonly on: false; readonly attempt: number; readonly settle: SignInSettle }
  | { readonly type: 'SIGNED_IN'; readonly uid: string; readonly epoch: number; readonly flags: BootFlags | null }
  | { readonly type: 'PROFILE'; readonly user: ProfileUser }
  | { readonly type: 'ENDED'; readonly reason: 'sessionEnded'; readonly epoch: number }
  | { readonly type: 'SESSION_DEAD'; readonly reason: 'sessionEnded'; readonly epoch: number }
  | { readonly type: 'LOGGED_OUT'; readonly epoch: number }
  | { readonly type: 'ACCOUNT_DELETED'; readonly epoch: number }
  | { readonly type: 'TEARDOWN_DONE'; readonly epoch: number }
  | { readonly type: 'ONBOARDING_DONE'; readonly uid: string }
  | { readonly type: 'CONNECT_RESOLVED'; readonly uid: string }
  | { readonly type: 'LINK'; readonly url: string }
  | { readonly type: 'LINK_DELIVERED' };

export function initialBootState(): BootState {
  return {
    facts: {
      phase: 'reading',
      session: 'none',
      uid: null,
      flags: null,
      age: 'unasked',
      endReason: 'none',
      signInPending: false,
      signInIncomplete: false,
    },
    ageEpoch: 0,
    attestation: null,
    epoch: null,
    endingEpoch: null,
    v1Hold: false,
    appActive: true,
    deferredBackground: false,
    attempt: null,
    profile: null,
    link: null,
  };
}

const PRECEDENCE: Record<EndReason, number> = { none: -1, sessionEnded: 0, loggedOut: 1, accountDeleted: 2 };

/** Pure resolution (§4). Total over every combination of facts. */
export function resolveRoute(state: BootState): Route {
  const f = state.facts;
  if (f.phase === 'reading') return { name: 'boot' };
  if (f.session === 'ending') return { name: 'boot' };
  if (f.session !== 'active' || f.uid === null) {
    if (f.age === 'blocked') return { name: 'ageBlocked' };
    if (f.age === 'passed') return { name: 'signIn' };
    return { name: 'age', notice: f.signInIncomplete ? 'signInIncomplete' : f.endReason };
  }
  if (f.flags === null || f.flags.uid !== f.uid) return { name: 'boot' };
  if (!f.flags.onboardingSeen) return { name: 'onboarding' };
  if (!f.flags.connectResolved) return { name: 'connect' };
  return { name: 'main' };
}

const preSignIn = (state: BootState): boolean => {
  const name = resolveRoute(state).name;
  return name === 'age' || name === 'ageBlocked' || name === 'signIn';
};

/** Every reset of the age state: unasked, the attestation gone, no notice, no line, ageEpoch bumped. */
function resetAge(state: BootState, facts: Partial<BootFacts> = {}): BootState {
  return {
    ...state,
    facts: { ...state.facts, age: 'unasked', endReason: 'none', signInIncomplete: false, ...facts },
    attestation: null,
    ageEpoch: state.ageEpoch + 1,
  };
}

/** PRE_SIGNIN_EXIT, applied: clears the pending window and its deferred background (invariant 19). */
function applyExit(state: BootState): BootState {
  return { ...resetAge(state, { signInPending: false }), deferredBackground: false, attempt: null };
}

function beginEnd(state: BootState, reason: Exclude<EndReason, 'none'>, epoch: number): BootState {
  const f = state.facts;
  if (f.session === 'ending') {
    if (state.endingEpoch !== epoch) return state;
    if (PRECEDENCE[reason] <= PRECEDENCE[f.endReason]) return state;
    return { ...state, facts: { ...f, endReason: reason } };
  }
  if (f.session !== 'active') return state;
  if (state.epoch !== null && state.epoch !== epoch) return state;
  return { ...state, facts: { ...f, session: 'ending', endReason: reason }, endingEpoch: epoch };
}

export function reduceBoot(state: BootState, event: BootEvent): BootState {
  const f = state.facts;
  switch (event.type) {
    case 'LOCAL_READ': {
      if (f.phase !== 'reading' || state.v1Hold || f.session !== 'none') return state; // a late record is discarded
      const active = event.session === 'active';
      const uid = active ? event.uid : null;
      const flags = uid !== null && event.flags !== null && event.flags.uid === uid ? event.flags : null;
      const v1Hold = active && uid === null;
      return {
        ...state,
        facts: { ...f, phase: v1Hold ? 'reading' : 'ready', session: active ? 'active' : 'none', uid, flags },
        epoch: active ? event.epoch ?? null : null,
        v1Hold,
      };
    }
    case 'DEADLINE': {
      if (f.phase === 'reading') return { ...state, facts: { ...f, phase: 'ready' }, v1Hold: false };
      if (f.session === 'active' && f.uid !== null && (f.flags === null || f.flags.uid !== f.uid)) {
        return { ...state, facts: { ...f, flags: { uid: f.uid, onboardingSeen: false, connectResolved: false } } };
      }
      return state;
    }
    case 'AGE_PASSED': {
      if (f.session !== 'none' || f.age !== 'unasked' || f.phase !== 'ready') return state;
      return { ...state, facts: { ...f, age: 'passed', endReason: 'none', signInIncomplete: false }, attestation: event.attestation };
    }
    case 'AGE_BLOCKED': {
      if (f.session !== 'none' || f.age !== 'unasked' || f.phase !== 'ready') return state;
      return { ...state, facts: { ...f, age: 'blocked', endReason: 'none', signInIncomplete: false }, attestation: null };
    }
    case 'PRE_SIGNIN_EXIT': {
      if (f.session !== 'none' || !preSignIn(state)) return state;
      if (event.cause === 'background' && f.signInPending) return state.deferredBackground ? state : { ...state, deferredBackground: true };
      return applyExit(state);
    }
    case 'LIFECYCLE': {
      if (event.active === state.appActive) return state;
      const moved = { ...state, appActive: event.active };
      if (event.active || f.session !== 'none' || !preSignIn(state)) return moved;
      if (f.signInPending) return { ...moved, deferredBackground: true };
      return applyExit(moved);
    }
    case 'SIGN_IN_PENDING': {
      if (event.on) {
        if (f.session !== 'none') return state;
        return { ...state, facts: { ...f, signInPending: true }, deferredBackground: false, attempt: event.attempt };
      }
      if (!f.signInPending || state.attempt !== event.attempt) return state; // an abandoned attempt (hole 5)
      const cleared: BootState = { ...state, facts: { ...f, signInPending: false }, deferredBackground: false, attempt: null };
      if (event.settle.signedIn) return cleared; // RA-163: nothing discarded, the deferred exit dropped
      if (event.settle.resetAge) return resetAge(cleared, { signInIncomplete: state.appActive });
      // Neither (an exchange failure): the pass is kept, unless a deferred background is still in force.
      if (state.deferredBackground && !state.appActive) return applyExit(cleared);
      return cleared;
    }
    case 'SIGNED_IN': {
      const flags = event.flags !== null && event.flags.uid === event.uid ? event.flags : null;
      return {
        ...state,
        facts: { ...f, phase: 'ready', session: 'active', uid: event.uid, flags, age: 'unasked', endReason: 'none', signInIncomplete: false },
        attestation: null,
        epoch: event.epoch,
        endingEpoch: null,
        v1Hold: false,
        profile: null,
        link: state.link && state.link.uid === event.uid ? state.link : null,
      };
    }
    case 'PROFILE': {
      if (state.v1Hold) return { ...state, facts: { ...f, phase: 'ready' }, v1Hold: false };
      if (f.session !== 'active' || f.uid === null) return state;
      if (event.user.id !== f.uid) return beginEnd(state, 'sessionEnded', state.epoch ?? 0);
      return { ...state, profile: { displayName: typeof event.user.displayName === 'string' ? event.user.displayName : null } };
    }
    case 'ENDED':
    case 'SESSION_DEAD':
      return beginEnd(state, 'sessionEnded', event.epoch);
    case 'LOGGED_OUT':
      return beginEnd(state, 'loggedOut', event.epoch);
    case 'ACCOUNT_DELETED':
      return beginEnd(state, 'accountDeleted', event.epoch);
    case 'TEARDOWN_DONE': {
      if (f.session !== 'ending' || state.endingEpoch !== event.epoch) return state;
      const reset = resetAge(state);
      return {
        ...reset,
        facts: { ...reset.facts, phase: 'ready', session: 'none', uid: null, flags: null, endReason: f.endReason === 'loggedOut' ? 'none' : f.endReason, signInPending: false },
        epoch: null,
        endingEpoch: null,
        profile: null,
        link: null,
        deferredBackground: false,
        attempt: null,
      };
    }
    case 'ONBOARDING_DONE':
    case 'CONNECT_RESOLVED': {
      if (f.session !== 'active' || f.uid !== event.uid) return state;
      const base = f.flags !== null && f.flags.uid === f.uid ? f.flags : { uid: f.uid, onboardingSeen: false, connectResolved: false };
      const flags = event.type === 'ONBOARDING_DONE' ? { ...base, onboardingSeen: true } : { ...base, connectResolved: true };
      return { ...state, facts: { ...f, flags } };
    }
    case 'LINK':
      return { ...state, link: { url: event.url, uid: f.session === 'active' ? f.uid : null } };
    case 'LINK_DELIVERED':
      return state.link === null ? state : { ...state, link: null };
    default:
      return state;
  }
}
