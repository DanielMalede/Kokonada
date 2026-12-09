// P5's flow machine (P5-D B, charter §4; spec §4). Pure: no React, no clock, no network. The page feeds it the
// answers the consent modal port gives and performs the effects it returns; the adapter bounds every call
// (30 s, §0.5) and drops answers whose session epoch moved, so a timeout arrives here as a failed answer.
//
//   · Only the question states (consent_required, consent_stale) offer Agree, and only with capture approved
//     (CONSENT_CAPTURE_APPROVED, false until M4: DEC-192 ruling 8). Without it a missing grant is preview_only.
//   · A current server grant is ready whatever the client's version (RA-101), and settles proceed unpresented.
//   · A grant whose answer never arrived is "ambiguous": every later Decline in the presentation is the one
//     compensating call carrying its request id (C-P5-6, RA-145), and a later Agree reuses that id.
//   · After a settle the machine is terminal: every event is ignored, so nothing settles twice.

import type { ConsentIntent, ConsentOutcome } from '../../app/ports/consent.ts';

/** One status read as the adapter hands it in: the server's three fields, or a failure (network, 401, bound, shape). */
export type StatusRead =
  | { readonly ok: true; readonly granted: boolean; readonly stale: boolean; readonly currentVersion: unknown }
  | { readonly ok: false };

/** A grant POST's answer: recorded, a 409 (nothing recorded), or no answer received (network, bound, 5xx). */
export type GrantAnswer = 'granted' | 'conflict' | 'failed';

/** The compensating call's answer: the server's four confirmations (item 126), or not confirmed. */
export type CompensateAnswer = 'compensated' | 'notRecorded' | 'alreadyWithdrawn' | 'superseded' | 'failed';

export type ConsentPhase =
  | 'checking'
  | 'check_error'
  | 'consent_required'
  | 'consent_stale'
  | 'preview_only'
  | 'submitting_grant'
  | 'submit_error'
  | 'declining'
  | 'decline_error'
  | 'granted_ack'
  | 'needs_update'
  | 'settled';

type ReadCause = 'check' | 'foreground' | 'afterGrant' | 'afterConflict' | 'retry';

export interface ConsentState {
  readonly phase: ConsentPhase;
  /** The route's intent. The framing on screen is framingOf(state). */
  readonly intent: ConsentIntent;
  readonly captureApproved: boolean;
  readonly clientVersion: number;
  /** The server holds a grant at an older version: the renew framing. */
  readonly stale: boolean;
  /** status.currentVersion once a read validated it. */
  readonly version: number | null;
  readonly direction: 'clientOld' | 'serverOld' | null;
  /** submit_error was entered from consent_stale: consent.error.submit.renew (AG4-B3-02). */
  readonly submitFromStale: boolean;
  /** The request id of an Agree whose answer never arrived in this presentation (RA-145). */
  readonly ambiguous: string | null;
  /** The grant in flight. */
  readonly requestId: string | null;
  /** The read in flight; an answer with another seq is dropped. */
  readonly pending: { readonly seq: number; readonly cause: ReadCause } | null;
  readonly seq: number;
  /** ConsentChoicePair's offer counter: bumped each time the pair is offered again. */
  readonly offer: number;
  readonly outcome: ConsentOutcome | null;
}

export type ConsentEvent =
  | { readonly type: 'read'; readonly seq: number; readonly result: StatusRead }
  | { readonly type: 'agree'; readonly requestId: string }
  | { readonly type: 'decline' }
  | { readonly type: 'retry' }
  /** Close, the system back, or the top row's close: observed, never prevented (CMP-111). */
  | { readonly type: 'close' }
  | { readonly type: 'grantAnswer'; readonly requestId: string; readonly answer: GrantAnswer }
  | { readonly type: 'compensateAnswer'; readonly answer: CompensateAnswer }
  | { readonly type: 'ackDone' }
  | { readonly type: 'foreground' };

export type ConsentEffect =
  | { readonly type: 'read'; readonly seq: number }
  | { readonly type: 'grant'; readonly requestId: string; readonly intent: ConsentIntent }
  | { readonly type: 'compensate'; readonly requestId: string }
  | { readonly type: 'holdAck' }
  | { readonly type: 'settle'; readonly outcome: ConsentOutcome };

export interface Transition {
  readonly state: ConsentState;
  readonly effects: readonly ConsentEffect[];
}

const QUESTION: readonly ConsentPhase[] = ['consent_required', 'consent_stale'];

/** RA-101: a positive safe integer, or not a version at all. */
export function validVersion(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}

/** The framing on screen (AG4-B3-02): renew over a stale grant, whatever the route asked for. */
export function framingOf(state: ConsentState): ConsentIntent {
  return state.stale ? 'renew' : state.intent;
}

/** The pair is inert: a read, a grant or a withdrawal is in flight, or the machine is terminal. */
export function latched(state: ConsentState): boolean {
  if (state.phase === 'settled' || state.phase === 'submitting_grant' || state.phase === 'declining') return true;
  return state.pending !== null && state.pending.cause !== 'foreground';
}

