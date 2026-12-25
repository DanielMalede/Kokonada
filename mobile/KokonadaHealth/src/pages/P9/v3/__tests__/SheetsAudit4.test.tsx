// The last whole-prototype check (audit4, UI-1152 and UI-1153): the code sheet by action and by state (L1159-1207), the sign-out dialog
// with things not sent (L931-941), the deletion wait's two titles (L627-629), the "not me" of a deleted account (L934-936) and the
// small looks of two dialogs (L944, L1011). Every sheet is drawn by the real component over the real store.
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { flat, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { ErasureDialog, GlassButton, Glyph, Note, PrimaryButton, QuietButton, SheetHead } from '../../../../app/ui/primitives';
import { Field } from '../../../../app/ui/forms';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { DelPendScreen } from '../DelPendScreen';
import { RemoteScreen } from '../RemoteScreens';
import { ExpAuthDialog } from '../ExportSheets';
import { NotMeDialog } from '../PhoneSheets';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const Blank = () => null;

describe('the code sheet: one confirm per action, a cross, and the dead states (L1159-1207, UI-1153)', () => {
  const open = async (action: string, extra: object = {}, spy = false) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ sheet: { kind: 'stepup', back: { kind: 'exp' } }, stepUp: { action, sent: true, sendErr: null, err: null, busy: false, ...extra } } as never);
    const resend = spy ? jest.spyOn(h.s(), 'sendStepUpCode').mockResolvedValue(undefined as never) : null;
    const r = await h.mount(<Blank />);
    const sheet = r.root.findAll((n: Node) => n.props.testID === 'stepup-sheet' && typeof n.type === 'string')[0];
    return { h, r, sheet, resend };
  };
  const confirm = (sheet: Node) => sheet.findAllByType(GlassButton).filter((b) => b.props.testID === 'stepup-ok');

  it.each([
    ['delete', 'su.a.delete'], ['export', 'su.a.export'], ['password', 'su.a.password'], ['google_link', 'su.a.google_link'],
    ['google_unlink', 'su.a.google_unlink'], ['email', 'su.ok'],
  ] as const)('%s: the confirm button says what it does (the sentence above it names the same act); the email change, which the prototype names none for, says "confirm"', async (action, key) => {
    const { sheet } = await open(action);
    expect(confirm(sheet).map((b) => b.props.label)).toEqual([he(key)]);
    expect(sheet.findAllByType(GlassButton).map((b) => b.props.label)).toEqual([he(key), he('common.cancel')]);
  });

  it('a cross at the head closes it, as "cancel" does', async () => {
    const { h, sheet } = await open('export');
    const head = sheet.findAllByType(SheetHead);
    expect(head).toHaveLength(1);
    expect([head[0].props.title, head[0].props.closeLabel]).toEqual([he('su.title'), he('common.close')]);
    await act(async () => { head[0].props.onClose(); });
    await flushAll();
    expect([h.s().stepUp, h.s().sheet]).toEqual([null, { kind: 'exp' }]);
  });

  it.each([['su.err.locked', true], ['su.err.expired', true], ['su.err.blocked', false]] as const)('%s is a dead end: its words, no field and no "confirm", and a new code is offered %s', async (key, offers) => {
    const { sheet, resend } = await open('export', { err: { key } }, true);
    expect(sheet.findAllByType(Field)).toHaveLength(0);
    expect(confirm(sheet)).toHaveLength(0);
    expect(texts(sheet)).not.toContain(he('su.code.hint'));
    expect(sheet.findAllByType(Note).map((n) => [n.props.testID, n.props.children])).toEqual([['stepup-dead', he(key)]]);
    expect(sheet.findAllByType(QuietButton).map((b) => b.props.label)).toEqual([he('su.noMail')]); // "send a new code" is not a link here
    const cta = sheet.findAllByType(PrimaryButton).filter((b) => b.props.label === he('su.resend'));
    expect(cta).toHaveLength(offers ? 1 : 0);
    if (offers) {
      await act(async () => { cta[0].props.onPress(); });
      expect(resend).toHaveBeenCalledTimes(1);
    }
  });

  it('a new code ends the dead end: the field and "confirm" are back and the old words are gone', async () => {
    const { h, r } = await open('export', { err: { key: 'su.err.expired' } });
    expect(r.root.findAllByType(Field)).toHaveLength(0);
    await act(async () => { r.root.findAllByType(PrimaryButton).filter((b) => b.props.label === he('su.resend'))[0].props.onPress(); });
    await flushAll();
    expect(h.s().stepUp?.err).toBeNull();
    expect(r.root.findAllByType(Field).map((f) => f.props.testID)).toEqual(['stepup-code']);
    expect(texts(r.root)).not.toContain(he('su.err.expired'));
  });

  it('a wrong code is not a dead end: the field keeps it, its sentence is under it, and the link to a new code stays', async () => {
    const { sheet } = await open('export', { err: { key: 'su.err.wrong', vars: { n: 3 } } });
    expect(sheet.findAllByType(Field).map((f) => f.props.error)).toEqual([he('su.err.wrong', { n: 3 })]);
    expect(confirm(sheet)).toHaveLength(1);
    expect(sheet.findAllByType(QuietButton).map((b) => b.props.label)).toEqual([he('su.resend'), he('su.noMail')]);
  });

  it('too many codes sent: the field says so, and there is no link to ask for one more (L1198 "limit")', async () => {
    const { sheet } = await open('export', { err: { key: 'su.err.sends' } });
    expect(sheet.findAllByType(Field).map((f) => f.props.error)).toEqual([he('su.err.sends')]);
    expect(sheet.findAllByType(QuietButton).map((b) => b.props.label)).toEqual([he('su.noMail')]);
  });
});

