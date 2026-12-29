// LOOK-3 findings 10, 11, 12, 13, 16, 35, 36 and 40: the sheets and dialogs of the personal area against the prototype (L675-679,
// L931-933, L1045-1047, L1117-1119, L1201, L646-652, L1340-1350, L895). Every sheet is drawn by the real component over the real
// store; what the phone must show to the eye is in the hand-over, not here.
import React from 'react';
import { Text } from 'react-native';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { pressables, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { EqualPair, ErasureDialog, GlassButton, Glyph, Note, PrimaryButton, QuietButton, SystemSheet, Txt } from '../../../../app/ui/primitives';
import { Field } from '../../../../app/ui/forms';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { maskEmail } from '../maskEmail';
import { Card, Group, Row } from '../kit';
import { EmChgSheet, PwChgSheet } from '../StepUpSheets';
import { RightsSheet } from '../SupportSheets';
import { ExpAuthDialog, ExpSheet } from '../ExportSheets';
import { DelDialog, LogoutSheet } from '../DeleteSheets';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const EMAIL = { id: 'u1', kind: 'email' as const, email: 'me@example.com', newPhoneUntil: null };
const Blank = () => null;
const labels = (root: Node) => pressables(root).map((p) => p.props.accessibilityLabel);
const pairLabels = (root: Node, which = 0) => root.findAllByType(EqualPair)[which].props.buttons.map((b: { label: string }) => b.label);
const count = (root: Node, s: string) => texts(root).split(s).length - 1;
const typeIn = async (root: Node, id: string, v: string) => {
  const f = root.findAll((n: Node) => n.props.testID === id && typeof n.props.onChangeText === 'function')[0];
  await act(async () => { f.props.onChangeText(v); });
};
const primary = (root: Node) => root.findAllByType(PrimaryButton)[0];

describe('export sheet (10, 11, 40)', () => {
  it('10: while the file is made the cross and the scrim close the sheet, and the sentence says the file will wait', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null } } as never);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.busy'));
    expect(texts(r.root)).toContain(he('exp.busyClose'));
    expect(he('exp.busyClose')).toBe('אפשר לסגור. הקובץ יחכה לך באזור האישי, תחת ייצוא.');
    await act(() => byTestId(r.root, 'sheet-close')[0].props.onPress());
    expect(h.s().sheet).toBeNull();
    expect(h.s().exportView.phase).toBe('busy'); // closing does not stop it; the store says it later
  });

  it('10: the scrim closes it too', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null } } as never);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    await act(() => byTestId(r.root, 'scrim')[0].props.onPress());
    expect(h.s().sheet).toBeNull();
    expect(h.s().toast).toBeNull(); // no "one moment, saving"
  });

  it('10: the sheet reopened while the file is still made offers no second start', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    h.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null } } as never);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.busy')); // the sheet is drawn
    expect(labels(r.root).filter((l) => typeof l === 'string' && l.startsWith(he('exp.go')))).toEqual([]);
    expect(h.account.exportsMade).toBe(0);
  });

  it('11: the file is ready: "save on the phone" is the solid one, "share" is glass, side by side, under a glass note with the shield', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' }); // opened first: opening drops a copy whose 24 hours are not known to run
    h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never);
    const r = await h.mount(<Blank />);
    const solid = r.root.findAllByType(PrimaryButton);
    expect(solid.map((b) => b.props.label)).toEqual([he('exp.save')]);
    const glass = r.root.findAllByType(GlassButton).filter((b) => b.props.testID === 'exp-share');
    expect(glass.map((b) => b.props.label)).toEqual([he('exp.share')]);
    const shield = r.root.findAllByType(Glyph).filter((g) => g.props.name === 'shield');
    expect(shield).toHaveLength(1);
    const all = texts(r.root);
    for (const [a, b] of [['exp.files', 'exp.health'], ['exp.health', 'exp.share'], ['exp.share', 'exp.saveNote']] as const) {
      expect(all.indexOf(he(a, { size: '1 MB' }))).toBeLessThan(all.indexOf(he(b, { size: '1 MB' })));
    }
    expect(he('exp.health')).toBe('הקובץ כולל נתוני בריאות. כדאי לשמור אותו במקום בטוח ולבדוק למי שולחים אותו.');
  });

  it('11: a failed save is said just above the two buttons', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    // A real export, so that the file's 24 hours are known to run: a copy set by hand has none, and the first save would drop it as gone.
    await act(() => primary(r.root).props.onPress());
    await flushAll();
    expect(texts(r.root)).toContain(he('exp.ready'));
    h.phone.exportAnswer = 'failed';
    await act(() => primary(r.root).props.onPress());
    await flushAll();
    const all = texts(r.root);
    expect(all.indexOf(he('exp.health'))).toBeLessThan(all.indexOf(he('exp.saveFailed')));
    expect(all.indexOf(he('exp.saveFailed'))).toBeLessThan(all.indexOf(he('exp.share')));
  });

  it('40: what the file holds is one glass group of rows, each with its words', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ grantId: 'g1' } as never); // the body consent is given: the row of what was inferred is only there with it
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    const group = r.root.findAllByType(Group).filter((g) => g.props.testID === 'exp-contents');
    expect(group).toHaveLength(1);
    const rows = group[0].findAllByType(Row);
    expect(rows).toHaveLength(10);
    expect(rows[0].props.title).toBe(he('exp.i.account'));
    expect(rows[0].props.sub).toBe(he('exp.i.account.sub'));
  });
});

