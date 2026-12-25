// The account slice of the app store, against the stateful fake account (http.md H-30..H-49): the age check, Google
// sign-in (the tester path), the email flows behind EMAIL_ACCOUNTS_ENABLED, sign-out, deletion, export, step-up,
// password and email changes, and the remote ends of a session.
import { accountHarness } from './__fixtures__/accountHarness';
import { peekSignupSecret, clearSignupSecret } from '../signupSecret';
import { CODE_TRIES } from './__fixtures__/fakeAccount';

afterEach(() => clearSignupSecret());

describe('the age check', () => {
  it('under 16 is blocked: no account call, nothing about the birth date is kept', async () => {
    const h = await accountHarness();
    expect(h.s().checkAge(5, 2012, true)).toBe('blocked');
    expect(h.s().screen).toBe('blocked');
    expect(JSON.stringify(h.store.getState())).not.toMatch(/2012/);
    expect(h.account.calls).toEqual([]);
  });

  it('16 and 17 go on to sign-in as a minor; 18 and over do not', async () => {
    const h = await accountHarness();
    expect(h.s().checkAge(1, 2009, true)).toBe('ok');
    expect(h.s().screen).toBe('signin');
    expect(h.s().minor).toBe(true);
    expect(h.s().checkAge(1, 2000, true)).toBe('ok');
    expect(h.s().minor).toBe(false);
  });

  it('the consent box is required and an impossible date is refused, neither moves the screen', async () => {
    const h = await accountHarness();
    h.s().go('age');
    expect(h.s().checkAge(1, 2000, false)).toBe('consent');
    expect(h.s().checkAge(13, 2000, true)).toBe('invalid');
    expect(h.s().checkAge(1, 2999, true)).toBe('invalid');
    expect(h.s().screen).toBe('age');
  });

  it('onboarding leads to the age check when nobody is signed in, and to the board when someone is', async () => {
    const a = await accountHarness();
    a.s().go('onb'); a.s().onbNext(); a.s().onbNext(); a.s().onbNext();
    expect(a.s().screen).toBe('age');
    const b = await accountHarness({ signedIn: true });
    b.s().go('onb'); b.s().onbNext(); b.s().onbNext(); b.s().onbNext();
    expect(b.s().screen).toBe('session');
  });
});

describe('Google sign-in (the tester path)', () => {
  it('needs the terms box first: no call is made', async () => {
    const h = await accountHarness();
    expect(await h.s().signInGoogle(false)).toBe('terms');
    expect(h.account.calls).toEqual([]);
  });

  it('signs in, keeps the session and leaves for the board with a toast', async () => {
    const h = await accountHarness();
    h.s().go('signin');
    expect(await h.s().signInGoogle(true)).toBe('ok');
    expect(h.s().session).toMatchObject({ id: 'u1', kind: 'google', email: 'g@example.com' });
    expect(h.s().screen).toBe('session');
    expect(h.s().toast?.key).toBe('toast.googleIn');
  });

  it('a cancel is an outcome, not an error, and stays on the screen', async () => {
    const h = await accountHarness();
    h.s().go('signin');
    h.account.googleNext = { type: 'cancelled' };
    expect(await h.s().signInGoogle(true)).toBe('cancelled');
    expect(h.s().screen).toBe('signin');
    expect(h.s().session).toBeNull();
  });

  it('each failure comes back as its kind; offline makes no call', async () => {
    const h = await accountHarness();
    h.account.googleNext = { type: 'failed', kind: 'playServices' };
    expect(await h.s().signInGoogle(true)).toBe('playServices');
    h.account.googleNext = { type: 'failed', kind: 'emailHasPassword' };
    expect(await h.s().signInGoogle(true)).toBe('emailHasPassword');
    h.account.calls = [];
    h.s().setOnline(false);
    expect(await h.s().signInGoogle(true)).toBe('network');
    expect(h.account.calls).toEqual([]);
  });
});