describe('sign-out with things not sent: the prototype\'s dialog (L931-941, UI-1153)', () => {
  const open = async (state: object) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState(state as never));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    return { h, r, d: () => r.root.findAllByType(ErasureDialog)[0].props };
  };
  const REPORT = { momentId: 'm1', sentenceKey: 'rcpt.head.up', reason: 'wrong', lang: 'he' };

  it('a queued sentence report is named in the list, and the line about the requests still owed is there', async () => {
    const { d } = await open({ pendingReports: [REPORT] });
    expect([d().title, d().lines]).toEqual([he('logout.unsent'), expect.arrayContaining([he('logout.pendingReport'), he('logout.unsentSub')])]);
  });

  it('no export offer sits in it: it is the list and the two buttons (L938-939)', async () => {
    const { r } = await open({ pendingReports: [REPORT] });
    expect(r.root.findAllByType(Glyph).filter((g) => g.props.name === 'download')).toHaveLength(0);
  });

  it('"sign out anyway" is only for moments that were not uploaded; for requests the button says "sign out"', async () => {
    const reports = await open({ pendingReports: [REPORT] });
    expect([reports.d().confirm, reports.d().cancel]).toEqual([he('logout.go'), he('logout.stay')]);
    const moments = await open({ pendingMoments: [{}] });
    expect([moments.d().confirm, moments.d().cancel]).toEqual([he('logout.goAnyway'), he('logout.stay')]);
  });

  it('with nothing unsent the question and its export offer stay as they were', async () => {
    const { r, d } = await open({});
    expect([d().title, d().confirm]).toEqual([he('logout.title'), he('logout.go')]);
    expect(r.root.findAllByType(Glyph).filter((g) => g.props.name === 'download')).toHaveLength(1);
  });
});

describe('the deletion wait has a title for each state (L627, UI-1152)', () => {
  const show = async (deletion: object) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion, screen: 'delpend' } as never));
    return (await h.mount(<DelPendScreen />)).root;
  };
  const once = (root: Node, k: StrKey) => texts(root).split(he(k)).length - 1;
  const base = { receipt: null, since: '2026-12-01T10:00:00Z', check: 'idle' as const };

  it('queued, no try yet: it waits for a connection, said once', async () => {
    const root = await show({ ...base, phase: 'queued', tries: 0 });
    expect([once(root, 'delpend.waiting'), once(root, 'delpend.title')]).toEqual([1, 0]);
  });

  it('queued and tried: it is not done yet, and the sentence of the tries stands under that title', async () => {
    const root = await show({ ...base, phase: 'queued', tries: 2 });
    expect([once(root, 'delpend.waiting'), once(root, 'delpend.title')]).toEqual([0, 1]);
    expect(texts(root)).toContain('ניסינו פעמיים מאז');
  });

  it('under way: "deleting the account"; sent and not confirmed: not done yet', async () => {
    const busy = await show({ ...base, phase: 'busy', tries: 0 });
    expect([once(busy, 'delpend.busy'), once(busy, 'delpend.waiting')]).toEqual([1, 0]);
    const sent = await show({ ...base, phase: 'sent', receipt: 'kdr_1', tries: 0 });
    expect([once(sent, 'delpend.title'), once(sent, 'delpend.waiting')]).toEqual([1, 0]);
  });
});

describe('an account deleted from elsewhere (L934-936, UI-1152)', () => {
  it('"the deletion was not by me" opens support, and no other support button is added', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().endedRemotely('deleted');
    const r = await h.mount(<RemoteScreen />);
    expect(byTestId(r.root, 'remote-support')).toHaveLength(0);
    await press(r.root, he('remote.deleted.notme'));
    expect(h.s().sheet).toEqual({ kind: 'support' });
  });

  it.each(['signed_out', 'other_phone'] as const)('%s has no support button either: the prototype draws the screen without one', async (kind) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().endedRemotely(kind);
    const r = await h.mount(<RemoteScreen />);
    expect(byTestId(r.root, 'remote-support')).toHaveLength(0);
  });
});

describe('two dialogs whose buttons share the row equally (L944, L1011, UI-1153)', () => {
  it('"not me": cancel and the solid action are two halves', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'notme' });
    const r = await h.mount(<NotMeDialog />);
    const solid = r.root.findAllByType(PrimaryButton)[0];
    const glass = r.root.findAllByType(GlassButton)[0];
    expect([flat(solid.parent!).flex, flat(glass).flex]).toEqual([1, 1]);
  });

  it('the export\'s password: the same two halves, and "confirm" is not pressed with nothing typed', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    h.s().openSheet({ kind: 'expauth', then: 'export' });
    const r = await h.mount(<ExpAuthDialog />);
    const solid = r.root.findAllByType(PrimaryButton)[0];
    expect(flat(solid.parent!).flex).toBe(1);
    expect(solid.props.disabled).toBe(true);
  });
});