describe('the email code sheet (12)', () => {
  const open = async (email: string) => {
    const h = await accountMount();
    h.signIn({ ...GOOGLE, email });
    h.store.setState({ sheet: { kind: 'stepup', back: { kind: 'exp' } }, stepUp: { action: 'export', sent: false, sendErr: null, err: null, busy: false } } as never);
    return { h, r: await h.mount(<Blank />) };
  };

  it('the address is masked the prototype\'s way', () => {
    expect(maskEmail('daniel@example.com')).toBe('d•••@example.com');
    expect(maskEmail('')).toBe('');
    expect(maskEmail('nobody')).toBe('');
  });

  it('the masked address stands under the sentence that ends in a colon, and the code hint is said once', async () => {
    const { r } = await open('daniel@example.com');
    const all = texts(r.root);
    expect(all).toContain('d•••@example.com');
    expect(all.indexOf('d•••@example.com')).toBeGreaterThan(all.indexOf('כדי'));
    expect(all).not.toContain('daniel@');
    expect(count(r.root, he('su.code.hint'))).toBe(1);
  });

  it('once the code is sent the field says so and the hint is still said once', async () => {
    const { h, r } = await open('daniel@example.com');
    await act(() => h.store.setState({ stepUp: { action: 'export', sent: true, sendErr: null, err: null, busy: false } } as never));
    expect(count(r.root, he('su.code.hint'))).toBe(1);
    expect(count(r.root, he('su.sent'))).toBe(1);
  });
});

describe('two permission questions are an equal pair (13)', () => {
  it('"not now" and "continue" stand as equal glass buttons, "not now" first, and nothing is the primary', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'ntfask', after: 'remind' } as never);
    const { NtfAskSheet } = require('../NotifSheets') as typeof import('../NotifSheets');
    const r = await h.mount(<NtfAskSheet />);
    expect(pairLabels(r.root)).toEqual([he('ntfask.notNow'), he('common.continue')]);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(r.root.findAllByType(QuietButton)).toHaveLength(0);
  });

  it('heart rate with the screen off: "only while open" and "also with the screen off" stand as equal glass buttons', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'bgintro' } as never);
    const { BgIntroSheet } = require('../NotifSheets') as typeof import('../NotifSheets');
    const r = await h.mount(<BgIntroSheet />);
    expect(pairLabels(r.root)).toEqual([he('bgi.no'), he('bgi.yes')]);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(r.root.findAllByType(GlassButton)).toHaveLength(0);
  });
});