describe('email accounts (EMAIL_ACCOUNTS_ENABLED)', () => {
  it('are closed while the flag is off', async () => {
    const h = await accountHarness();
    expect(h.s().emailGo('signup', true)).toBe('disabled');
    expect(h.s().screen).not.toBe('email');
  });

  it('the terms box comes first, then the email screen opens in that mode', async () => {
    const h = await accountHarness({ emailAccounts: true });
    expect(h.s().emailGo('signup', false)).toBe('terms');
    expect(h.s().emailGo('login', true)).toBe('ok');
    expect(h.s().screen).toBe('email');
    expect(h.s().emailEntry.mode).toBe('login');
  });

  it('signup then verify: the password never reaches the state and is cleared when the account opens', async () => {
    const h = await accountHarness({ emailAccounts: true });
    const pw = 'a long sentence to recall';
    expect(await h.s().emailSignup('me@example.com', pw)).toEqual({ ok: true });
    expect(peekSignupSecret()).toBe(pw);
    expect(JSON.stringify(h.store.getState())).not.toContain(pw);
    expect(h.account.calls).toContain('signup');
    const r = await h.s().emailVerify('me@example.com', h.account.lastCode('me@example.com'));
    expect(r).toEqual({ ok: true });
    expect(peekSignupSecret()).toBeNull();
    expect(h.s().session?.kind).toBe('email');
    expect(h.s().screen).toBe('session');
  });

  it('a wrong code counts down and the fifth locks it; a new code starts fresh', async () => {
    const h = await accountHarness({ emailAccounts: true });
    await h.s().emailSignup('me@example.com', 'a long sentence to recall');
    const first = await h.s().emailVerify('me@example.com', '000000');
    expect(first).toMatchObject({ ok: false, code: 'CODE_WRONG', triesLeft: CODE_TRIES - 1 });
    for (let i = 0; i < CODE_TRIES - 2; i++) await h.s().emailVerify('me@example.com', '000000');
    expect(await h.s().emailVerify('me@example.com', '000000')).toMatchObject({ ok: false, code: 'CODE_LOCKED' });
    expect(await h.s().emailResend('me@example.com', 'signup')).toEqual({ ok: true });
    expect(await h.s().emailVerify('me@example.com', h.account.lastCode('me@example.com'))).toEqual({ ok: true });
  });

  it('an expired code is refused', async () => {
    const h = await accountHarness({ emailAccounts: true });
    await h.s().emailSignup('me@example.com', 'a long sentence to recall');
    h.account.clock += 11 * 60 * 1000;
    expect(await h.s().emailVerify('me@example.com', h.account.lastCode('me@example.com'))).toMatchObject({ ok: false, code: 'CODE_EXPIRED' });
  });

  it('a weak password and a bad email are the server\'s answers, and the secret is not kept for them', async () => {
    const h = await accountHarness({ emailAccounts: true });
    expect(await h.s().emailSignup('me@example.com', 'short')).toMatchObject({ ok: false, code: 'WEAK_PASSWORD' });
    expect(await h.s().emailSignup('nope', 'a long sentence to recall')).toMatchObject({ ok: false, code: 'INVALID_EMAIL' });
    expect(peekSignupSecret()).toBeNull();
  });

  it('offline: every call answers NETWORK without reaching the port', async () => {
    const h = await accountHarness({ emailAccounts: true });
    h.s().setOnline(false);
    expect(await h.s().emailLogin('me@example.com', 'x')).toMatchObject({ ok: false, code: 'NETWORK' });
    expect(h.account.calls).toEqual([]);
  });

  it('login: the wrong password is generic, the right one signs in', async () => {
    const h = await accountHarness({ emailAccounts: true });
    await h.s().emailSignup('me@example.com', 'a long sentence to recall');
    await h.s().emailVerify('me@example.com', h.account.lastCode('me@example.com'));
    await h.s().signOut();
    expect(await h.s().emailLogin('me@example.com', 'nope nope nope')).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(await h.s().emailLogin('me@example.com', 'a long sentence to recall')).toEqual({ ok: true });
    expect(h.s().session?.email).toBe('me@example.com');
  });

  it('reset: code, new password, and every device (this one too) is signed out', async () => {
    const h = await accountHarness({ emailAccounts: true });
    await h.s().emailSignup('me@example.com', 'a long sentence to recall');
    await h.s().emailVerify('me@example.com', h.account.lastCode('me@example.com'));
    await h.s().signOut();
    expect(await h.s().resetRequest('me@example.com')).toEqual({ ok: true });
    expect(await h.s().resetVerify('me@example.com', '111111')).toMatchObject({ ok: false, code: 'CODE_WRONG' });
    expect(await h.s().resetVerify('me@example.com', h.account.lastCode('me@example.com'))).toEqual({ ok: true });
    expect(await h.s().resetConfirm('another long sentence')).toEqual({ ok: true });
    expect(h.s().session).toBeNull();
    expect(h.s().toast?.key).toBe('e.toast.pwSaved');
    expect(await h.s().emailLogin('me@example.com', 'another long sentence')).toEqual({ ok: true });
  });

  it('the secret leaves memory on back and the route carries nothing', async () => {
    const h = await accountHarness({ emailAccounts: true });
    h.s().emailGo('signup', true);
    await h.s().emailSignup('me@example.com', 'a long sentence to recall');
    expect(peekSignupSecret()).not.toBeNull();
    h.s().emailBack();
    expect(peekSignupSecret()).toBeNull();
    expect(h.s().screen).toBe('signin');
    expect(JSON.stringify(h.s().emailEntry)).not.toContain('sentence');
  });
});

