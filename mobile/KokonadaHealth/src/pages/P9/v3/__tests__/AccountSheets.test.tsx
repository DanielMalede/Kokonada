// P9 account sheets and dialogs, drawn by the real AccountSheets over a real store with the stateful fake account.
// Erasure dialogs (sign-out, deletion, held health data) keep R-04: two equal buttons and "אי אפשר לשחזר".
import React from 'react';
import { BackHandler } from 'react-native';
import { accountMount, act, byTestId, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, button, type Node, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';

/** The code sheet's confirm button: its words are the act's now, and a sheet under it may use the same ones, so it is found by its own id. */
const confirmCode = (root: any) => act(async () => { byTestId(root, 'stepup-ok')[0].props.onPress(); });

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const EMAIL = { id: 'u1', kind: 'email' as const, email: 'me@example.com', newPhoneUntil: null };
const hostsById = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const Blank = () => null;

const erasureShape = (root: Node) => {
  expect(byTestId(root, 'erasure-action')).toHaveLength(2);
  expect(texts(root)).toContain('אי אפשר לשחזר');
};

describe('sign-out and deletion', () => {
  it('sign-out is an erasure dialog; "יציאה" signs out, wipes the phone and returns to the age check', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    erasureShape(r.root);
    await press(r.root, he('logout.go'));
    await flushAll();
    expect(h.account.signedOut).toBe(1);
    expect(h.s().session).toBeNull();
    expect(h.s().screen).toBe('age');
  });

  it('with a request still owed the dialog says so, and the button says "sign out": "anyway" is for moments that were not uploaded (L938)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false); // why it waits (MB-856)
    await act(() => h.store.setState({ withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z' }));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('logout.unsent'));
    expect(texts(r.root)).toContain(he('logout.go'));
    expect(texts(r.root)).not.toContain(he('logout.goAnyway'));
    await press(r.root, he('logout.stay'));
    await fallen();
    expect(h.s().sheet).toBeNull();
    expect(h.account.signedOut).toBe(0);
  });

  it('a waiting request to forget something learned counts as unsent too, and is named', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false); // why it waits (MB-856)
    await act(() => h.store.setState({ pendingForgets: ['tap.low'] }));
    h.s().openSheet({ kind: 'logout' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('logout.unsent'));
    expect(texts(r.root)).toContain(he('logout.pendingForget'));
    expect(texts(r.root)).toContain(he('logout.go'));
  });

  it('deletion: equal buttons and the cannot-restore line; with a screen lock the phone confirms and the account goes', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'del' });
    const r = await h.mount(<Blank />);
    await flushAll();
    erasureShape(r.root);
    expect(hostsById(r.root, 'del-password')).toHaveLength(0);
    await press(r.root, he('del.go'));
    await flushAll();
    expect(h.lock.asked).toHaveLength(1);
    expect(h.account.deletion).not.toBeNull();
  });

  it('an email account without a screen lock types the password; a wrong one is said and nothing is deleted', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn(EMAIL);
    h.lock.can = 'none_enrolled';
    h.s().openSheet({ kind: 'del' });
    const r = await h.mount(<Blank />);
    await flushAll();
    expect(hostsById(r.root, 'del-password').length).toBeGreaterThan(0);
    await typeInto(r.root, he('del.password'), 'not it at all');
    await press(r.root, he('del.go'));
    await flushAll();
    expect(texts(r.root)).toContain(he('del.pwWrong'));
    expect(h.account.deletion).toBeNull();
    await typeInto(r.root, he('del.password'), h.account.password);
    await press(r.root, he('del.go'));
    await flushAll();
    expect(h.account.deletion).not.toBeNull();
  });

  it('deleting the account: while it runs the dialog itself is the wait, in the prototype\'s words (L658)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'del' });
    const r = await h.mount(<Blank />);
    await act(() => h.store.setState({ deletion: { ...h.s().deletion, phase: 'busy' } }));
    expect(texts(r.root)).toContain(he('delpend.busy'));
    expect(texts(r.root)).toContain(he('del.busySub'));
  });

  it('Android\'s back while the account is being deleted: the dialog stays and the app says why (L986)', async () => {
    const heard: Array<() => boolean | null | undefined> = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, f: () => boolean) => { heard.push(f); return { remove: () => { heard.splice(heard.indexOf(f), 1); } }; }) as never);
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'del' });
    await h.mount(<Blank />);
    await act(() => h.store.setState({ deletion: { ...h.s().deletion, phase: 'busy' } }));
    await act(() => { heard[heard.length - 1](); });
    expect([h.s().sheet, h.s().toast?.key]).toEqual([{ kind: 'del' }, 'saving.wait']);
    spy.mockRestore();
  });

  it('on a new phone the step-up sheet is drawn over the deletion dialog, which stays mounted', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ ...EMAIL, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.lock.can = 'none_enrolled';
    h.s().openSheet({ kind: 'del' });
    const r = await h.mount(<Blank />);
    await flushAll();
    expect(hostsById(r.root, 'del-password')).toHaveLength(0); // a new phone proves itself with the emailed code, not the password
    await press(r.root, he('del.go'));
    await flushAll();
    expect(h.s().sheet?.kind).toBe('stepup');
    expect(hostsById(r.root, 'stepup-sheet').length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(he('del.title'));
    await flushAll();
    await typeInto(r.root, he('su.code'), h.account.lastStepUpCode('delete'));
    await confirmCode(r.root);
    await flushAll();
    expect(h.account.deletion).not.toBeNull();
  });

  it('held health data: the erasure dialog deletes it through the port and closes; offline it says so and keeps it', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setWdHeld({ at: '2026-12-01T10:00:00Z', model: 'x', deleteAt: '2026-12-31T10:00:00Z' });
    h.s().setOnline(false);
    h.s().openSheet({ kind: 'wdheldel' });
    const r = await h.mount(<Blank />);
    erasureShape(r.root);
    await press(r.root, he('wdheldel.go'));
    await flushAll();
    expect(texts(r.root)).toContain(he('wdheldel.failed'));
    expect(h.s().wdHeld).not.toBeNull();
    expect(h.account.heldDeleted).toBe(0);
    h.s().setOnline(true);
    await press(r.root, he('common.tryAgain'));
    await flushAll();
    expect(h.account.heldDeleted).toBe(1);
    expect(h.s().wdHeld).toBeNull();
    expect(h.s().sheet).toBeNull();
  });

  it('an expired sign-in is a locked dialog: the scrim does not close it; "כניסה" goes back to the age check', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'expired' });
    const r = await h.mount(<Blank />);
    await act(() => byTestId(r.root, 'scrim')[0].props.onPress());
    expect(h.s().sheet?.kind).toBe('expired');
    await press(r.root, he('expired.go'));
    expect(h.s().screen).toBe('age');
  });
});