describe('sign-out with moments that were not sent (16)', () => {
  it('the title is the prototype\'s, and the line says that signing out deletes them from the phone', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false); // why it waits (MB-856)
    await act(() => h.store.setState({ pendingMoments: [{}, {}, {}] as never }));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    const title = r.root.findAll((n: Node) => n.props.testID === 'dialog-title')[0];
    expect(texts(title)).toBe('יש דברים שעוד לא נשלחו.');
    expect(texts(r.root)).toContain('3 רגעים שעוד לא עלו: יציאה עכשיו תמחק אותם מהטלפון, והם לא יעלו לחשבון.');
    expect(texts(r.root)).not.toContain(he('logout.unsentSub')); // only a request still owed to the server has that line
  });

  it('one moment: the singular line, in the prototype\'s words', () => {
    expect(he('logout.unsentMoments1')).toBe('רגע אחד שעוד לא עלה: יציאה עכשיו תמחק אותו מהטלפון, והוא לא יעלה לחשבון.');
  });

  it('nothing unsent: the question stays the question', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    const title = r.root.findAll((n: Node) => n.props.testID === 'dialog-title')[0];
    expect(texts(title)).toBe(he('logout.title'));
  });

  it('a withdrawal still owed keeps the line about the requests', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false); // why it waits (MB-856)
    await act(() => h.store.setState({ withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z', pendingMoments: [{}] as never }));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('logout.unsentSub'));
    expect(texts(r.root)).toContain(he('logout.unsentMoments1'));
  });
});

describe('password and email change (35)', () => {
  it('the password fields carry the eye, and no show/hide link is left under them', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    const r = await h.mount(<PwChgSheet />);
    const fields = r.root.findAllByType(Field);
    expect(fields).toHaveLength(2);
    expect(fields.map((f) => [f.props.secure, f.props.showLabel, f.props.hideLabel])).toEqual([
      [true, he('pwchg.showCur'), he('pwchg.hideCur')], [true, he('pwchg.showNew'), he('pwchg.hideNew')],
    ]);
    expect(r.root.findAllByType(QuietButton).map((b) => b.props.label)).not.toContain(he('pwchg.showCur'));
  });

  it('the refused password gets the edge and the sentence: wrong current on the first, too short or too common on the second', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    const change = jest.spyOn(h.s(), 'changePassword');
    const r = await h.mount(<PwChgSheet />);
    await typeIn(r.root, 'pw-current', 'old-secret');
    await typeIn(r.root, 'pw-new', 'short');
    change.mockResolvedValue('wrong' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([he('pwchg.err.wrong'), null]);
    change.mockResolvedValue('short' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([null, he('pwchg.err.short')]);
    change.mockResolvedValue('weak' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([null, he('pwchg.err.weak')]);
    expect(r.root.findAllByType(Note)).toHaveLength(0);
  });

  it('an answer that belongs to no field is a note at the top of the sheet', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    jest.spyOn(h.s(), 'changePassword').mockResolvedValue('offline' as never);
    const r = await h.mount(<PwChgSheet />);
    await typeIn(r.root, 'pw-current', 'old-secret');
    await typeIn(r.root, 'pw-new', 'new-secret-long');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    const notes = r.root.findAllByType(Note);
    expect(notes).toHaveLength(1);
    expect(notes[0].props.children).toBe(he('pwchg.err.offline'));
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([null, null]);
  });

  it('the email change: a wrong password and a refused address each mark their own field', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL } as never);
    h.s().openSheet({ kind: 'emchg' } as never);
    const request = jest.spyOn(h.s(), 'requestEmailChange');
    const r = await h.mount(<EmChgSheet />);
    await typeIn(r.root, 'em-current', 'old-secret');
    await typeIn(r.root, 'em-new', 'nope');
    request.mockResolvedValue('wrong' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([he('emchg.err.pw'), null]);
    request.mockResolvedValue('mail' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([null, he('emchg.err.mail')]);
    request.mockResolvedValue('same' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([null, he('emchg.err.same')]);
  });

  it('the email change: a wrong code marks the code field', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL } as never);
    h.s().openSheet({ kind: 'emchg' } as never);
    jest.spyOn(h.s(), 'requestEmailChange').mockResolvedValue('sent' as never);
    jest.spyOn(h.s(), 'confirmEmailChange').mockResolvedValue('wrong' as never);
    const r = await h.mount(<EmChgSheet />);
    await typeIn(r.root, 'em-current', 'old-secret');
    await typeIn(r.root, 'em-new', 'new@example.com');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    await typeIn(r.root, 'em-code', '123456');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([he('emchg.err.code')]);
  });
});