describe('signing out', () => {
  it('ends the session, wipes what the phone holds and goes back to the age check', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().go('session');
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    await h.s().signOut();
    expect(h.account.signedOut).toBe(1);
    expect(h.s().session).toBeNull();
    expect(h.s().taps).toEqual([]);
    expect(h.s().screen).toBe('age');
    expect([h.s().endNote, h.s().toast]).toEqual([{ kind: 'out' }, null]); // prototype L824: the note on the age check
  });
});

describe('deleting the account', () => {
  const emailAccount = async (extra: Parameters<typeof accountHarness>[0] = {}) => {
    const h = await accountHarness({ emailAccounts: true, ...extra });
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    return h;
  };

  it('with a screen lock the phone confirms, the server deletes, the phone is wiped and the app restarts at the age check', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok';
    expect(await h.s().deleteAccount()).toBe('done');
    expect(h.lock.asked[0].title).toBe('אישור מחיקת החשבון ב-Kokonada');
    expect(h.account.deletion?.state).toBe('done');
    expect(h.s().session).toBeNull();
    expect(h.s().screen).toBe('age');
  });

  it('a cancelled prompt deletes nothing', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok'; h.lock.answer = 'cancel';
    expect(await h.s().deleteAccount()).toBe('cancelled');
    expect(h.account.deletion).toBeNull();
  });

  it('with no screen lock an email account types its password: wrong counts, right deletes', async () => {
    const h = await emailAccount();
    expect(await h.s().deleteAccount()).toBe('reauth_needed');
    expect(await h.s().deleteAccount({ password: 'wrong' })).toBe('wrong_password');
    expect(h.account.deletion).toBeNull();
    expect(await h.s().deleteAccount({ password: h.account.password })).toBe('done');
  });

  it('too many wrong passwords lock it for a while', async () => {
    const h = await emailAccount();
    for (let i = 0; i < 5; i++) await h.s().deleteAccount({ password: 'wrong' });
    expect(await h.s().deleteAccount({ password: h.account.password })).toBe('locked');
  });

  it('a Google account with no lock re-authenticates with Google', async () => {
    const h = await accountHarness({ signedIn: true });
    expect(await h.s().deleteAccount()).toBe('reauth_needed');
    expect(await h.s().deleteAccount({ reauth: true })).toBe('done');
  });

  it('on a new phone it asks for the emailed code first and resumes the deletion by itself once it is right', async () => {
    const h = await emailAccount();
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.s().openSheet({ kind: 'del' });
    expect(await h.s().deleteAccount()).toBe('stepup');
    expect(h.s().sheet).toMatchObject({ kind: 'stepup', back: { kind: 'del' } });
    await h.s().sendStepUpCode();
    expect(await h.s().verifyStepUp('000000')).toMatchObject({ ok: false, code: 'CODE_WRONG' });
    expect(h.account.deletion).toBeNull();
    expect(await h.s().verifyStepUp(h.account.lastStepUpCode('delete'))).toEqual({ ok: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(h.account.deletion?.state).toBe('done');
    expect(h.s().stepUpToken).toBeNull();
    expect(h.s().screen).toBe('age');
  });

  it('offline on a new phone: no deletion can be queued', async () => {
    const h = await emailAccount();
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('needs_connection');
    expect(h.outbox.items).toEqual([]);
  });

  it('offline with a screen lock: the phone confirms, the account locks and the deletion waits in the outbox', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok';
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('queued');
    expect(h.outbox.items).toEqual([expect.objectContaining({ kind: 'account_delete' })]);
    expect(h.s().deletion.phase).toBe('queued');
    expect(h.s().screen).toBe('delpend');
    await h.s().cancelDeletion();
    expect(h.outbox.items).toEqual([]);
    expect(h.s().screen).toBe('vault');
  });

  it('offline with no screen lock cannot confirm a deletion', async () => {
    const h = await emailAccount();
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('no_lock_offline');
    expect(h.outbox.items).toEqual([]);
  });

  it('an outbox that refuses is a failure, never a silent success', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok'; h.outbox.allow = false;
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('failed');
    expect(h.s().deletion.phase).toBe('failed');
  });

  it('a deletion the server has not finished waits on delpend and is checked against the receipt; done wipes and leaves', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok';
    h.account.deletionCompletes = false;
    expect(await h.s().deleteAccount()).toBe('sent');
    expect(h.s().screen).toBe('delpend');
    expect(h.s().session).not.toBeNull();
    await h.s().checkDeletion();
    expect(h.s().deletion).toMatchObject({ phase: 'sent', check: 'idle' });
    h.account.deletion!.state = 'done';
    await h.s().checkDeletion();
    expect(h.s().screen).toBe('age');
    expect(h.s().session).toBeNull();
  });

  it('a check that cannot reach the server says it could not confirm', async () => {
    const h = await emailAccount();
    h.lock.can = 'ok';
    h.account.deletionCompletes = false;
    await h.s().deleteAccount();
    h.account.online = false;
    await h.s().checkDeletion();
    expect(h.s().deletion.check).toBe('unknown');
    expect(h.s().screen).toBe('delpend');
  });
});

