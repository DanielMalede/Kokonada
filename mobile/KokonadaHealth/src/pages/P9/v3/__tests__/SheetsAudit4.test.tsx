// The last whole-prototype check (audit4, UI-1152 and UI-1153): the code sheet by action and by state (L1159-1207), the sign-out dialog
// with things not sent (L931-941), the deletion wait's two titles (L627-629), the "not me" of a deleted account (L934-936) and the
// small looks of two dialogs (L944, L1011). Every sheet is drawn by the real component over the real store.
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { flat, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { ErasureDialog, GlassButton, Glyph, Note, PrimaryButton, QuietButton, SheetHead, Txt } from '../../../../app/ui/primitives';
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
    if (Object.keys(state).length) h.s().setOnline(false); // they wait because there is no connection: with one they are sent as the dialog opens (MB-856)
    await act(() => h.store.setState(state as never));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    return { h, r, d: () => r.root.findAllByType(ErasureDialog)[0].props };
  };
  const REPORT = { momentId: 'm1', sentenceKey: 'rcpt.head.up', reason: 'wrong', lang: 'he' };

  // MB-841: each line says only what the code does (H-53: the server takes these requests only from a signed-in session).
  const WD = { withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z' };
  const DELETE = { pendingDeletes: [{ momentId: 'm1' }] };
  const FORGET = { pendingForgets: ['tap.low'] };
  const SPOTIFY = { spotifyOwed: '2026-12-01T10:00:00.000Z' }; // MB-843: the disconnect that waits for a connection

  it('the words are the ones that are true: only a withdrawal goes on its own; a deletion and a forget wait for the next sign-in here; a report is deleted', () => {
    expect(he('logout.pendingWd')).toContain('יישלח לבד כשהחיבור יחזור, גם בלי להיכנס שוב');
    expect(he('logout.pendingMoment')).toBe('מחיקת רגע: תישלח רק אחרי כניסה חוזרת לחשבון הזה בטלפון הזה. אם האפליקציה תימחק לפני כן, הרגע יישאר בחשבון.');
    expect(he('logout.pendingForget')).toBe('בקשה לשכוח משהו שנלמד: תישלח רק אחרי כניסה חוזרת לחשבון הזה בטלפון הזה. אם האפליקציה תימחק לפני כן, מה שנלמד יישאר בחשבון.');
    expect(he('logout.pendingReport')).toBe('דיווח על משפט שעוד לא נשלח: יציאה עכשיו תמחק אותו, והוא לא יישלח.');
    expect(he('logout.unsentSite')).toBe('אפשר לבקש מחיקה גם באתר: [כתובת דף המחיקה].');
    expect(he('logout.pendingSpotify')).toBe('ניתוק Spotify: יישלח רק אחרי כניסה חוזרת לחשבון הזה בטלפון הזה. עד אז Spotify נשארת מחוברת לחשבון.');
  });

  it('a withdrawal alone: its line, and the line that the phone keeps one permission and nothing else; "sign out"', async () => {
    const { d } = await open(WD);
    expect(d().lines).toEqual([he('logout.body'), he('logout.pendingWd'), he('logout.unsentSub')]);
    expect(d().confirm).toBe(he('logout.go'));
  });

  it('a moment deletion alone: kept for the next sign-in, so the line about one permission is not said; the website line is; "sign out"', async () => {
    const { d } = await open(DELETE);
    expect(d().lines).toEqual([he('logout.body'), he('logout.pendingMoment'), he('logout.unsentSite')]);
    expect(d().confirm).toBe(he('logout.go'));
  });

  it('a forget alone: the same shape', async () => {
    const { d } = await open(FORGET);
    expect(d().lines).toEqual([he('logout.body'), he('logout.pendingForget'), he('logout.unsentSite')]);
    expect(d().confirm).toBe(he('logout.go'));
  });

  it('a Spotify disconnect alone is named, and it is a request: the title says so; nothing is said of the website (it deletes accounts, not links) or of one permission; "sign out"', async () => {
    const { d } = await open(SPOTIFY);
    expect([d().title, d().lines, d().confirm]).toEqual([he('logout.unsent'), [he('logout.body'), he('logout.pendingSpotify')], he('logout.go')]);
  });

  it('a withdrawal with a Spotify disconnect: the phone keeps more than one thing, so the one-permission line is not said; the website sentence is', async () => {
    const { d } = await open({ ...WD, ...SPOTIFY });
    expect(d().lines).toEqual([he('logout.body'), he('logout.pendingWd'), he('logout.pendingSpotify'), he('logout.unsentSite')]);
  });

  it('a deletion with a Spotify disconnect: both, and the website sentence once', async () => {
    const { d } = await open({ ...DELETE, ...SPOTIFY });
    expect(d().lines).toEqual([he('logout.body'), he('logout.pendingMoment'), he('logout.pendingSpotify'), he('logout.unsentSite')]);
  });

  it('a sentence report alone: it is deleted by signing out, nothing else is said about requests, and the button says "anyway"', async () => {
    const { d } = await open({ pendingReports: [REPORT] });
    expect([d().title, d().lines, d().confirm]).toEqual([he('logout.unsent'), [he('logout.body'), he('logout.pendingReport')], he('logout.goAnyway')]);
  });

  it('moments that never went up alone: they are deleted from the phone, and the button says "anyway"', async () => {
    const { d } = await open({ pendingMoments: [{}] });
    expect([d().lines, d().confirm]).toEqual([[he('logout.body'), he('logout.unsentMoments1')], he('logout.goAnyway')]);
  });

  it('a moment whose upload got no clear answer may be there or not: signing out deletes it here, and its deletion there is owed; both are said (MB-861)', async () => {
    const one = await open({ pendingMoments: [{ sent: true }] });
    expect([one.d().title, one.d().lines, one.d().confirm]).toEqual([he('logout.unsent'), [he('logout.body'), he('logout.unsentMoments1'), he('logout.pendingMoment'), he('logout.unsentSite')], he('logout.goAnyway')]);
    const both = await open({ pendingMoments: [{ sent: true }, {}] });
    expect([both.d().lines, both.d().confirm]).toEqual([[he('logout.body'), he('logout.unsentMomentsN', { n: 2 }), he('logout.pendingMoment'), he('logout.unsentSite')], he('logout.goAnyway')]);
    const refused = await open({ pendingMoments: [{ sent: true, refused: true }] }); // refused for good: it never reached the account
    expect([refused.d().lines, refused.d().confirm]).toEqual([[he('logout.body'), he('logout.unsentMoments1')], he('logout.goAnyway')]);
  });

  it('all together: every line, the website line and not the one-permission line, and "anyway"', async () => {
    const { d } = await open({ ...WD, ...DELETE, ...FORGET, ...SPOTIFY, pendingReports: [REPORT], pendingMoments: [{}, {}] });
    expect(d().lines).toEqual([he('logout.body'), he('logout.unsentMomentsN', { n: 2 }), he('logout.pendingWd'), he('logout.pendingMoment'), he('logout.pendingForget'), he('logout.pendingSpotify'), he('logout.pendingReport'), he('logout.unsentSite')]);
    expect(d().confirm).toBe(he('logout.goAnyway'));
  });

  it('no export offer sits in it: it is the list and the two buttons (L938-939)', async () => {
    const { r } = await open({ pendingReports: [REPORT] });
    expect(r.root.findAllByType(Glyph).filter((g) => g.props.name === 'download')).toHaveLength(0);
  });

  it('"sign out anyway" is for what the sign-out loses (moments, a report); for requests that are kept the button says "sign out"', async () => {
    const reports = await open({ pendingReports: [REPORT] });
    expect([reports.d().confirm, reports.d().cancel]).toEqual([he('logout.goAnyway'), he('logout.stay')]);
    const moments = await open({ pendingMoments: [{}] });
    expect([moments.d().confirm, moments.d().cancel]).toEqual([he('logout.goAnyway'), he('logout.stay')]);
    const kept = await open({ pendingDeletes: [{ momentId: 'm1' }] });
    expect(kept.d().confirm).toBe(he('logout.go'));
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
    h.s().endedRemotely('account_deleted');
    const r = await h.mount(<RemoteScreen />);
    expect(byTestId(r.root, 'remote-support')).toHaveLength(0);
    await press(r.root, he('remote.deleted.notme'));
    expect(h.s().sheet).toEqual({ kind: 'support' });
  });

  it.each(['signed_out_everywhere', 'other_phone'] as const)('%s has no support button either: the prototype draws the screen without one', async (kind) => {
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

describe('the terms-change sheet cannot be swiped away, so it has no handle (L946, UI-1160)', () => {
  const frame = (root: Node, sheet: string, part: string) => root.findAll((n: Node) => n.props.testID === `${sheet}-frame.${part}` && typeof n.type === 'string');

  it('no handle, and the area where a finger would pull has no responder; a sheet that can close keeps both', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'termschg' } as never);
    const terms = (await h.mount(<Blank />)).root;
    expect(frame(terms, 'termschg-sheet', 'handle')).toHaveLength(0);
    expect(frame(terms, 'termschg-sheet', 'dragArea')[0].props.onResponderGrant).toBeUndefined();
    await act(async () => { h.s().openSheet({ kind: 'support' }); });
    expect(frame(terms, 'support-sheet', 'handle')).toHaveLength(1);
    expect(frame(terms, 'support-sheet', 'dragArea')[0].props.onResponderGrant).toBeDefined();
  });
});