describe('small dialogs: the emphasis the prototype gives them (36)', () => {
  it('"someone else signed in?": cancel and the way forward are an equal pair', async () => {
    const h = await accountMount();
    h.store.setState({ remoteAccountKind: 'email' } as never);
    h.s().openSheet({ kind: 'notme2' });
    const r = await h.mount(<Blank />);
    expect(pairLabels(r.root)).toEqual([he('common.cancel'), he('notme2.getCode')]);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
  });

  it('"phone lost or stolen?": "got it" is a glass button, not the primary', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'lost' });
    const r = await h.mount(<Blank />);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(r.root.findAllByType(GlassButton).map((b) => b.props.label)).toEqual([he('common.gotIt')]);
  });

  it('no mail app: the address is a tile, the two copies stand side by side, "close" is an underlined link', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'nomail' });
    const r = await h.mount(<Blank />);
    expect(pairLabels(r.root)).toEqual([he('nomail.copyAddr'), he('nomail.copyInfo')]);
    const close = r.root.findAllByType(QuietButton).filter((b) => b.props.label === he('common.close'));
    expect(close).toHaveLength(1);
    expect(close[0].props.underline).toBe(true);
    expect(r.root.findAllByType(GlassButton)).toHaveLength(0);
    expect(texts(r.root)).toContain(he('support.address'));
  });

  it('support: write is solid and misuse is glass; the rights and the lost phone are two underlined links', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'support' });
    const r = await h.mount(<Blank />);
    expect(r.root.findAllByType(PrimaryButton).map((b) => b.props.label)).toEqual([he('support.mail')]);
    expect(r.root.findAllByType(GlassButton).map((b) => b.props.label)).toEqual([he('support.abuse')]);
    const links = r.root.findAllByType(QuietButton).filter((b) => b.props.label === he('vault.rights') || b.props.label === he('support.lost'));
    expect(links.map((b) => [b.props.label, b.props.underline])).toEqual([[he('vault.rights'), true], [he('support.lost'), true]]);
  });
});

// The second pass over every sheet, state by state (coordinator's message): what the prototype draws in each state.
const linkLabels = (root: Node) => root.findAllByType(QuietButton).filter((b) => b.props.underline === true).map((b) => b.props.label);

describe('export sheet states (L676-679)', () => {
  const open = async (view: object, setup?: (h: Awaited<ReturnType<typeof accountMount>>) => void) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ exportView: view } as never);
    setup?.(h);
    h.s().openSheet({ kind: 'exp' });
    return { h, r: await h.mount(<Blank />) };
  };

  it('failed: the note stands at the top of the sheet, before the words', async () => {
    const { r } = await open({ phase: 'failed', handle: null, sizeLabel: null });
    const notes = r.root.findAllByType(Note);
    expect(notes.map((n) => n.props.children)).toEqual([he('exp.fail')]);
    const all = texts(r.root);
    expect(all.indexOf(he('exp.fail'))).toBeLessThan(all.indexOf(he('exp.intro')));
    expect(labels(r.root)).toContain(he('exp.retry'));
  });

  it('the moments not sent are said inside the intro paragraph, before "they include", not as a line after the list', async () => {
    const { r } = await open({ phase: 'idle', handle: null, sizeLabel: null }, (h) => { h.store.setState({ pendingMoments: [{}, {}] as never } as never); });
    const unsent = he('exp.unsentN', { n: 2 });
    // One paragraph holds the intro, the sentence and "they include"; the sentence is its own, heavier, nested part.
    const paragraph = r.root.findAllByType(Text).filter((n: Node) => texts(n).includes(he('exp.intro')))[0];
    expect(texts(paragraph)).toContain(unsent);
    expect(texts(paragraph)).toContain(he('exp.intro.list'));
    expect(count(r.root, unsent)).toBe(1);
    const all = texts(r.root);
    expect(all.indexOf(unsent)).toBeLessThan(all.indexOf(he('exp.i.account')));
    expect(he('exp.intro.list')).toBe('הם כוללים:');
  });

  it('offline: a note and "close" take the place of the start button', async () => {
    const { h, r } = await open({ phase: 'idle', handle: null, sizeLabel: null }, (x) => x.s().setOnline(false));
    expect(r.root.findAllByType(Note).map((n) => n.props.children)).toEqual([he('exp.offline')]);
    expect(labels(r.root)).not.toContain(he('exp.go'));
    await act(() => r.root.findAllByType(GlassButton).filter((b) => b.props.label === he('common.close'))[0].props.onPress());
    expect(h.s().sheet).toBeNull();
  });
});

