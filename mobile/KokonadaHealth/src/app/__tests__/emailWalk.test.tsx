// MB-810: every e-mail screen once, as a person walks them: the real screens and store over the real port, REST client and session,
// with the stateful fake of the server's account routes behind `fetch` and the inbox it fills. Nothing of a password or a code is
// written anywhere on the way.
import React from 'react';
import { AppProvider } from '../AppContext';
import { AccountSheets } from '../../navigation/v3/AccountSheets';
import { accountHarness } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { createAppStore, type AppStore } from '../../state/v3/appStore';
import { act, press, render, texts, type R } from '../ui/__tests__/__fixtures__/rt';
import { flushAll, typeInto } from '../ui/__tests__/__fixtures__/accountMount';
import { t, type StrKey } from '../../i18n/v3/t';
import { isolated } from '../../i18n/v3/format';
import { EmailScreen } from '../../pages/P11/v3/EmailScreen';
import { peekSignupSecret } from '../../state/v3/signupSecret';
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { googleAccountPort } from '../accountPort';
import { PebbleApp } from '../PebbleApp';
import { signedInSource } from '../sessionWatch';
import { emailPhone, type EmailPhone } from './__fixtures__/emailPhone';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';
const PW2 = 'another long sentence here';
const NEW_MAIL = 'new@example.com';

let m: EmailPhone;
beforeEach(async () => { m = await emailPhone(); });
afterEach(async () => { await m.off(); });

it('sign up, a wrong code, a new code, verify, sign out, sign in, forgot, a new password, another address', async () => {
  const h = await accountHarness({ emailAccounts: true });
  const store: AppStore = createAppStore({ ...h.svc, account: googleAccountPort(), now: () => new Date() });
  await store.getState().boot();
  const s = () => store.getState();
  let r: R | null = null;
  const show = async (el: React.ReactElement) => {
    const old = r;
    if (old) await act(() => old.unmount());
    r = await render(<AppProvider store={store}>{el}<AccountSheets /></AppProvider>);
    return r.root;
  };
  const type = async (root: R['root'], label: StrKey, v: string) => { await typeInto(root, he(label), v); await flushAll(); };
  const tap = async (root: R['root'], label: StrKey) => { await press(root, he(label)); await flushAll(); };

  // Sign up.
  s().openEmail({ mode: 'signup' });
  let root = await show(<EmailScreen />);
  await type(root, 'e.email', MAIL);
  await type(root, 'e.password', PW);
  await tap(root, 'e.signup.go');
  expect(texts(root)).toContain(he('e.sent.signup', { email: isolated(MAIL) }));

  // Wrong codes until this one is blocked, then a new one.
  await type(root, 'e.code.label', '000000');
  expect(texts(root)).toContain(he('e.code.wrong', { tries: he('e.code.leftN', { n: 4 }) }));
  for (let i = 0; i < 4; i += 1) await type(root, 'e.code.label', '000000');
  expect(texts(root)).toContain(he('e.code.locked'));
  m.srv.clock += 60_000;
  await tap(root, 'e.resend');
  expect([s().toast?.key, m.srv.mails.length]).toEqual(['e.toast.resent', 2]);
  await type(root, 'e.code.label', m.srv.lastCode(MAIL, 'signup'));
  expect([s().session?.email, s().session?.kind, s().toast?.key, peekSignupSecret()]).toEqual([MAIL, 'email', 'e.toast.created', null]);

  // Sign out: the server is told, and the phone holds nothing.
  await act(() => s().signOut());
  await flushAll();
  expect([s().session, s().screen, m.disk.value, m.srv.loggedOut.length]).toEqual([null, 'age', null, 1]);

  // Sign in, with the wrong password first.
  s().openEmail({ mode: 'login' });
  root = await show(<EmailScreen />);
  await type(root, 'e.email', MAIL);
  await type(root, 'e.password', 'not the password');
  await tap(root, 'e.login.go');
  expect(texts(root)).toContain(he('e.err.creds'));
  await type(root, 'e.password', PW);
  await tap(root, 'e.login.go');
  expect([s().session?.email, s().toast?.key]).toEqual([MAIL, 'e.toast.signedIn']);
  await act(() => s().signOut());

  // Forgot the password: a code, a new one, and in with it. The old one is refused.
  s().openEmail({ mode: 'login' });
  root = await show(<EmailScreen />);
  await tap(root, 'e.forgot');
  await type(root, 'e.email', MAIL);
  await tap(root, 'e.reset.send');
  await type(root, 'e.code.label', m.srv.lastCode(MAIL, 'reset'));
  await type(root, 'e.newpw.title', PW2);
  await tap(root, 'e.newpw.save');
  expect([s().session, s().toast?.key]).toEqual([null, 'e.toast.pwSaved']);
  await type(root, 'e.password', PW);
  await tap(root, 'e.login.go');
  expect(texts(root)).toContain(he('e.err.creds'));
  await type(root, 'e.password', PW2);
  await tap(root, 'e.login.go');
  expect(s().session?.email).toBe(MAIL);

  // Another address, on a phone that signed in today: a code to the old one, then a code to the new one.
  const Blank = () => null;
  s().openSheet({ kind: 'emchg' });
  root = await show(<Blank />);
  await type(root, 'emchg.curPw', PW2);
  await type(root, 'emchg.new', NEW_MAIL);
  await tap(root, 'emchg.send');
  await type(root, 'su.code', m.srv.lastCode(MAIL, 'step_up email'));
  await tap(root, 'su.ok');
  expect(texts(root)).toContain(he('emchg.sent2'));
  await type(root, 'emchg.code', '000000');
  await tap(root, 'emchg.go');
  expect(texts(root)).toContain(he('emchg.err.code'));
  await type(root, 'emchg.code', m.srv.lastCode(NEW_MAIL, 'email_change'));
  await tap(root, 'emchg.go');
  expect([s().session?.email, s().toast?.key, s().sheet, m.srv.rows[0].email]).toEqual([NEW_MAIL, 'emchg.done', null, NEW_MAIL]);

  // Nothing typed was kept or written: not in the store, not in the keychain, not in a log line.
  const typed = [PW, PW2, 'not the password', ...m.srv.mails.map((x) => x.code)];
  const held = [JSON.stringify(s(), (_k, v) => (typeof v === 'function' ? undefined : v)), ...m.wrote].join('\n');
  expect(typed.filter((x) => held.includes(x))).toEqual([]);
  s().dispose();
  h.store.getState().dispose();
});

it('16-17 goes on from the birth date to the account that was made with an e-mail (MB-776)', async () => {
  const h = await accountHarness({ emailAccounts: true, boot: false });
  const signedIn = signedInSource(authSession, currentUserStore);
  const known = () => { const w = signedIn.current(); return w ? { id: w.accountId, kind: 'email' as const, email: w.email, newPhoneUntil: null } : null; };
  const r = await render(<PebbleApp makeServices={() => ({ ...h.svc, account: googleAccountPort(known) })} fallback={null} signedIn={signedIn} />);
  const store = (): AppStore => r.root.findByType(AppProvider).props.store;
  const first = store();
  await act(() => { first.getState().checkAge(1, first.getState().ageBounds().max - 17, true); });
  expect(first.getState().minor).toBe(true);
  await act(async () => { await first.getState().emailSignup(MAIL, PW); });
  await act(async () => { await first.getState().emailVerify(MAIL, m.srv.lastCode(MAIL, 'signup')); });
  await flushAll();
  expect(store()).not.toBe(first);
  expect([store().getState().session?.email, store().getState().minor]).toEqual([MAIL, true]);
});