describe('exporting the data', () => {
  it('a phone with a lock confirms and the file is prepared', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    expect(await h.s().exportAll()).toBe('ready');
    expect(h.account.exportsMade).toBe(1);
    expect(h.s().exportView).toMatchObject({ phase: 'ready', sizeLabel: '48 KB' });
    expect(h.lock.asked[0].title).toBe('אישור ייצוא נתוני בריאות');
  });

  it('offline it is refused before anything is asked', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    h.s().setOnline(false);
    expect(await h.s().exportAll()).toBe('offline');
    expect(h.lock.asked).toEqual([]);
  });

  it('a dropped connection is a failure with a retry, and nothing is kept', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    h.account.online = false;
    expect(await h.s().exportAll()).toBe('failed');
    expect(h.s().exportView.phase).toBe('failed');
    h.account.online = true;
    expect(await h.s().exportAll()).toBe('ready');
  });

  it('on a new phone the code comes first, and the token is single use', async () => {
    const h = await accountHarness({ signedIn: true });
    h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    h.s().openSheet({ kind: 'exp' });
    expect(await h.s().exportAll()).toBe('stepup');
    await h.s().sendStepUpCode();
    await h.s().verifyStepUp(h.account.lastStepUpCode('export'));
    await new Promise((r) => setTimeout(r, 0));
    expect(h.account.exportsMade).toBe(1);
    expect(h.s().stepUpToken).toBeNull();
    expect(h.s().sheet).toMatchObject({ kind: 'exp' });
  });

  it('saving and sharing go through the phone', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    await h.s().exportAll();
    expect(await h.s().saveExport()).toBe('ok');
    expect(await h.s().shareExport()).toBe('ok');
    expect(h.phone.exportSaved).toEqual(['export-1']);
    expect(h.phone.exportShared).toEqual(['export-1']);
  });
});