describe('sign-out and deletion dialogs (L931-933, L658)', () => {
  it('the sentence that the data on the phone is erased stays when something is unsent, and where it comes from', async () => {
    // The prototype's unsent branch leaves it out, but the app wipes the journal words at every sign-out (appStore.ts, MB-718) and
    // "אי אפשר לשחזר אותן" has no "them" without it (MB-488). Nothing may erase what it does not say.
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false); // why it waits (MB-856)
    await act(() => h.store.setState({ pendingMoments: [{}] as never }));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('logout.body'));
    expect(texts(r.root)).toContain(he('logout.cannot'));
  });

  it('offline the sign-out and the deletion do not offer a copy of the data first (L930, L658)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false);
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(r.root.findAllByType(LogoutSheet)).toHaveLength(1);
    expect(labels(r.root)).not.toContain(he('logout.export'));
    await act(() => h.s().openSheet({ kind: 'del' }));
    await flushAll();
    expect(r.root.findAllByType(DelDialog)).toHaveLength(1);
    expect(labels(r.root)).not.toContain(he('logout.export'));
  });

  it('online both offer it', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(labels(r.root)).toContain(he('logout.export'));
  });

  it('deletion: a wrong password marks the password field itself, not a line under the buttons', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL, deviceLock: 'none' } as never);
    h.s().openSheet({ kind: 'del' } as never);
    jest.spyOn(h.s(), 'refreshDeviceLock').mockResolvedValue(undefined as never);
    jest.spyOn(h.s(), 'deleteAccount').mockResolvedValue('wrong_password' as never);
    const r = await h.mount(<DelDialog />);
    await typeIn(r.root, 'del-password', 'nope');
    const confirm = r.root.findAll((n: Node) => n.props.testID === 'erasure-action' && typeof n.props.onPress === 'function');
    await act(async () => { confirm[confirm.length - 1].props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field).map((f) => f.props.error)).toEqual([he('del.pwWrong')]);
  });
});

describe('links the prototype underlines (.link)', () => {
  it('deletion: "no password, get a code" is a link', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL, deviceLock: 'none' } as never);
    h.s().openSheet({ kind: 'del' } as never);
    jest.spyOn(h.s(), 'refreshDeviceLock').mockResolvedValue(undefined as never);
    const r = await h.mount(<DelDialog />);
    expect(linkLabels(r.root)).toEqual([he('del.noPassword')]);
  });

  it('password change: "I forgot the current password" is a link', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    const r = await h.mount(<PwChgSheet />);
    expect(linkLabels(r.root)).toEqual([he('pwchg.forgot')]);
  });

  it('email change: "fix the email" is a link', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL } as never);
    h.s().openSheet({ kind: 'emchg' } as never);
    jest.spyOn(h.s(), 'requestEmailChange').mockResolvedValue('sent' as never);
    const r = await h.mount(<EmChgSheet />);
    await typeIn(r.root, 'em-current', 'old-secret');
    await typeIn(r.root, 'em-new', 'new@example.com');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(linkLabels(r.root)).toEqual([he('emchg.fix')]);
  });

  it('changed terms: "read the full terms" is a link', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'termschg' });
    const r = await h.mount(<Blank />);
    expect(linkLabels(r.root)).toEqual([he('termschg.read')]);
  });
});

describe('the code sheet (L1199-1210)', () => {
  const open = async (extra: object = {}) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ sheet: { kind: 'stepup', back: { kind: 'exp' } }, stepUp: { action: 'export', sent: false, sendErr: null, err: null, busy: false, ...extra } } as never);
    return { h, r: await h.mount(<Blank />) };
  };

  it('"confirm" and "cancel" are two glass buttons, "send a new code" and "I can\'t get to my email" are links, in that order', async () => {
    const { r } = await open();
    const sheet = r.root.findAll((n: Node) => n.props.testID === 'stepup-sheet' && typeof n.type === 'string')[0];
    expect(sheet.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(sheet.findAllByType(GlassButton).map((b) => b.props.label)).toEqual([he('su.a.export'), he('common.cancel')]);
    expect(linkLabels(sheet)).toEqual([he('su.resend'), he('su.noMail')]);
  });

  it('the answer that no code can be sent is a note at the top', async () => {
    const { r } = await open({ sendErr: 'offline' });
    expect(r.root.findAllByType(Note).map((n) => n.props.children)).toEqual([he('su.offline')]);
  });

  it('"I can\'t get to my email" opens a glass tile with its words and the support button', async () => {
    const { r } = await open();
    const link = r.root.findAllByType(QuietButton).filter((b) => b.props.label === he('su.noMail'))[0];
    await act(() => link.props.onPress());
    expect(r.root.findAll((n: Node) => n.props.testID === 'stepup-nomail').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(Card).length).toBeGreaterThan(0);
  });
});