export function initialState(o: {
  readonly intent: ConsentIntent;
  readonly captureApproved: boolean;
  readonly clientVersion: number;
  /** The adapter's pre-read (B3X-1 rule 1), when it presents the modal after one. */
  readonly initial?: StatusRead;
}): Transition {
  const base: ConsentState = {
    phase: 'checking',
    intent: o.intent,
    captureApproved: o.captureApproved,
    clientVersion: o.clientVersion,
    stale: false,
    version: null,
    direction: null,
    submitFromStale: false,
    ambiguous: null,
    requestId: null,
    pending: null,
    seq: 0,
    offer: 0,
    outcome: null,
  };
  if (o.initial) return applyRead({ ...base, pending: { seq: 0, cause: 'check' } }, o.initial);
  return read(base, 'check');
}

function read(state: ConsentState, cause: ReadCause, extra: Partial<ConsentState> = {}): Transition {
  const seq = state.seq + 1;
  return { state: { ...state, ...extra, seq, pending: { seq, cause } }, effects: [{ type: 'read', seq }] };
}

function settle(state: ConsentState, outcome: ConsentOutcome): Transition {
  return { state: { ...state, phase: 'settled', pending: null, outcome }, effects: [{ type: 'settle', outcome }] };
}

function to(state: ConsentState, phase: ConsentPhase, extra: Partial<ConsentState> = {}): Transition {
  return { state: { ...state, ...extra, phase, pending: null }, effects: [] };
}

function decline(state: ConsentState): Transition {
  if (state.ambiguous === null) return settle(state, 'declined');
  return { state: { ...state, phase: 'declining', pending: null }, effects: [{ type: 'compensate', requestId: state.ambiguous }] };
}

/** A read's answer, against the cause that asked for it. */
function applyRead(state: ConsentState, result: StatusRead): Transition {
  const cause = state.pending?.cause ?? 'check';
  const failSubmit = () => to(state, 'submit_error', { submitFromStale: state.stale, offer: state.offer + 1 });
  if (!result.ok || !validVersion(result.currentVersion)) {
    if (cause === 'foreground') return to(state, state.phase);
    if (cause === 'check') return to(state, 'check_error');
    return failSubmit();
  }
  const version = result.currentVersion;
  const current = result.granted && !result.stale;
  if (current) {
    if (cause === 'afterGrant' || cause === 'afterConflict') {
      return { state: { ...state, phase: 'granted_ack', pending: null, version, ambiguous: null }, effects: [{ type: 'holdAck' }] };
    }
    return settle({ ...state, version }, 'proceed');
  }
  const direction = version > state.clientVersion ? 'clientOld' : 'serverOld';
  if (cause === 'afterGrant') return failSubmit();
  if (cause === 'afterConflict') {
    if (version !== state.clientVersion) return to(state, 'needs_update', { version, direction });
    return failSubmit();
  }
  const stale = result.granted && result.stale;
  if (!state.captureApproved) return to(state, 'preview_only', { version, stale });
  if (version !== state.clientVersion) return to(state, 'needs_update', { version, direction, stale });
  return to(state, stale ? 'consent_stale' : 'consent_required', { version, stale, offer: cause === 'retry' ? state.offer + 1 : state.offer });
}

export function step(state: ConsentState, event: ConsentEvent): Transition {
  const none: Transition = { state, effects: [] };
  if (state.phase === 'settled') return none;
  const { phase } = state;
  switch (event.type) {
    case 'read':
      if (state.pending === null || state.pending.seq !== event.seq) return none;
      return applyRead(state, event.result);
    case 'agree': {
      if (!state.captureApproved || !QUESTION.includes(phase) || latched(state)) return none;
      const requestId = state.ambiguous ?? event.requestId;
      return {
        state: { ...state, phase: 'submitting_grant', pending: null, requestId },
        effects: [{ type: 'grant', requestId, intent: framingOf(state) }],
      };
    }
    case 'decline':
      if (latched(state)) return none;
      if (QUESTION.includes(phase) || phase === 'submit_error') return decline(state);
      return none;
    case 'retry':
      if (latched(state)) return none;
      if (phase === 'check_error') return read(state, 'check', { phase: 'checking' });
      if (phase === 'submit_error') return read(state, 'retry');
      if (phase === 'decline_error') return decline(state);
      return none;
    case 'close':
      switch (phase) {
        case 'consent_required':
        case 'consent_stale':
          return decline(state);
        case 'preview_only':
          return settle(state, 'unavailable');
        case 'needs_update':
          return settle(state, 'needsUpdate');
        case 'granted_ack':
          return settle(state, 'proceed');
        default:
          return settle(state, 'unknown');
      }
    case 'grantAnswer':
      if (phase !== 'submitting_grant' || event.requestId !== state.requestId) return none;
      if (event.answer === 'granted') {
        return { state: { ...state, phase: 'granted_ack', ambiguous: null }, effects: [{ type: 'holdAck' }] };
      }
      if (event.answer === 'conflict') return read(state, 'afterConflict');
      return read(state, 'afterGrant', { ambiguous: event.requestId });
    case 'compensateAnswer':
      if (phase !== 'declining') return none;
      if (event.answer === 'failed') return to(state, 'decline_error', { offer: state.offer + 1 });
      return settle(state, 'declined');
    case 'ackDone':
      return phase === 'granted_ack' ? settle(state, 'proceed') : none;
    case 'foreground':
      if (state.pending !== null) return none;
      if (QUESTION.includes(phase) || phase === 'preview_only' || phase === 'needs_update') return read(state, 'foreground');
      return none;
  }
}
