// LOOK-3 findings 10, 11, 12, 13, 16, 35, 36 and 40: the sheets and dialogs of the personal area against the prototype (L675-679,
// L931-933, L1045-1047, L1117-1119, L1201, L646-652, L1340-1350, L895). Every sheet is drawn by the real component over the real
// store; what the phone must show to the eye is in the hand-over, not here.
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { pressables, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { EqualPair, GlassButton, Glyph, Note, PrimaryButton, QuietButton } from '../../../../app/ui/primitives';
import { Field } from '../../../../app/ui/forms';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { maskEmail } from '../maskEmail';
import { Group, Row } from '../kit';
import { EmChgSheet, PwChgSheet } from '../StepUpSheets';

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
    expect(labels(r.root).filter((l) => typeof l === 'string' && l.startsWith(he('exp.go')))).toEqual([]);
    expect(h.account.exportsMade).toBe(0);
  });

  it('11: the file is ready: "save on the phone" is the solid one, "share" is glass, side by side, under a glass note with the shield', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never);
    h.s().openSheet({ kind: 'exp' });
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
    h.store.setState({ exportView: { phase: 'ready', handle: 'x', sizeLabel: '1 MB' } } as never);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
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
    await act(() => h.store.setState({ withdrawPending: { at: 'x' } as never, pendingMoments: [{}] as never }));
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