describe('the notification dialog Android draws (L1046)', () => {
  it('is drawn as Android\'s own sheet: "allow" filled, "do not allow" quiet under it', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'ntfsys', after: 'remind' } as never);
    const { NtfSysSheet } = require('../NotifSheets') as typeof import('../NotifSheets');
    const r = await h.mount(<NtfSysSheet />);
    const sys = r.root.findAllByType(SystemSheet);
    expect(sys).toHaveLength(1);
    expect(sys[0].props.note).toBe(he('ntfsys.note'));
    expect(sys[0].props.title).toBe(he('ntfsys.title'));
    expect(sys[0].props.actions.map((x: { label: string; filled?: boolean }) => [x.label, !!x.filled])).toEqual([[he('ntfsys.allow'), true], [he('ntfsys.deny'), false]]);
  });
});

describe('what the export says about the body, by the state of the consent (L678)', () => {
  const rowOf = async (state: object, key: StrKey) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' });
    h.store.setState(state as never);
    const r = await h.mount(<Blank />);
    const rows = r.root.findAllByType(Row);
    return { rows, row: rows.filter((x) => x.props.title === he(key))[0] };
  };

  it('given: heart rate and resting heart rate, with no HRV, and the row of what was inferred', async () => {
    const { rows, row } = await rowOf({ grantId: 'g1' }, 'exp.i.body');
    expect(row.props.sub).toBe(he('exp.i.body.sub'));
    expect(he('exp.i.body.sub')).not.toMatch(/HRV/);
    expect(rows.map((x) => x.props.title)).toContain(he('exp.i.inferred'));
  });

  it('withdrawal still owed: "they will be deleted on the server before the file is made"', async () => {
    const { rows, row } = await rowOf({ grantId: null, withdrawPending: 'g1' }, 'exp.i.body');
    expect(row.props.sub).toBe('יימחקו בשרת לפני שהקובץ יוכן');
    expect(rows.map((x) => x.props.title)).not.toContain(he('exp.i.inferred'));
  });

  it('withdrawn: "none, they were deleted when you withdrew"', async () => {
    const { row } = await rowOf({ grantId: null, wdHeld: { at: '2026-12-01T10:00:00Z', model: 'x', deleteAt: '2026-12-31T10:00:00Z' } }, 'exp.i.body');
    expect(row.props.sub).toBe('אין. הן נמחקו כשביטלת את ההסכמה');
  });

  it('never given, as the server said: "none, because you gave no consent"', async () => {
    const { row } = await rowOf({ grantId: null, consentRecord: 'none' }, 'exp.i.body');
    expect(row.props.sub).toBe('אין, כי לא נתת הסכמה');
  });

  it('withdrawn, as the server said, with nothing held: "none, they were deleted when you withdrew"', async () => {
    const { row } = await rowOf({ grantId: null, consentRecord: 'withdrawn' }, 'exp.i.body');
    expect(row.props.sub).toBe('אין. הן נמחקו כשביטלת את ההסכמה');
  });

  it('not known (the server was not reached, or holds an older wording): the plain row, which claims nothing, and no inferred row', async () => {
    const { rows, row } = await rowOf({ grantId: null, consentRecord: 'unknown' }, 'exp.i.body');
    expect(row.props.sub).toBeUndefined();
    expect(rows.map((x) => x.props.title)).not.toContain(he('exp.i.inferred'));
  });
});

describe('what the export says while it is made (L679)', () => {
  const busy = async (extra: object) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' });
    h.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null }, ...extra } as never);
    return (await h.mount(<Blank />)).root;
  };

  it('the usual: "preparing the file, a few minutes", then that it may be closed', async () => {
    const root = await busy({});
    expect(texts(root)).toContain('מכינים את הקובץ. זה יכול לקחת כמה דקות.');
    expect(texts(root)).not.toContain('קודם שולחים את ביטול ההסכמה');
  });

  it('a withdrawal still owed: it is sent first, then the file is made, then that it may be closed', async () => {
    const root = await busy({ grantId: null, withdrawPending: 'g1' });
    expect(texts(root)).toContain('קודם שולחים את ביטול ההסכמה, ואחר כך מכינים את הקובץ.');
    expect(texts(root)).not.toContain('זה יכול לקחת כמה דקות');
    expect(texts(root)).toContain(he('exp.busyClose'));
  });
});