describe('step-up, password and email changes', () => {
  const newPhone = async () => {
    const h = await accountHarness({ emailAccounts: true });
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    return h;
  };

  it('a step-up with the server down says so and sends nothing', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'pwchg' });
    await h.s().changePassword('x', 'a brand new sentence');
    h.s().setOnline(false);
    await h.s().sendStepUpCode();
    expect(h.s().stepUp?.sendErr).toBe('offline');
  });

  it('cancelling the step-up returns to the sheet it came from', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'pwchg' });
    expect(await h.s().changePassword(h.account.password, 'a brand new sentence')).toBe('stepup');
    h.s().cancelStepUp();
    expect(h.s().sheet).toEqual({ kind: 'pwchg' });
    expect(h.s().stepUp).toBeNull();
  });

  it('five wrong codes cancel the step-up code', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'pwchg' });
    await h.s().changePassword(h.account.password, 'a brand new sentence');
    await h.s().sendStepUpCode();
    for (let i = 0; i < CODE_TRIES; i++) await h.s().verifyStepUp('000000');
    expect(h.s().stepUp?.err).toMatchObject({ key: 'su.err.locked' });
  });

  it('changing the password: short and weak are refused, wrong current is counted, right succeeds after the code', async () => {
    const h = await newPhone();
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    expect(await h.s().changePassword(h.account.password, 'short')).toBe('short');
    expect(await h.s().changePassword(h.account.password, 'me and my long sentence')).toBe('weak');
    expect(await h.s().changePassword('wrong one here', 'a brand new sentence')).toBe('wrong');
    expect(await h.s().changePassword(h.account.password, 'a brand new sentence')).toBe('ok');
    expect(h.account.password).toBe('a brand new sentence');
    expect(h.s().toast?.key).toBe('pwchg.done');
  });

  it('a Google account cannot change its email; an email account sends a code to the new address and confirms it', async () => {
    const h = await newPhone();
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    expect(await h.s().requestEmailChange(h.account.password, 'bad')).toBe('mail');
    expect(await h.s().requestEmailChange(h.account.password, 'me@example.com')).toBe('same');
    expect(await h.s().requestEmailChange(h.account.password, 'new@example.com')).toBe('sent');
    expect(await h.s().confirmEmailChange('000000')).toBe('wrong');
    expect(await h.s().confirmEmailChange(h.account.pendingEmail!.code)).toBe('ok');
    expect(h.s().session?.email).toBe('new@example.com');
    h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
    expect(await h.s().requestEmailChange('x', 'new@example.com')).toBe('google');
  });
});

describe('"this was not me" and the remote end of a session', () => {
  it('an email account signs the others out and starts a reset', async () => {
    const h = await accountHarness({ emailAccounts: true });
    h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    expect(await h.s().notMe()).toBe('ok');
    expect(h.account.revoked).toEqual(['not_me']);
    expect(h.s().screen).toBe('email');
    expect(h.s().emailEntry.mode).toBe('reset');
  });

  it('a Google account only signs the others out, and stays', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().go('vault');
    expect(await h.s().notMe()).toBe('ok');
    expect(h.s().screen).toBe('vault');
    expect(h.s().toast?.key).toBe('notme.doneWeb'); // prototype L907: the Google account's own words
  });

  it('the server\'s auth_revoked wipes the phone and shows what happened', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().go('session');
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    h.srv.push('auth_revoked', { v: 3, reason: 'other_phone' });
    await new Promise((r) => setTimeout(r, 0));
    expect(h.s().screen).toBe('remote');
    expect(h.s().remote?.kind).toBe('other_phone');
    expect(h.s().session).toBeNull();
    expect(h.s().taps).toEqual([]);
    h.srv.push('auth_revoked', { v: 3, reason: 'account_deleted' });
    await new Promise((r) => setTimeout(r, 0));
    expect(h.s().remote?.kind).toBe('deleted');
  });

  it('a password reset or an email change elsewhere reads as "signed out"', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().endedRemotely('password_reset');
    expect(h.s().remote?.kind).toBe('signed_out');
  });

  it('signing in again after a remote end goes through the age check', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().endedRemotely('other_phone');
    h.s().leaveRemote();
    expect(h.s().screen).toBe('age');
    expect(h.s().remote).toBeNull();
  });
});

describe('health data held back after a withdrawal from a new phone', () => {
  const held = { at: '2026-12-10T10:00:00Z', model: 'Pixel 8', deleteAt: '2026-12-11T10:00:00Z' };

  it('keeping it only clears the notice', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().setWdHeld(held);
    expect(h.s().wdHeld?.model).toBe('Pixel 8');
    h.s().keepHeldData();
    expect(h.s().wdHeld).toBeNull();
    expect(h.account.heldDeleted).toBe(0);
  });

  it('deleting it now asks the server, and a refusal keeps the notice', async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().setWdHeld(held);
    h.account.online = false;
    expect(await h.s().deleteHeldNow()).toBe('failed');
    expect(h.s().wdHeld).not.toBeNull();
    h.account.online = true;
    expect(await h.s().deleteHeldNow()).toBe('ok');
    expect(h.account.heldDeleted).toBe(1);
    expect(h.s().wdHeld).toBeNull();
    expect(h.s().toast?.key).toBe('wdheldel.done');
  });
});