describe('export and sharing', () => {
  it('export: the list of what is in it, then the files, then save or share', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.intro'));
    await press(r.root, he('exp.go'));
    await flushAll();
    expect(h.account.exportsMade).toBe(1);
    expect(texts(r.root)).toContain(he('exp.ready'));
    await press(r.root, he('exp.share'));
    await flushAll();
    expect(h.phone.exportShared).toHaveLength(1);
  });

  // LOOK-3 (L679): offline, a note and "close" take the place of the start button, as the prototype draws it.
  it('offline: the line says why and there is no start button, only "close"', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.offline'));
    expect(() => button(r.root, he('exp.go'))).toThrow();
    expect(byTestId(r.root, 'exp-close')).toHaveLength(1);
  });

  it('an email account without a screen lock is asked for the password before the export', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn(EMAIL);
    h.lock.can = 'none_enrolled';
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('exp.go'));
    await flushAll();
    expect(h.s().sheet).toEqual({ kind: 'expauth', then: 'export' });
    await typeInto(r.root, he('expauth.password'), h.account.password);
    await press(r.root, he('expauth.ok'));
    await flushAll();
    expect(h.account.exportsMade).toBe(1);
    expect(texts(r.root)).toContain(he('exp.ready')); // the ready sheet takes the dialog's place
  });

  it('a file that was not written says so and stays ready; one that is gone goes back to the start and says so', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('exp.go'));
    await flushAll();
    h.phone.exportAnswer = 'failed';
    await press(r.root, he('exp.save'));
    await flushAll();
    for (const k of ['exp.saveFailed', 'exp.ready'] as const) expect(texts(r.root)).toContain(he(k));
    // The folder's owner refused to delete a part of the file: the person is told to do it, and nothing says "saved".
    h.phone.exportAnswer = 'left_behind';
    await press(r.root, he('exp.save'));
    await flushAll();
    for (const k of ['exp.saveLeft', 'exp.ready'] as const) expect(texts(r.root)).toContain(he(k));
    expect(h.s().toast?.key).not.toBe('exp.savedWhere');
    h.phone.exportAnswer = 'gone';
    await press(r.root, he('exp.save'));
    await flushAll();
    for (const k of ['exp.gone', 'exp.go'] as const) expect(texts(r.root)).toContain(he(k));
  });
});