describe('late answers (review D-2, D-3)', () => {
  it.each(['ready', 'failed'] as const)('rights: closed while the copy is made (%s), no sheet opens later', async (answer) => {
    const h = await harness();
    h.s().openSheet({ kind: 'rights' } as never);
    let done!: (v: string) => void;
    jest.spyOn(h.s(), 'exportAll').mockImplementation((() => new Promise((ok) => { done = ok; })) as never);
    const r = await h.mount(<RightsSheet />);
    const copy = r.root.findAllByType(Row).filter((n: Node) => n.props.title === he('rights.copy'))[0];
    await act(async () => { copy.props.onPress(); });
    await act(async () => { h.s().closeSheet(); });
    await act(async () => { done(answer); });
    await flush();
    expect(h.s().sheet).toBeNull();
  });

  it('rights: still open when the answer comes, the export sheet is the next one', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'rights' } as never);
    jest.spyOn(h.s(), 'exportAll').mockResolvedValue('ready' as never);
    const r = await h.mount(<RightsSheet />);
    const copy = r.root.findAllByType(Row).filter((n: Node) => n.props.title === he('rights.copy'))[0];
    await act(async () => { copy.props.onPress(); });
    await flush();
    expect(h.s().sheet).toEqual({ kind: 'exp' });
  });

  it('delete: a failure that came after the code is said in the dialog', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'del' } as never);
    const r = await h.mount(<DelDialog />);
    await flush();
    await act(async () => { h.store.setState({ deletion: { phase: 'failed', receipt: null, since: null, tries: 0, check: 'idle' } } as never); });
    expect(texts(r.root)).toContain(he('del.failedSub'));
  });

  it('delete: a failure left from an earlier try is cleared when the dialog opens', async () => {
    const h = await harness();
    h.store.setState({ deletion: { phase: 'failed', receipt: null, since: null, tries: 0, check: 'idle' } } as never);
    h.s().openSheet({ kind: 'del' } as never);
    const r = await h.mount(<DelDialog />);
    await flush();
    expect(h.s().deletion.phase).toBe('idle');
    expect(texts(r.root)).not.toContain(he('del.failedSub'));
  });
});

describe('the export is never quiet (review D-5)', () => {
  it('the phone\'s confirmation failed: the sheet says the file was not made', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'exp' } as never);
    jest.spyOn(h.s(), 'exportAll').mockResolvedValue('failed' as never);
    const r = await h.mount(<ExpSheet />);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Note).map((n: Node) => n.props.children)).toEqual([he('exp.fail')]);
  });

  it('no line: the sheet says so', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'exp' } as never);
    jest.spyOn(h.s(), 'exportAll').mockResolvedValue('offline' as never);
    const r = await h.mount(<ExpSheet />);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Note).map((n: Node) => n.props.children)).toEqual([he('exp.offline')]);
  });

  it('the password dialog: no line is said under the field, a failed try too', async () => {
    const h = await harness();
    h.store.setState({ session: EMAIL } as never);
    h.s().openSheet({ kind: 'expauth', then: 'export' } as never);
    const exp = jest.spyOn(h.s(), 'exportAll').mockResolvedValue('offline' as never);
    const r = await h.mount(<ExpAuthDialog />);
    await typeIn(r.root, 'expauth-password', 'secret-pw');
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field)[0].props.error).toBe(he('exp.offline'));
    exp.mockResolvedValue('failed' as never);
    await act(async () => { primary(r.root).props.onPress(); });
    await flush();
    expect(r.root.findAllByType(Field)[0].props.error).toBe(he('exp.fail'));
  });
});

