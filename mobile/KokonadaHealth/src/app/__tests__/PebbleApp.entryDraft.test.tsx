// MB-830: the terms tick is dropped by a real sign-in: the session moves first, PebbleApp builds the account's own store and takes the
// sign-in screen away, and only then does the old store hear Google's answer (accountPort.ts, PebbleApp.tsx).
import React from 'react';
import { act, byTestId, press, render } from '../ui/__tests__/__fixtures__/rt';
import { flushAll, typeInto } from '../ui/__tests__/__fixtures__/accountMount';
import { accountHarness, FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../AppContext';
import { GOOGLE_WORDS } from '../ui/GoogleButton';
import { PebbleApp } from '../PebbleApp';
import { SignInScreen } from '../../pages/P11/v3/SignInScreen';
import { entryDraft } from '../../pages/P12/v3/entryDraft';
import { t, type StrKey } from '../../i18n/v3/t';
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { googleAccountPort } from '../accountPort';
import { signedInSource } from '../sessionWatch';
import { EmailScreen } from '../../pages/P11/v3/EmailScreen';
import { emailPhone } from './__fixtures__/emailPhone';

async function onSignIn() {
  entryDraft.clear();
  const h = await accountHarness({ local: new FakeLocal(), boot: false });
  let key: string | null = null;
  const subs = new Set<() => void>();
  const signedIn = { key: () => key, subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; } };
  let answer = () => {};
  const real = h.account.signInGoogle.bind(h.account);
  h.account.signInGoogle = async (lang) => {
    const out = await real(lang);
    if (out.type === 'signedIn') { key = `1:${out.session.id}`; [...subs].forEach((f) => f()); }
    await new Promise<void>((r) => { answer = r; }); // the rest of the sign-in, while the app is drawn again
    return out;
  };
  const r = await render(<PebbleApp makeServices={() => h.svc} fallback={null} signedIn={signedIn} />);
  await flushAll();
  const store = () => r.root.findByType(AppProvider).props.store;
  await act(() => { store().setState({ screen: 'signin' }); });
  await flushAll();
  const first = store();
  await press(r.root, t('si.terms.check', 'he'));
  expect(entryDraft.read().terms).toBe(true);
  await press(r.root, GOOGLE_WORDS); // the button's name is the words Google drew on it (UI-1138)
  await flushAll();
  return { h, r, store, first, end: async () => { await act(() => answer()); await flushAll(); } };
}

it('a sign-in with Google drops the tick, though its screen is gone before the answer comes', async () => {
  const m = await onSignIn();
  expect([m.store() !== m.first, m.r.root.findAllByType(SignInScreen).length]).toEqual([true, 0]);
  await m.end();
  expect(entryDraft.read().terms).toBe(false);
});

it('so does an e-mail account, made and signed in to again (MB-836)', async () => {
  entryDraft.clear();
  const phone = await emailPhone();
  try {
    const he = (k: StrKey) => t(k, 'he');
    const h = await accountHarness({ emailAccounts: true, boot: false });
    const source = signedInSource(authSession, currentUserStore);
    const known = () => { const w = source.current(); return w ? { id: w.accountId, kind: 'email' as const, email: w.email, newPhoneUntil: null } : null; };
    const r = await render(<PebbleApp makeServices={() => ({ ...h.svc, account: googleAccountPort(known) })} fallback={null} signedIn={source} />);
    const store = () => r.root.findByType(AppProvider).props.store;
    const type = async (label: StrKey, v: string) => { await typeInto(r.root, he(label), v); await flushAll(); };
    const form = async (mode: StrKey) => {
      await act(() => { store().setState({ screen: 'signin' }); });
      await flushAll();
      if (!byTestId(r.root, 'terms-box')[0].props.accessibilityState.checked) await press(r.root, he('si.terms.check'));
      await press(r.root, he(mode));
      await flushAll();
      expect(entryDraft.read().terms).toBe(true);
      await type('e.email', 'dana@example.com');
      await type('e.password', 'a long sentence to recall');
    };
    await form('si.email.signup');
    await press(r.root, he('e.signup.go'));
    await flushAll();
    await type('e.code.label', phone.srv.lastCode('dana@example.com', 'signup'));
    await flushAll(8);
    expect([store().getState().session?.email, r.root.findAllByType(EmailScreen).length, entryDraft.read().terms]).toEqual(['dana@example.com', 0, false]);

    await act(() => store().getState().signOut());
    await flushAll();
    await form('si.email.login');
    await press(r.root, he('e.login.go'));
    await flushAll(8);
    expect([store().getState().session?.email, r.root.findAllByType(EmailScreen).length, entryDraft.read().terms]).toEqual(['dana@example.com', 0, false]);
  } finally { await phone.off(); }
});
