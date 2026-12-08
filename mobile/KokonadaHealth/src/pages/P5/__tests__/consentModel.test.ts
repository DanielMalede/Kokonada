// P5's flow machine (charter §4, §8 Jest rows; spec §4). Pure: every row drives initialState/step and reads the state
// and the effects, so the rows pin what the page does on each answer without a renderer or a network.

import {
  framingOf,
  initialState,
  latched,
  step,
  type ConsentEffect,
  type ConsentEvent,
  type ConsentState,
  type StatusRead,
} from '../consentModel';

const N = 1;
const current: StatusRead = { ok: true, granted: true, stale: false, currentVersion: N };
const none: StatusRead = { ok: true, granted: false, stale: false, currentVersion: N };
const stale: StatusRead = { ok: true, granted: true, stale: true, currentVersion: N };
const failed: StatusRead = { ok: false };

type Run = { state: ConsentState; effects: ConsentEffect[] };

function start(o: { initial?: StatusRead; captureApproved?: boolean; intent?: 'connectHealth' | 'renew' | 'pairStrap'; clientVersion?: number } = {}): Run {
  const r = initialState({ intent: o.intent ?? 'connectHealth', captureApproved: o.captureApproved ?? true, clientVersion: o.clientVersion ?? N, initial: o.initial });
  return { state: r.state, effects: [...r.effects] };
}

function send(run: Run, event: ConsentEvent): Run {
  const r = step(run.state, event);
  return { state: r.state, effects: [...run.effects, ...r.effects] };
}

/** Answers the read in flight (the last read effect) with `result`. */
function answerRead(run: Run, result: StatusRead): Run {
  const reads = run.effects.filter((e): e is Extract<ConsentEffect, { type: 'read' }> => e.type === 'read');
  const last = reads[reads.length - 1];
  if (!last) throw new Error('no read in flight');
  return send(run, { type: 'read', seq: last.seq, result });
}

const count = (run: Run, type: ConsentEffect['type']) => run.effects.filter((e) => e.type === type).length;
const settled = (run: Run) => run.effects.filter((e): e is Extract<ConsentEffect, { type: 'settle' }> => e.type === 'settle').map((e) => e.outcome);

describe('consentModel: the pre-check (B3X-1 rule 1, RA-101)', () => {
  it('checking emits one read, and a current grant settles proceed without a question', () => {
    let run = start();
    expect(run.state.phase).toBe('checking');
    expect(count(run, 'read')).toBe(1);
    run = answerRead(run, current);
    expect(settled(run)).toEqual(['proceed']);
    expect(run.state.phase).toBe('settled');
  });

  it('a pre-read handed in by the adapter skips checking', () => {
    const run = start({ initial: none });
    expect(run.state.phase).toBe('consent_required');
    expect(count(run, 'read')).toBe(0);
  });

  it.each([
    ['granted × N+1 (client older)', { ok: true, granted: true, stale: false, currentVersion: N + 1 }],
    ['granted × N-1 is still current', { ok: true, granted: true, stale: false, currentVersion: 2 }],
  ] as const)('RA-101: a current server grant is ready whatever the client version (%s)', (_label, read) => {
    const run = answerRead(start({ clientVersion: 1 }), read);
    expect(settled(run)).toEqual(['proceed']);
  });

  it('RA-101: not granted × version ≠ N gives needs_update by direction', () => {
    const clientOld = answerRead(start({ clientVersion: 1 }), { ok: true, granted: false, stale: false, currentVersion: 2 });
    expect(clientOld.state.phase).toBe('needs_update');
    expect(clientOld.state.direction).toBe('clientOld');
    const serverOld = answerRead(start({ clientVersion: 3 }), { ok: true, granted: false, stale: false, currentVersion: 2 });
    expect(serverOld.state.direction).toBe('serverOld');
  });

  it.each([Infinity, 1.5, -1, 0, Number.MAX_SAFE_INTEGER + 2, '1', null])('RA-101: currentVersion %p is check_error', (v) => {
    const run = answerRead(start(), { ok: true, granted: false, stale: false, currentVersion: v });
    expect(run.state.phase).toBe('check_error');
  });

  it('a failed read is check_error; Try again reads again; Close settles unknown', () => {
    let run = answerRead(start(), failed);
    expect(run.state.phase).toBe('check_error');
    run = send(run, { type: 'retry' });
    expect(run.state.phase).toBe('checking');
    expect(count(run, 'read')).toBe(2);
    run = answerRead(run, failed);
    run = send(run, { type: 'close' });
    expect(settled(run)).toEqual(['unknown']);
  });

  it('RA-102a: back during checking settles unknown, never declined', () => {
    const run = send(start(), { type: 'close' });
    expect(settled(run)).toEqual(['unknown']);
  });

  it('a stale grant is consent_stale with the renew framing, whatever the route intent (AG4-B3-02)', () => {
    const run = answerRead(start({ intent: 'pairStrap' }), stale);
    expect(run.state.phase).toBe('consent_stale');
    expect(framingOf(run.state)).toBe('renew');
  });
});