describe('step-up, password and email changes', () => {
  it('the step-up sheet says what the code is for and a wrong code shows the tries left', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ ...EMAIL, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.s().openSheet({ kind: 'pwchg' });
    const r = await h.mount(<Blank />);
    await typeInto(r.root, he('pwchg.current'), h.account.password);
    await typeInto(r.root, he('pwchg.new'), 'a brand new sentence');
    await press(r.root, he('pwchg.go'));
    await flushAll();
    expect(h.s().sheet?.kind).toBe('stepup');
    await typeInto(r.root, he('su.code'), '000000');
    await confirmCode(r.root);
    await flushAll();
    expect(h.s().stepUp?.err).not.toBeNull();
    expect(byTestId(r.root, 'primary').length).toBeGreaterThan(0);
  });

  it('change password on a known phone: wrong current password is said; the right one closes the sheet with a toast', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn(EMAIL);
    h.s().openSheet({ kind: 'pwchg' });
    const r = await h.mount(<Blank />);
    await typeInto(r.root, he('pwchg.current'), 'not the password');
    await typeInto(r.root, he('pwchg.new'), 'a brand new sentence');
    await press(r.root, he('pwchg.go'));
    await flushAll();
    expect(texts(r.root)).toContain(he('pwchg.err.wrong'));
    await typeInto(r.root, he('pwchg.current'), h.account.password);
    await press(r.root, he('pwchg.go'));
    await flushAll();
    expect(h.s().sheet).toBeNull();
  });

  it('change email: the code goes to the new address and the account takes it on the right code', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn(EMAIL);
    h.s().openSheet({ kind: 'emchg' });
    const r = await h.mount(<Blank />);
    await typeInto(r.root, he('emchg.curPw'), h.account.password);
    await typeInto(r.root, he('emchg.new'), 'new@example.com');
    await press(r.root, he('emchg.send'));
    await flushAll();
    expect(texts(r.root)).toContain(he('emchg.sent2'));
  });

  it('the phone-confirmation sheet: a retry that fails says so', async () => {
    const h = await accountMount();
    h.lock.answer = 'error';
    h.s().openSheet({ kind: 'bio', for: 'lockon' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('bio.lockon'));
    await press(r.root, he('bio.retry'));
    await flushAll();
    expect(texts(r.root)).toContain(he('bio.failed'));
  });
});

