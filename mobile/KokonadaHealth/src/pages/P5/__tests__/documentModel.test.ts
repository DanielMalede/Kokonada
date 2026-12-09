// What P5 draws in each state (spec §2.1, §3, §4), from the machine's state and the regulated-text source.

import { initialState, step, type ConsentState, type StatusRead } from '../consentModel';
import { documentView, regulated, screenView } from '../documentModel';

const none: StatusRead = { ok: true, granted: false, stale: false, currentVersion: 1 };
const stale: StatusRead = { ok: true, granted: true, stale: true, currentVersion: 1 };

function at(o: { initial?: StatusRead; captureApproved?: boolean } = {}): ConsentState {
  return initialState({ intent: 'connectHealth', captureApproved: o.captureApproved ?? true, clientVersion: 1, initial: o.initial }).state;
}
function submitError(initial: StatusRead): ConsentState {
  let s = at({ initial });
  s = step(s, { type: 'agree', requestId: 'r1' }).state;
  s = step(s, { type: 'grantAnswer', requestId: 'r1', answer: 'failed' }).state;
  return step(s, { type: 'read', seq: s.pending!.seq, result: initial }).state;
}
const keyOf = (p: { key: string } | null | undefined) => p?.key ?? null;

describe('regulated()', () => {
  it('draft gives the draft words, with the ICU version filled in', () => {
    expect(regulated('consent.version', 'draft', { version: 3 })).toEqual({ kind: 'text', key: 'consent.version', text: 'Version 3' });
  });
  it('held, or a key with no draft proposal, gives a held slot at its budget', () => {
    expect(regulated('consent.agree', 'held')).toMatchObject({ kind: 'held', key: 'consent.agree', budget: { role: 'cta' } });
    expect(regulated('consent.subtitle.pairStrap', 'draft')).toMatchObject({ kind: 'held' });
  });
});

describe('documentView() draft carries no open placeholder', () => {
  it('no block of the draft document holds a bracketed ⟦…⟧ placeholder, and no section is left empty', () => {
    const view = documentView('draft', ['heart_rate', 'sleep']);
    if (view.kind !== 'blocks') throw new Error('expected blocks');
    const text = view.blocks.map((b) => ('text' in b ? b.text : b.items.map((i) => i.text).join(' '))).join('\n');
    expect(text).not.toMatch(/[⟦⟧]/);
    for (let i = 0; i < view.blocks.length; i += 1) {
      if (view.blocks[i].kind === 'heading') expect(view.blocks[i + 1]?.kind).not.toBe('heading');
    }
  });
});

describe('documentView()', () => {
  it('draft: the sections, with the category list exactly the categories sent, in order', () => {
    const view = documentView('draft', ['heart_rate', 'sleep']);
    if (view.kind !== 'blocks') throw new Error('expected blocks');
    const lists = view.blocks.filter((b) => b.kind === 'list');
    expect(lists).toEqual([{ kind: 'list', items: [{ text: 'Heart rate' }, { text: 'Sleep' }] }]);
    expect(view.blocks.filter((b) => b.kind === 'heading').length).toBeLessThanOrEqual(7);
  });
  it('a category the draft has no label for is still listed (shown equals sent, CMP-075)', () => {
    const view = documentView('draft', ['new_type']);
    if (view.kind !== 'blocks') throw new Error('expected blocks');
    expect(view.blocks.find((b) => b.kind === 'list')).toEqual({ kind: 'list', items: [{ text: 'new_type' }] });
  });
  it('held: held sections', () => {
    expect(documentView('held', ['heart_rate'])).toEqual({ kind: 'held', sections: 7 });
  });
});