describe('consentModel: capture not approved (DEC-192 ruling 8, item 58, RA-134)', () => {
  it('a missing grant shows preview_only, never the question', () => {
    const run = answerRead(start({ captureApproved: false }), none);
    expect(run.state.phase).toBe('preview_only');
  });

  it('a current grant still settles proceed (G11P on the owner existing grant)', () => {
    expect(settled(answerRead(start({ captureApproved: false }), current))).toEqual(['proceed']);
  });

  it('RA-134: back or Close in preview_only settles unavailable, never declined', () => {
    const run = send(answerRead(start({ captureApproved: false }), none), { type: 'close' });
    expect(settled(run)).toEqual(['unavailable']);
  });

  it('Agree and Decline do nothing in preview_only: no grant, no withdrawal, no settle', () => {
    let run = answerRead(start({ captureApproved: false }), none);
    run = send(run, { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'decline' });
    expect(count(run, 'grant')).toBe(0);
    expect(count(run, 'compensate')).toBe(0);
    expect(settled(run)).toEqual([]);
    expect(run.state.phase).toBe('preview_only');
  });
});

describe('consentModel: the question (RA-102, item 24)', () => {
  it('Decline from a question settles declined with no network call', () => {
    const run = send(start({ initial: none }), { type: 'decline' });
    expect(settled(run)).toEqual(['declined']);
    expect(count(run, 'grant') + count(run, 'compensate')).toBe(0);
  });

  it('back with the question shown settles declined', () => {
    expect(settled(send(start({ initial: none }), { type: 'close' }))).toEqual(['declined']);
  });

  it('RA-102: Decline then Agree sends 0 POSTs; a double Agree sends 1', () => {
    const a = send(send(start({ initial: none }), { type: 'decline' }), { type: 'agree', requestId: 'r1' });
    expect(count(a, 'grant')).toBe(0);
    const b = send(send(start({ initial: none }), { type: 'agree', requestId: 'r1' }), { type: 'agree', requestId: 'r2' });
    expect(count(b, 'grant')).toBe(1);
    expect(latched(b.state)).toBe(true);
  });

  it('the grant declares the framing on screen, never the route intent (AG4-B3-02)', () => {
    const run = send(answerRead(start({ intent: 'connectHealth' }), stale), { type: 'agree', requestId: 'r1' });
    expect(run.effects.find((e) => e.type === 'grant')).toEqual({ type: 'grant', requestId: 'r1', intent: 'renew' });
  });

  it('granted → granted_ack → proceed after the hold', () => {
    let run = send(start({ initial: none }), { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'grantAnswer', requestId: 'r1', answer: 'granted' });
    expect(run.state.phase).toBe('granted_ack');
    expect(count(run, 'holdAck')).toBe(1);
    run = send(run, { type: 'ackDone' });
    expect(settled(run)).toEqual(['proceed']);
  });

  it('back during submitting settles unknown', () => {
    const run = send(send(start({ initial: none }), { type: 'agree', requestId: 'r1' }), { type: 'close' });
    expect(settled(run)).toEqual(['unknown']);
  });

  it('a re-check during submit is suppressed: the grant answer wins (RA-102c)', () => {
    let run = send(start({ initial: none }), { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'foreground' });
    expect(count(run, 'read')).toBe(0);
    run = send(run, { type: 'grantAnswer', requestId: 'r1', answer: 'granted' });
    expect(run.state.phase).toBe('granted_ack');
  });

  it('an answer for another request id is dropped', () => {
    const run = send(send(start({ initial: none }), { type: 'agree', requestId: 'r1' }), { type: 'grantAnswer', requestId: 'old', answer: 'granted' });
    expect(run.state.phase).toBe('submitting_grant');
  });
});