describe('the deletion dialog, state by state (:658, UI-1132)', () => {
  const open = async (opts: { online?: boolean; lock?: 'ok' | 'none_enrolled'; session?: object; setup?: (h: Awaited<ReturnType<typeof accountMount>>) => void } = {}) => {
    const h = await accountMount();
    h.signIn({ ...GOOGLE, ...(opts.session ?? {}) });
    h.lock.can = opts.lock ?? 'ok';
    if (opts.online === false) h.s().setOnline(false);
    opts.setup?.(h);
    h.s().openSheet({ kind: 'del' });
    const r = await h.mount(<Blank />);
    await flushAll();
    return { h, r, d: () => r.root.findAllByType(ErasureDialog)[0].props };
  };

  it('online with a screen lock: the body alone, nothing under it, the action live', async () => {
    const { d } = await open();
    expect(d().lines).toEqual([he('del.body')]);
    expect([d().note, d().remarks ?? [], d().confirmDisabled ?? false]).toEqual([undefined, [], false]);
  });

  it('offline with a screen lock: the glass note, then the quiet line that the phone confirms; the action is live', async () => {
    const { d } = await open({ online: false });
    expect(d().lines).toEqual([he('del.body')]);
    expect(d().note).toBe(he('del.offline'));
    expect(d().remarks).toEqual([{ text: he('del.offlineLock') }]);
    expect(d().confirmDisabled ?? false).toBe(false);
  });

  it('offline with no screen lock: the strong line, and the action is dimmed', async () => {
    const { d } = await open({ online: false, lock: 'none_enrolled' });
    expect(d().note).toBe(he('del.offline'));
    expect(d().remarks).toEqual([{ text: he('del.offlineNoLock'), strong: true }]);
    expect(d().confirmDisabled).toBe(true);
  });

  it('offline on a phone that signed in less than a day ago: no glass note, the strong line, the action dimmed', async () => {
    const { d } = await open({ online: false, session: { newPhoneUntil: new Date(Date.now() + 3600_000).toISOString() } });
    expect(d().note).toBeUndefined();
    expect(d().remarks).toEqual([{ text: he('del.offlineNewPhone'), strong: true }]);
    expect(d().confirmDisabled).toBe(true);
  });

  it('a Google account with no screen lock, online: the quiet line about Google\'s window', async () => {
    const { d } = await open({ lock: 'none_enrolled' });
    expect(d().remarks).toEqual([{ text: he('del.googleNote') }]);
  });

  it('a deletion that failed is a dialog of its own: its title, its words, and another try', async () => {
    // The spy goes on before the dialog is drawn: the dialog takes the store's actions once, at mount, and a spy put on a later state object
    // never reaches it (a real deletion ran, and the dialog went with the session).
    const { d } = await open({ setup: (h) => { jest.spyOn(h.s(), 'deleteAccount').mockResolvedValue('failed' as never); } });
    await act(async () => { d().onConfirm(); });
    await flushAll();
    expect([d().failedTitle, d().failed]).toEqual([he('del.failed'), he('del.failedSub')]);
  });

  it('a deletion that failed after the mailed code (the store\'s answer) is said the same way', async () => {
    const { h, d } = await open();
    await act(async () => { h.store.setState({ resumed: { action: 'delete', outcome: 'failed' } } as never); });
    expect([d().failedTitle, d().failed]).toEqual([he('del.failed'), he('del.failedSub')]);
  });

  it('an answer left from an earlier try is not this dialog\'s', async () => {
    const { r } = await open({ setup: (h) => { h.store.setState({ resumed: { action: 'delete', outcome: 'failed' } } as never); } });
    expect(r.root.findAllByType(ErasureDialog)[0].props.failedTitle).toBeUndefined();
  });
});

describe('the export after the mailed code (the store\'s answer)', () => {
  const open = async (stale?: object) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' });
    if (stale) h.store.setState({ resumed: stale } as never);
    return { h, r: await h.mount(<Blank />) };
  };

  it.each([['failed', 'exp.fail'], ['offline', 'exp.offline']] as const)('%s is said in the sheet', async (outcome, key) => {
    const { h, r } = await open();
    await act(async () => { h.store.setState({ resumed: { action: 'export', outcome } } as never); });
    expect(r.root.findAllByType(Note).map((n: Node) => n.props.children)).toEqual([he(key)]);
  });

  it('an answer left from an earlier try is not this sheet\'s', async () => {
    const { r } = await open({ action: 'export', outcome: 'failed' });
    expect(r.root.findAllByType(Note)).toHaveLength(0);
  });
});

describe('a field\'s caption is read once (A11Y)', () => {
  it('the visible caption is silent, since the field carries the same words as its label', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pwchg' } as never);
    const r = await h.mount(<PwChgSheet />);
    const field = r.root.findAllByType(Field)[0];
    const caption = field.findAllByType(Txt).filter((t: Node) => t.props.children === he('pwchg.current'));
    expect(caption).toHaveLength(1);
    expect(caption[0].props.silent).toBe(true);
  });
});