describe('screenView()', () => {
  it('checking: the status line only', () => {
    const v = screenView(at(), 'draft');
    expect(v.status).toBe('checking');
    expect(v.title).toBeNull();
    expect(v.footer.kind).toBe('none');
  });

  it('preview_only (draft): title.first, the AI line, the notice and the marker; no "You chose" framing and no proposed-version line (its number is open until M4); Close, no pair', () => {
    const v = screenView(at({ initial: none, captureApproved: false }), 'draft');
    expect(keyOf(v.title)).toBe('consent.title.first');
    expect(keyOf(v.aiLine)).toBe('legal.aiDisclosure.short');
    expect(v.subtitle).toBeNull();
    expect(v.notice).toMatchObject({ key: 'consent.notice.unavailable' });
    expect(keyOf(v.marker)).toBe('consent.preview.marker');
    expect(v.version).toBeNull();
    expect(v.document).toBe(true);
    expect(v.footer.kind).toBe('close');
  });

  it('consent_required: the pair, Decline first, and no marker', () => {
    const v = screenView(at({ initial: none }), 'draft');
    expect(v.footer).toMatchObject({ kind: 'pair', decline: { key: 'consent.decline' }, agree: { key: 'consent.agree' } });
    expect(v.marker).toBeNull();
    expect(keyOf(v.version)).toBe('consent.version');
  });

  it('consent_stale: the renew framing', () => {
    const v = screenView(at({ initial: stale }), 'draft');
    expect(keyOf(v.title)).toBe('consent.title.renew');
    expect(keyOf(v.subtitle)).toBe('consent.subtitle.renew');
  });

  it('RA-138: submit_error from stale shows the renew erase notice above Decline + Try again; first does not', () => {
    const renew = screenView(submitError(stale), 'draft');
    expect(renew.notice).toMatchObject({ key: 'consent.error.submit.renew' });
    expect(renew.footer.kind).toBe('retryPair');
    const first = screenView(submitError(none), 'draft');
    expect(first.notice).toMatchObject({ key: 'consent.error.submit' });
  });

  it('decline_error: its notice, Try again and Close, and no Agree', () => {
    let s = submitError(none);
    s = step(s, { type: 'decline' }).state;
    s = step(s, { type: 'compensateAnswer', answer: 'failed' }).state;
    const v = screenView(s, 'draft');
    expect(v.notice).toMatchObject({ key: 'consent.error.decline' });
    expect(v.footer.kind).toBe('retryClose');
  });

  it('granted_ack: the ack for the framing replaces the pair', () => {
    let s = at({ initial: none });
    s = step(s, { type: 'agree', requestId: 'r1' }).state;
    s = step(s, { type: 'grantAnswer', requestId: 'r1', answer: 'granted' }).state;
    expect(screenView(s, 'draft').footer).toMatchObject({ kind: 'ack', text: { key: 'consent.ack.connectHealth' } });
  });

  it('needs_update: title and body by direction, no document, Close', () => {
    const s = initialState({ intent: 'connectHealth', captureApproved: true, clientVersion: 1, initial: { ok: true, granted: false, stale: false, currentVersion: 2 } }).state;
    const v = screenView(s, 'draft');
    expect(keyOf(v.title)).toBe('consent.needsUpdate.clientOld.title');
    expect(keyOf(v.body)).toBe('consent.needsUpdate.clientOld.body');
    expect(v.document).toBe(false);
    expect(v.footer.kind).toBe('close');
  });

  it('check_error: the check error and Close', () => {
    const s = initialState({ intent: 'connectHealth', captureApproved: true, clientVersion: 1, initial: { ok: false } }).state;
    const v = screenView(s, 'draft');
    expect(v.checkError).toBe(true);
    expect(v.footer.kind).toBe('close');
  });

  it('submitting: the pair stays and is latched, with the submitting status', () => {
    const s = step(at({ initial: none }), { type: 'agree', requestId: 'r1' }).state;
    const v = screenView(s, 'draft');
    expect(v.footer.kind).toBe('pair');
    expect(v.status).toBe('submitting');
    expect(v.latched).toBe(true);
  });
});