describe('consentModel: submit_error (AG4-B3-01 A, RA-138, RA-145)', () => {
  function ambiguous(initial: StatusRead = none, intent: 'connectHealth' | 'renew' = 'connectHealth'): Run {
    let run = send(start({ initial, intent }), { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'grantAnswer', requestId: 'r1', answer: 'failed' });
    expect(count(run, 'read')).toBe(1); // the bound re-reads
    return answerRead(run, initial);
  }

  it('a failed grant re-reads; a recorded grant gives granted_ack', () => {
    let run = send(start({ initial: none }), { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'grantAnswer', requestId: 'r1', answer: 'failed' });
    run = answerRead(run, current);
    expect(run.state.phase).toBe('granted_ack');
  });

  it('a failed grant with no grant on re-read is submit_error, first framing without the renew notice', () => {
    const run = ambiguous();
    expect(run.state.phase).toBe('submit_error');
    expect(run.state.submitFromStale).toBe(false);
  });

  it('RA-138: submit_error entered from consent_stale carries the renew notice, whatever the route intent', () => {
    const run = ambiguous(stale, 'connectHealth');
    expect(run.state.submitFromStale).toBe(true);
  });

  it('Try again from submit_error re-reads with 0 grant POSTs, then returns to the question', () => {
    let run = send(ambiguous(), { type: 'retry' });
    expect(latched(run.state)).toBe(true);
    run = answerRead(run, none);
    expect(count(run, 'grant')).toBe(1);
    expect(run.state.phase).toBe('consent_required');
    expect(run.state.offer).toBeGreaterThan(0);
  });

  it('Try again that finds the grant recorded settles proceed', () => {
    expect(settled(answerRead(send(ambiguous(), { type: 'retry' }), current))).toEqual(['proceed']);
  });

  it('Try again whose read fails stays submit_error and offers the pair again', () => {
    const before = ambiguous();
    const run = answerRead(send(before, { type: 'retry' }), failed);
    expect(run.state.phase).toBe('submit_error');
    expect(run.state.offer).toBeGreaterThan(before.state.offer);
  });

  it('item 24: Decline from submit_error sends one compensating call carrying the request id', () => {
    const run = send(ambiguous(), { type: 'decline' });
    expect(run.state.phase).toBe('declining');
    expect(run.effects.filter((e) => e.type === 'compensate')).toEqual([{ type: 'compensate', requestId: 'r1' }]);
  });

  it('RA-145: ambiguous Agree → Try again → question → Decline sends 1 POST carrying compensates', () => {
    let run = answerRead(send(ambiguous(), { type: 'retry' }), none);
    run = send(run, { type: 'decline' });
    expect(run.effects.filter((e) => e.type === 'compensate')).toEqual([{ type: 'compensate', requestId: 'r1' }]);
  });

  it('a second Agree after an ambiguous one reuses its request id', () => {
    let run = answerRead(send(ambiguous(), { type: 'retry' }), none);
    run = send(run, { type: 'agree', requestId: 'r2' });
    expect(run.effects.filter((e) => e.type === 'grant').map((e) => (e as { requestId: string }).requestId)).toEqual(['r1', 'r1']);
  });

  it.each(['compensated', 'notRecorded', 'alreadyWithdrawn', 'superseded'] as const)('a confirmation (%s) settles declined', (answer) => {
    const run = send(send(ambiguous(), { type: 'decline' }), { type: 'compensateAnswer', answer });
    expect(settled(run)).toEqual(['declined']);
  });

  it('an unconfirmed withdrawal is decline_error: Try again retries it, Close settles unknown', () => {
    let run = send(send(ambiguous(), { type: 'decline' }), { type: 'compensateAnswer', answer: 'failed' });
    expect(run.state.phase).toBe('decline_error');
    run = send(run, { type: 'agree', requestId: 'r9' });
    expect(count(run, 'grant')).toBe(1); // decline_error offers no Agree
    run = send(run, { type: 'retry' });
    expect(count(run, 'compensate')).toBe(2);
    run = send(run, { type: 'compensateAnswer', answer: 'failed' });
    run = send(run, { type: 'close' });
    expect(settled(run)).toEqual(['unknown']);
  });

  it('a 409 re-reads: versions apart give needs_update, otherwise submit_error', () => {
    let run = send(start({ initial: none }), { type: 'agree', requestId: 'r1' });
    run = send(run, { type: 'grantAnswer', requestId: 'r1', answer: 'conflict' });
    const moved = answerRead(run, { ok: true, granted: false, stale: false, currentVersion: 2 });
    expect(moved.state.phase).toBe('needs_update');
    const same = answerRead(run, none);
    expect(same.state.phase).toBe('submit_error');
    // a 409 was an answer: nothing recorded, so a later Decline needs no compensating call
    expect(count(send(same, { type: 'decline' }), 'compensate')).toBe(0);
  });
});