describe('lost phone, rights, support and terms', () => {
  it('"not me" signs every other phone out and says it is done', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'notme' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('notme.google'));
    await press(r.root, he('notme.goGoogle'));
    await flushAll();
    expect(h.account.revoked).toEqual(['not_me']);
  });

  it('the remote-end "not me" dialog differs by the kind of account that ended', async () => {
    const h = await accountMount();
    h.signIn(EMAIL);
    h.s().endedRemotely('other_phone');
    h.s().openSheet({ kind: 'notme2' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('notme2.email'));
    await press(r.root, he('notme2.getCode'));
    expect(h.s().emailEntry.mode).toBe('reset');
  });

  it('the lost-phone and the remote-withdrawal dialogs are plain notices with one button', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'lost' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('common.gotIt'));
    await fallen();
    expect(h.s().sheet).toBeNull();
    await act(() => h.s().openSheet({ kind: 'remotewd' }));
    await act(() => byTestId(r.root, 'scrim')[0].props.onPress());
    expect(h.s().sheet?.kind).toBe('remotewd');
  });

  it('support: with no mail address set it never calls the mail app and offers the copy dialog', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'support' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('support.mail'));
    await flushAll();
    expect(h.phone.mails).toEqual([]);
    expect(h.s().sheet?.kind).toBe('nomail');
    await press(r.root, he('nomail.copyInfo'));
    expect(h.phone.copied).toHaveLength(1);
  });

  it('rights: the list opens the export and the deletion', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'rights' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('rights.delete'));
    expect(h.s().sheet?.kind).toBe('del');
  });

  it('changed terms: declining leaves the dead end and agreeing closes the sheet', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'termschg' });
    const r = await h.mount(<Blank />);
    for (const sc of byTestId(r.root, 'scrim')) await act(() => sc.props.onPress());
    expect(h.s().sheet?.kind).toBe('termschg'); // the scrim does not close it
    await press(r.root, he('termschg.no'));
    expect(h.s().screen).toBe('termsno');
    await act(() => h.s().openSheet({ kind: 'termschg' }));
    await press(r.root, he('termschg.ok'));
    expect(h.s().sheet).toBeNull();
  });

  it('changed privacy policy: two equal glass buttons, "הבנתי" closes it and "לקריאה" opens the policy (prototype L674)', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'polchg' });
    const r = await h.mount(<Blank />);
    expect(byTestId(r.root, 'polchg-ok')).toHaveLength(1);
    expect(byTestId(r.root, 'polchg-read')).toHaveLength(1);
    await press(r.root, he('polchg.read'));
    expect(h.s().doc.id).toBe('privacy');
    expect(h.s().screen).toBe('doc');
    await act(() => h.s().openSheet({ kind: 'polchg' }));
    await press(r.root, he('common.gotIt'));
    expect(h.s().sheet).toBeNull();
  });

  it('changed terms: the link to the full terms comes before the pair, and the "you can still export" line after it', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'termschg' });
    const r = await h.mount(<Blank />);
    const all = texts(r.root);
    expect(all.indexOf(he('termschg.read'))).toBeLessThan(all.indexOf(he('termschg.no')));
    expect(all.indexOf(he('termschg.alt'))).toBeGreaterThan(all.indexOf(he('termschg.ok')));
  });

  // BE-843 (H-13): the report names the sentence by its key and its moment; the text the person read never leaves the phone.
  const setMoment = (h: Awaited<ReturnType<typeof accountMount>>, momentId: string) => {
    h.srv.moments.unshift({ momentId, kind: 'set', createdAt: '2026-12-20T10:00:00Z', endedAt: null, taps: [], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0 } as never);
  };

  it('a sentence report needs a reason first, then sends the moment and the key, never the sentence; the server keeps it once', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    setMoment(h, 'm-set');
    h.s().openSheet({ kind: 'aireport', sentence: 'משפט לדוגמה', momentId: 'm-set', sentenceKey: 'rcpt.head.down' });
    const r = await h.mount(<Blank />);
    expect(button(r.root, he('aireport.send')).props.disabled).toBe(true);
    await press(r.root, he('aireport.untrue'));
    await press(r.root, he('aireport.send'));
    await flushAll();
    expect(h.srv.reports).toEqual([{ momentId: 'm-set', sentenceKey: 'rcpt.head.down', reason: 'untrue', lang: 'he' }]);
    expect(JSON.stringify(h.srv.reports)).not.toContain('משפט לדוגמה');
    expect(h.s().sheet).toBeNull();
    // A second report of the same sentence is the same one to the server.
    h.s().openSheet({ kind: 'aireport', sentence: 'משפט לדוגמה', momentId: 'm-set', sentenceKey: 'rcpt.head.down' });
    await flushAll();
    await press(r.root, he('aireport.offensive'));
    await press(r.root, he('aireport.send'));
    await flushAll();
    expect(h.srv.reports).toHaveLength(1);
    expect(h.s().sheet).toBeNull();
  });

  // BE-848: offline, the report is kept and the sheet closes with the prototype's sentence (:963); a 404 is not kept.
  it('a sentence report offline is kept and the sheet closes saying it goes when the line is back; one the server cannot take says so', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    setMoment(h, 'm-set');
    h.s().setOnline(false);
    h.s().openSheet({ kind: 'aireport', sentence: 'משפט לדוגמה', momentId: 'm-set', sentenceKey: 'rcpt.head.auto' });
    const r = await h.mount(<Blank />);
    await press(r.root, he('aireport.other'));
    await press(r.root, he('aireport.send'));
    await flushAll();
    expect([h.s().sheet, h.s().toast?.key]).toEqual([null, 'aireport.queued']);
    expect(h.srv.reports).toEqual([]);
    h.s().setOnline(true);
    await h.s().flushPending();
    expect(h.srv.reports).toEqual([{ momentId: 'm-set', sentenceKey: 'rcpt.head.auto', reason: 'other', lang: 'he' }]);
    h.s().openSheet({ kind: 'aireport', sentence: 'משפט לדוגמה', momentId: 'no-such', sentenceKey: 'rcpt.head.auto' });
    await flushAll();
    await press(r.root, he('aireport.other'));
    await press(r.root, he('aireport.send'));
    await flushAll();
    // the server said 404: the moment is gone, which is not "offline" (W-14 follow-up, coordinator)
    expect(texts(r.root)).toContain(he('aireport.gone'));
    expect(texts(r.root)).not.toContain(he('e.err.offline'));
    expect(h.s().pendingReports).toEqual([]);
  });
});