describe('the code fields are Field \`code\`, the failures are alerts, and the new-password and email fields say what they are (UI-1160)', () => {
  const field = (root: Node, id: string) => root.findAllByType(Field).filter((f) => f.props.testID === id)[0];
  const typeInto = async (root: Node, id: string, v: string) => {
    // The phone's own field, the innermost: the Field above it takes the same props, and its owner's handler gets the digits already sorted.
    const input = root.findAll((n: Node) => n.props.testID === id && typeof n.props.onChangeText === 'function').pop()!;
    await act(async () => { input.props.onChangeText(v); });
  };
  const alerts = (root: Node) => root.findAllByType(Note).map((n) => [n.props.testID, n.props.alert]);
  const emailAccount = async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    return h;
  };

  it('the step-up code: the digits only, six at most, from any keyboard, and the sentence under it is read with it', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ sheet: { kind: 'stepup', back: { kind: 'exp' } }, stepUp: { action: 'export', sent: true, sendErr: null, err: null, busy: false } } as never);
    const r = await h.mount(<Blank />);
    const f = () => field(r.root, 'stepup-code');
    expect([f().props.code, f().props.description]).toEqual([true, he('su.code.hint')]);
    expect([f().props.keyboard, f().props.maxLength]).toEqual([undefined, undefined]);
    await typeInto(r.root, 'stepup-code', '٣١٢ab45-6789');
    expect(f().props.value).toBe('312456');
  });

  it('the new address\'s code is the same field: digits only, six at most', async () => {
    const h = await emailAccount();
    h.s().openSheet({ kind: 'emchg' });
    jest.spyOn(h.s(), 'requestEmailChange').mockResolvedValue('sent' as never);
    const r = await h.mount(<Blank />);
    await typeInto(r.root, 'em-current', 'a password');
    await typeInto(r.root, 'em-new', 'new@example.com');
    await act(async () => { r.root.findAllByType(PrimaryButton)[0].props.onPress(); });
    await flushAll();
    const f = () => field(r.root, 'em-code');
    expect([f().props.code, f().props.keyboard, f().props.maxLength]).toEqual([true, undefined, undefined]);
    await typeInto(r.root, 'em-code', '12 34 56 78');
    expect(f().props.value).toBe('123456');
  });

  it('the new address says it is an address, and the new password that it is a new one', async () => {
    const h = await emailAccount();
    h.s().openSheet({ kind: 'emchg' });
    const em = (await h.mount(<Blank />)).root;
    expect([field(em, 'em-new').props.autofill, field(em, 'em-current').props.autofill]).toEqual(['email', undefined]);
    h.s().openSheet({ kind: 'pwchg' });
    await flushAll();
    expect([field(em, 'pw-new').props.autofill, field(em, 'pw-current').props.autofill]).toEqual(['new-password', undefined]); // a secure field is the current password unless it says otherwise
  });

  it('no code could be sent, and a dead code, are alerts', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ sheet: { kind: 'stepup', back: { kind: 'exp' } }, stepUp: { action: 'export', sent: false, sendErr: 'offline', err: null, busy: false } } as never);
    const r = (await h.mount(<Blank />)).root;
    expect(alerts(r)).toEqual([['stepup-send-note', true]]);
    await act(() => h.store.setState({ stepUp: { action: 'export', sent: true, sendErr: null, err: { key: 'su.err.expired' }, busy: false } } as never));
    expect(alerts(r)).toEqual([['stepup-dead', true]]);
  });

  it('Google\'s refusal is an alert', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'glinkacct' }); // opening it clears an older refusal
    h.store.setState({ googleLink: { busy: false, err: 'taken' } } as never);
    expect(alerts((await h.mount(<Blank />)).root)).toEqual([['glink-error', true]]);
  });

  it('a refused password change that belongs to no field is an alert at the top', async () => {
    const h = await emailAccount();
    h.s().openSheet({ kind: 'pwchg' });
    jest.spyOn(h.s(), 'changePassword').mockResolvedValue('offline' as never);
    const r = (await h.mount(<Blank />)).root;
    await typeInto(r, 'pw-current', 'old');
    await typeInto(r, 'pw-new', 'a brand new sentence');
    await act(async () => { r.findAllByType(PrimaryButton)[0].props.onPress(); });
    await flushAll();
    expect(alerts(r)).toEqual([['pwchg-error', true]]);
  });

  it('a refused address change that belongs to no field is an alert at the top', async () => {
    const h = await emailAccount();
    h.s().openSheet({ kind: 'emchg' });
    jest.spyOn(h.s(), 'requestEmailChange').mockResolvedValue('offline' as never);
    const r = (await h.mount(<Blank />)).root;
    await typeInto(r, 'em-current', 'old');
    await typeInto(r, 'em-new', 'new@example.com');
    await act(async () => { r.findAllByType(PrimaryButton)[0].props.onPress(); });
    await flushAll();
    expect(alerts(r)).toEqual([['emchg-error', true]]);
  });

  it('the phone\'s own confirmation that did not complete is told at once', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'bio', for: 'exp' });
    jest.spyOn(h.s(), 'confirmDevice').mockResolvedValue('error' as never);
    const r = (await h.mount(<Blank />)).root;
    await act(async () => { r.findAllByType(PrimaryButton)[0].props.onPress(); });
    await flushAll();
    expect(r.findAllByType(Txt).filter((x) => x.props.testID === 'bio-failed').map((x) => [x.props.live, x.props.alert])).toEqual([['assertive', true]]);
  });
});