describe('consentModel: foreground, terminal and late answers', () => {
  it('a foreground re-read in a question state follows a withdrawal or grant made elsewhere', () => {
    let run = send(start({ initial: none }), { type: 'foreground' });
    expect(count(run, 'read')).toBe(1);
    run = answerRead(run, current);
    expect(settled(run)).toEqual(['proceed']);
  });

  it('a failed foreground read keeps the question', () => {
    const run = answerRead(send(start({ initial: none }), { type: 'foreground' }), failed);
    expect(run.state.phase).toBe('consent_required');
  });

  it('a read answer that is not the one in flight is dropped', () => {
    let run = send(start({ initial: none }), { type: 'foreground' });
    run = send(run, { type: 'read', seq: 999, result: current });
    expect(settled(run)).toEqual([]);
  });

  it('after a settle every event is ignored and nothing settles twice', () => {
    let run = send(start({ initial: none }), { type: 'decline' });
    for (const e of [{ type: 'agree', requestId: 'x' }, { type: 'close' }, { type: 'retry' }, { type: 'foreground' }, { type: 'ackDone' }] as const) run = send(run, e);
    expect(settled(run)).toEqual(['declined']);
    expect(count(run, 'grant')).toBe(0);
  });

  it('needs_update closes with needsUpdate; granted_ack closes with proceed', () => {
    const nu = send(answerRead(start({ clientVersion: 1 }), { ok: true, granted: false, stale: false, currentVersion: 2 }), { type: 'close' });
    expect(settled(nu)).toEqual(['needsUpdate']);
    let ack = send(start({ initial: none }), { type: 'agree', requestId: 'r1' });
    ack = send(send(ack, { type: 'grantAnswer', requestId: 'r1', answer: 'granted' }), { type: 'close' });
    expect(settled(ack)).toEqual(['proceed']);
  });
});
