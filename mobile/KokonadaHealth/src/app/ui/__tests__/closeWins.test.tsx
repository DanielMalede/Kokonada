// RA-9: a layer the person closes falls for 240 ms and the store hears when it is down. The person has closed it from the press on: an
// answer that lands during the fall does what it does for a closed sheet. Nothing is shared, and no sheet comes up in its place.
import React from 'react';
import { BackHandler } from 'react-native';
import * as supportAddress from '../../../i18n/v3/supportAddress';
import { t, type StrKey } from '../../../i18n/v3/t';
import { SetPlanSheet } from '../../../pages/P2/v3/BoardSheets';
import type { Sheet } from '../../../state/v3/appStore';
import { closing, openKind } from '../../../state/v3/openSheet';
import { accountMount, act, byTestId, flushAll, typeInto } from './__fixtures__/accountMount';
import { harness } from './__fixtures__/harness';
import { button, fallen, press, texts, type Node } from './__fixtures__/rt';

const he = (k: StrKey) => t(k, 'he');
const Blank = () => null;
/** Until the layer stands: one closed before its frost is on it was never seen, and does not fall. */
const up = fallen;

/** The next call of `name` waits until it is let go, and then does what it always did. */
function held(on: object, name: string) {
  let go!: () => void;
  const until = new Promise<void>((ok) => { go = ok; });
  const real = (on as Record<string, (...a: unknown[]) => unknown>)[name].bind(on);
  const spy = jest.spyOn(on as never, name as never).mockImplementationOnce((async (...a: unknown[]) => { await until; return real(...a); }) as never);
  return { spy, go };
}
async function laidOut(root: Node) {
  const body = root.findAll((n) => n.props.testID === 'sheet-body' && typeof n.type === 'string')[0];
  await act(() => body.props.onLayout({ nativeEvent: { layout: { height: 300 } } }));
}
/** The person closes it, and the answer comes at the start of its fall: in one turn, so no slow machine lets the fall end first. */
async function closedThen(h: { s(): { sheet: Sheet | null } }, close: () => void, answer: () => void) {
  const { sheet } = h.s();
  await act(() => { close(); expect(h.s().sheet).toBe(sheet); answer(); });
  await flushAll();
}
async function phone(newPhone = false) {
  const h = await accountMount({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
  h.lock.can = 'none_enrolled';
  const seen: (string | null)[] = [];
  h.store.subscribe((s, was) => { if (s.sheet !== was.sheet) seen.push(s.sheet?.kind ?? null); });
  const r = await h.mount(<Blank />);
  /** Only the server knows that this phone is new to the account. */
  const serverWantsCode = () => { jest.spyOn(h.account as never, 'needsStepUp' as never).mockReturnValue(true as never); };
  if (newPhone) serverWantsCode();
  return { h, root: r.root, seen, serverWantsCode };
}
afterEach(() => { jest.restoreAllMocks(); });

describe('closed by the person while an answer is out', () => {
  it('the export\'s password dialog: a password accepted during its fall shares nothing, and no sheet comes back', async () => {
    const { h, root, seen } = await phone();
    h.lock.can = 'ok';
    await act(() => h.s().openSheet({ kind: 'exp' }));
    await act(async () => { await h.s().exportAll(); });
    h.lock.can = 'none_enrolled';
    h.account.clock += 10 * 60_000;
    await press(root, he('exp.share'));
    await flushAll();
    expect(h.s().sheet?.kind).toBe('expauth');
    await up();
    await typeInto(root, he('expauth.password'), h.account.password);
    const check = held(h.account, 'confirmIdentity');
    await press(root, he('expauth.ok'));
    expect(check.spy).toHaveBeenCalledTimes(1);
    seen.length = 0;
    await closedThen(h, () => button(root, he('common.cancel')).props.onPress(), check.go);
    await fallen();
    expect(h.phone.exportShared).toEqual([]);
    expect(seen).toEqual([null]);
  });

  it.each([['made', false], ['refused until a code is given', true]])('the same dialog before there is a file: the export is %s during the fall, and no sheet comes back', async (_n, code) => {
    const { h, root, seen, serverWantsCode } = await phone();
    await act(() => h.s().openSheet({ kind: 'expauth', then: 'export' }));
    await up();
    await typeInto(root, he('expauth.password'), h.account.password);
    const made = held(h.account, 'exportData');
    await press(root, he('expauth.ok'));
    await flushAll();
    expect(made.spy).toHaveBeenCalledTimes(1);
    if (code) serverWantsCode();
    seen.length = 0;
    await closedThen(h, () => button(root, he('common.cancel')).props.onPress(), made.go);
    await fallen();
    expect(seen).toEqual([null]);
    expect(h.s().stepUp).toBeNull();
    expect(h.s().exportView.phase).toBe(code ? 'idle' : 'ready');
    expect(h.s().toast?.key).toBe(code ? 'exp.notConfirmed' : 'exp.readyLater');
  });

  it.each(['exp', 'rights'] as const)('%s: the phone turns out to have no screen lock, and the password is not asked for', async (kind) => {
    const { h, root, seen } = await phone();
    await act(() => h.s().openSheet({ kind }));
    await flushAll();
    await laidOut(root);
    const lock = held(h.lock, 'canAuthenticate');
    await press(root, he(kind === 'exp' ? 'exp.go' : 'rights.copy'));
    expect(lock.spy).toHaveBeenCalledTimes(1);
    seen.length = 0;
    await closedThen(h, () => byTestId(root, 'sheet-close')[0].props.onPress(), lock.go);
    await fallen();
    expect(seen).toEqual([null]);
  });

  // Not the unlinking: nothing closes its dialog while it is out.
  it.each<[Sheet['kind'], string, (s: any) => Promise<unknown>]>([
    ['pwchg', 'changePassword', (s) => s.changePassword('the old sentence', 'a brand new sentence')],
    ['emchg', 'requestEmailChange', (s) => s.requestEmailChange('the old sentence', 'new@example.com')],
    ['glinkacct', 'linkGoogle', (s) => s.linkGoogle()],
  ])('%s: the server asks for a code during the fall, and no code is mailed or asked for', async (kind, call, ask) => {
    const { h, root, seen } = await phone(true);
    const mail = jest.spyOn(h.account, 'stepUpCode');
    await act(() => h.s().openSheet({ kind } as never));
    await flushAll();
    await laidOut(root);
    await up();
    const out = held(h.account, call);
    let done!: Promise<unknown>;
    await act(() => { done = ask(h.s()); });
    await flushAll();
    expect(out.spy).toHaveBeenCalledTimes(1);
    seen.length = 0;
    await closedThen(h, () => byTestId(root, 'sheet-close')[0].props.onPress(), out.go);
    await done;
    await fallen();
    expect(seen).toEqual([null]);
    expect(h.s().stepUp).toBeNull();
    expect(mail).not.toHaveBeenCalled();
  });

  // RA-14: the cancel came while the phone was still asked for its lock, and the account was deleted all the same.
  it.each([
    ['cancel', true], ['the back button', true], ['the scrim', true],
    ['cancel', false], ['the back button', false], ['the scrim', false],
  ])('the deletion, pressed together with %s (online: %s): it is not sent, and nothing waits to be', async (way, online) => {
    const hardware: (() => unknown)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => { const go = () => fn({} as never); hardware.push(go); return { remove: () => { hardware.splice(hardware.indexOf(go), 1); } } as never; });
    const { h, root, seen } = await phone();
    h.lock.can = 'ok';
    if (!online) h.store.setState({ online: false });
    await act(() => h.s().openSheet({ kind: 'del' }));
    await up();
    const lock = held(h.lock, 'canAuthenticate');
    const sent = jest.spyOn(h.account, 'deleteAccount');
    const del = button(root, he('del.go')).props.onPress;
    const close = { cancel: button(root, he('common.cancel')).props.onPress, 'the back button': hardware[hardware.length - 1], 'the scrim': byTestId(root, 'scrim')[0].props.onPress }[way as 'cancel'];
    seen.length = 0;
    await closedThen(h, () => { del(); close(); }, lock.go); // both in one turn, before the dialog is drawn busy
    await fallen();
    expect(lock.spy).toHaveBeenCalledTimes(1);
    expect(sent).not.toHaveBeenCalled();
    expect(seen).toEqual([null]);
    expect([h.s().screen === 'delpend', h.s().deletion.phase, h.s().toast?.key]).toEqual([false, 'idle', 'del.notConfirmed']);
  });
  it('the deletion is busy from the press on: a cancel after it is refused', async () => {
    const { h, root } = await phone();
    h.lock.can = 'ok';
    await act(() => h.s().openSheet({ kind: 'del' }));
    await up();
    const lock = held(h.lock, 'canAuthenticate');
    await press(root, he('del.go'));
    expect(texts(root)).toContain(he('delpend.busy'));
    await act(() => byTestId(root, 'scrim')[0].props.onPress());
    await fallen();
    expect(h.s().sheet?.kind).toBe('del');
    await act(() => lock.go());
  });
  it.each<[string, (h: any) => void]>([
    ['the person says no to the phone', (h) => { h.lock.can = 'ok'; jest.spyOn(h.lock, 'authenticate').mockResolvedValue('cancel'); }],
    ['the phone cannot ask', (h) => { h.lock.can = 'ok'; jest.spyOn(h.lock, 'authenticate').mockResolvedValue('error'); }],
    ['asking throws', (h) => { jest.spyOn(h.lock, 'canAuthenticate').mockRejectedValue(new Error('x')); }],
    ['there is no lock and no password yet', () => undefined],
  ])('the deletion, when %s: the dialog is free again and can be cancelled', async (_n, way) => {
    const { h, root } = await phone();
    await act(() => h.s().openSheet({ kind: 'del' }));
    await up();
    way(h);
    await press(root, he('del.go'));
    await flushAll();
    expect(texts(root)).not.toContain(he('delpend.busy'));
    await act(() => byTestId(root, 'scrim')[0].props.onPress());
    await fallen();
    expect(h.s().sheet).toBeNull();
  });

  // The store's half: what an answer does by where the deletion was started and what became of that dialog.
  it.each([
    ['its dialog closed', 'del', true, true, 'cancelled', null],
    ['its dialog still open', 'del', false, true, 'stepup', 'stepup'],
    ['started with no dialog (the waiting page, a queued one)', null, false, true, 'stepup', 'stepup'],
    ['accepted, its dialog closed', 'del', true, false, 'done', null],
  ] as const)('the deletion: %s', async (_n, kind, close, code, outcome, sheet) => {
    const { h } = await phone(code);
    if (kind) await act(() => h.s().openSheet({ kind }));
    const out = held(h.account, 'deleteAccount');
    let done!: Promise<unknown>;
    await act(() => { done = h.s().deleteAccount({ password: h.account.password }); });
    await flushAll();
    expect(out.spy).toHaveBeenCalledTimes(1);
    if (close) await act(() => h.s().closeSheet());
    await act(() => out.go());
    expect(await done).toBe(outcome);
    await flushAll();
    expect(h.s().sheet?.kind ?? null).toBe(sheet);
  });

  // RA-15
  it('the export\'s "share": the sheet closed while the phone is asked for its lock, no password is asked for', async () => {
    const { h, root, seen } = await phone();
    h.lock.can = 'ok';
    await act(() => h.s().openSheet({ kind: 'exp' }));
    await act(async () => { await h.s().exportAll(); });
    h.lock.can = 'none_enrolled';
    h.account.clock += 10 * 60_000;
    await laidOut(root);
    const lock = held(h.lock, 'canAuthenticate');
    await press(root, he('exp.share'));
    expect(lock.spy).toHaveBeenCalledTimes(1);
    seen.length = 0;
    await closedThen(h, () => byTestId(root, 'sheet-close')[0].props.onPress(), lock.go);
    await fallen();
    expect(seen).toEqual([null]);
    expect(h.phone.exportShared).toEqual([]);
  });
  it.each([['support', [null]], [null, ['nomail']]] as const)('writing to support from %s with no mail app', async (kind, after) => {
    const { h, root, seen } = await phone();
    h.phone.mail = false;
    jest.spyOn(supportAddress, 'addressIsSet').mockReturnValue(true);
    if (kind) { await act(() => h.s().openSheet({ kind })); await laidOut(root); }
    const mail = held(h.phone, 'openMail');
    await act(() => { void h.s().writeSupport('mail'); });
    expect(mail.spy).toHaveBeenCalledTimes(1);
    seen.length = 0;
    if (kind) await closedThen(h, () => byTestId(root, 'sheet-close')[0].props.onPress(), mail.go);
    else { await act(() => mail.go()); await flushAll(); }
    await fallen();
    expect(seen).toEqual(after);
  });

  // The ruling for a file that is being made: its sheet may be closed, so the code is asked for, or the export would be lost without a word.
  it.each(['exp', 'rights'] as const)('%s closed while the file is made, and the server wants a code: it is asked for', async (kind) => {
    const { h, root } = await phone(true);
    h.lock.can = 'ok';
    await act(() => h.s().openSheet({ kind }));
    await flushAll();
    await laidOut(root);
    const made = held(h.account, 'exportData');
    await press(root, he(kind === 'exp' ? 'exp.go' : 'rights.copy'));
    await flushAll();
    expect(made.spy).toHaveBeenCalledTimes(1);
    await closedThen(h, () => byTestId(root, 'sheet-close')[0].props.onPress(), made.go);
    await fallen();
    expect(h.s().sheet).toEqual({ kind: 'stepup', back: { kind: 'exp' } });
  });

  it('the plan: a save that fails during the fall is said in a toast, as it is once the sheet is gone', async () => {
    const h = await harness();
    h.store.setState({ sheet: { kind: 'setplan' } as never });
    const r = await h.mount(<SetPlanSheet />);
    await flushAll();
    await laidOut(r.root);
    let answer!: (v: string) => void;
    jest.spyOn(h.s(), 'editPlan').mockReturnValue(new Promise((ok) => { answer = ok as never; }) as never);
    await press(r.root, he('plan.save'));
    await closedThen(h, () => byTestId(r.root, 'sheet-close')[0].props.onPress(), () => answer('conflict'));
    expect(h.s().toast?.key).toBe('plan.conflict');
  });
});

describe('the mark of a closed sheet', () => {
  it('a close that the fall under way does not take marks nothing: the sheet that took its place comes up open (RA-16)', async () => {
    const { h, root } = await phone();
    await act(() => h.s().openSheet({ kind: 'exp' }));
    await flushAll();
    await laidOut(root);
    const next: Sheet = { kind: 'exp' };
    await act(() => {
      const close = byTestId(root, 'sheet-close')[0].props.onPress;
      close();
      h.store.setState({ sheet: next });
      close();
    });
    await fallen();
    expect(h.s().sheet).toBe(next);
    expect(openKind(h.s())).toBe('exp');
  });
  it('is the sheet\'s own: another one of the same kind is open', () => {
    const one: Sheet = { kind: 'exp' };
    expect(openKind({ sheet: one })).toBe('exp');
    closing.mark(one);
    expect(openKind({ sheet: one })).toBeUndefined();
    expect(openKind({ sheet: { kind: 'exp' } })).toBe('exp');
    closing.clear(one);
    expect(openKind({ sheet: one })).toBe('exp');
    expect(openKind({ sheet: null })).toBeUndefined();
  });
});
