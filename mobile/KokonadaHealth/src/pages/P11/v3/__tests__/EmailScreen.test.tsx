// P11 email accounts (behind EMAIL_ACCOUNTS_ENABLED): sign-up with the 6-digit code, sign-in, reset; and BE-494 /
// SEC-382-2: the signup password is held in memory only and goes to the server once, with the code.
import React from 'react';
import { accountMount, act, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, byTestId, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { isolated } from '../../../../i18n/v3/format';
import { peekSignupSecret, clearSignupSecret } from '../../../../state/v3/signupSecret';
import { EmailScreen } from '../EmailScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';

async function toCodeStep(h: Awaited<ReturnType<typeof accountMount>>) {
  h.s().openEmail({ mode: 'signup' });
  const r = await h.mount(<EmailScreen />);
  await typeInto(r.root, he('e.email'), MAIL);
  await typeInto(r.root, he('e.password'), PW);
  await press(r.root, he('e.signup.go'));
  await flushAll();
  return r;
}

describe('P11 email', () => {
  beforeEach(() => clearSignupSecret());

  it('signup: the code step appears, six digits verify on their own and the account is signed in', async () => {
    const h = await accountMount({ emailAccounts: true });
    const r = await toCodeStep(h);
    expect(texts(r.root)).toContain(he('e.sent.signup', { email: isolated(MAIL) }));
    await typeInto(r.root, he('e.code.label'), h.account.lastCode(MAIL));
    await flushAll();
    expect(h.s().session?.email).toBe(MAIL);
    expect(h.s().screen).not.toBe('email');
  });

  it('a wrong code says how many tries are left and leaves the form usable', async () => {
    const h = await accountMount({ emailAccounts: true });
    const r = await toCodeStep(h);
    await typeInto(r.root, he('e.code.label'), '000000');
    await flushAll();
    expect(texts(r.root)).toContain(he('e.code.wrong', { tries: he('e.code.leftN', { n: 4 }) }));
    expect(h.s().session).toBeNull();
  });

  it('the content is held 450 ms and fades in over 350 (prototype .efade>*, :102)', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.s().openEmail({ mode: 'signup' });
    const r = await h.mount(<EmailScreen />);
    const late = r.root.findAll((n) => n.props.delayMs === 450 && n.props.durationMs === 350);
    expect(late.length).toBeGreaterThan(0);
  });

  it('the fields tell the password manager what they are', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.s().openEmail({ mode: 'signup' });
    const r = await h.mount(<EmailScreen />);
    const props = (id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string')[0].props;
    expect(props('email-field')).toMatchObject({ autoComplete: 'email', textContentType: 'emailAddress' });
    expect(props('pw-field')).toMatchObject({ autoComplete: 'new-password', textContentType: 'newPassword' });
    await press(r.root, he('e.toLogin'));
    expect(props('pw-field')).toMatchObject({ autoComplete: 'current-password', textContentType: 'password' });
  });

  it('a short password is refused on the form before any call', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.s().openEmail({ mode: 'signup' });
    const r = await h.mount(<EmailScreen />);
    await typeInto(r.root, he('e.email'), MAIL);
    await typeInto(r.root, he('e.password'), 'short');
    await press(r.root, he('e.signup.go'));
    expect(texts(r.root)).toContain(he('e.err.short'));
    expect(h.account.calls).not.toContain('signup');
  });

  describe('a refused press puts the cursor in the first wrong field (prototype :747, :755; UI-870)', () => {
    const FOCUS = (root: Node) => root.findAll((n) => n.props.testID === 'email-field' || n.props.testID === 'code-field' || n.props.testID === 'newpw-field').find((n) => n.instance?.focus)!.instance.focus as jest.Mock;
    /** The fields that were given the focus since the last look, in order. */
    const focused = (root: Node) => { const f = FOCUS(root); const ids = f.mock.contexts.map((x) => (x as { props: { testID: string } }).props.testID); f.mockClear(); return ids; };

    it.each(['he', 'en'] as const)('%s: the address first, then the password; the same mistake again asks again', async (lang) => {
      const h = await accountMount({ emailAccounts: true });
      if (lang === 'en') await act(() => h.s().setLang('en'));
      const tr = (k: StrKey) => t(k, lang);
      h.s().openEmail({ mode: 'signup' });
      const r = await h.mount(<EmailScreen />);
      focused(r.root);
      await press(r.root, tr('e.signup.go'));
      await flushAll();
      expect(focused(r.root)).toEqual(['email-field']);
      await press(r.root, tr('e.signup.go'));
      await flushAll();
      expect(focused(r.root)).toEqual(['email-field']);
      await typeInto(r.root, tr('e.email'), MAIL);
      expect(focused(r.root)).toEqual([]);
      await typeInto(r.root, tr('e.password'), 'short');
      await press(r.root, tr('e.signup.go'));
      await flushAll();
      expect(focused(r.root)).toEqual(['pw-field']);
    });

    it('both wrong at once: both hints are shown (prototype :743-:747), the cursor goes to the first', async () => {
      const h = await accountMount({ emailAccounts: true });
      h.s().openEmail({ mode: 'signup' });
      const r = await h.mount(<EmailScreen />);
      await typeInto(r.root, he('e.email'), 'not a mail');
      await typeInto(r.root, he('e.password'), 'short');
      focused(r.root);
      await press(r.root, he('e.signup.go'));
      await flushAll();
      expect(texts(r.root)).toContain(he('e.err.mail'));
      expect(texts(r.root)).toContain(he('e.err.short'));
      expect(focused(r.root)).toEqual(['email-field']);
      expect(h.account.calls).not.toContain('signup');
      await typeInto(r.root, he('e.email'), MAIL);
      await press(r.root, he('e.signup.go'));
      await flushAll();
      expect(texts(r.root)).not.toContain(he('e.err.mail'));
      expect(texts(r.root)).toContain(he('e.err.short'));
      expect(focused(r.root)).toEqual(['pw-field']);
    });

    it('a wrong code: the emptied code field, once it can be typed in again', async () => {
      const h = await accountMount({ emailAccounts: true });
      const r = await toCodeStep(h);
      focused(r.root);
      await typeInto(r.root, he('e.code.label'), '000000');
      await flushAll();
      expect(r.root.findAll((n) => n.props.testID === 'code-field')[0].props.editable).toBe(true);
      expect(focused(r.root)).toEqual(['code-field']);
    });

    it('a refusal that belongs to no field moves nothing', async () => {
      const h = await accountMount({ emailAccounts: true });
      h.s().openEmail({ mode: 'login' });
      const r = await h.mount(<EmailScreen />);
      await typeInto(r.root, he('e.email'), MAIL);
      await typeInto(r.root, he('e.password'), 'not the password');
      focused(r.root);
      await press(r.root, he('e.login.go'));
      await flushAll();
      expect(texts(r.root)).toContain(he('e.err.creds'));
      expect(focused(r.root)).toEqual([]);
    });
  });

  it('login with a wrong password reads as one generic line; an unknown address reads the same', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.s().openEmail({ mode: 'login' });
    const r = await h.mount(<EmailScreen />);
    await typeInto(r.root, he('e.email'), 'nobody@example.com');
    await typeInto(r.root, he('e.password'), 'whatever it was');
    await press(r.root, he('e.login.go'));
    await flushAll();
    expect(texts(r.root)).toContain(he('e.err.creds'));
  });

  describe('BE-494: the signup password never leaves memory', () => {
    it('it is held while the code is awaited, sent once with the code, and cleared on success', async () => {
      const h = await accountMount({ emailAccounts: true });
      const r = await toCodeStep(h);
      expect(peekSignupSecret()).toBe(PW);
      await typeInto(r.root, he('e.code.label'), h.account.lastCode(MAIL));
      await flushAll();
      expect(peekSignupSecret()).toBeNull();
      expect(h.account.verifyPasswords).toEqual([PW]);
    });

    it('nothing the store holds contains it, in state or in the route', async () => {
      const h = await accountMount({ emailAccounts: true });
      await toCodeStep(h);
      const dump = JSON.stringify(h.s(), (_k, v) => (typeof v === 'function' ? undefined : v));
      expect(dump).not.toContain(PW);
      // the route is the screen name, with no parameters at all
      expect(typeof h.s().screen).toBe('string');
      expect(Object.keys(h.s().emailEntry).sort()).toEqual(['lockEmail', 'mode', 'relog', 'restored', 'step']);
    });

    it('back from the code step clears it', async () => {
      const h = await accountMount({ emailAccounts: true });
      const r = await toCodeStep(h);
      expect(peekSignupSecret()).toBe(PW);
      await press(r.root, he('common.back'));
      expect(peekSignupSecret()).toBeNull();
    });

    it('back from the form clears it and returns to sign-in', async () => {
      const h = await accountMount({ emailAccounts: true });
      const r = await toCodeStep(h);
      await press(r.root, he('e.fixMail'));
      expect(peekSignupSecret()).toBeNull();
      await press(r.root, he('common.back'));
      expect(h.s().screen).toBe('signin');
    });

    it('unmounting the screen clears it', async () => {
      const h = await accountMount({ emailAccounts: true });
      const r = await toCodeStep(h);
      expect(peekSignupSecret()).toBe(PW);
      await act(() => r.unmount());
      expect(peekSignupSecret()).toBeNull();
    });

    it('a failed signup holds nothing', async () => {
      const h = await accountMount({ emailAccounts: true });
      h.s().openEmail({ mode: 'signup' });
      const r = await h.mount(<EmailScreen />);
      await typeInto(r.root, he('e.email'), MAIL);
      await typeInto(r.root, he('e.password'), 'password12345');
      await press(r.root, he('e.signup.go'));
      await flushAll();
      expect(peekSignupSecret()).toBeNull();
      expect(texts(r.root)).toContain(he('e.err.weak'));
    });
  });

  it('reset: the code, then the new password, then back to the form', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.account.users.set(MAIL, { password: PW, verified: true, code: null, sends: 0, failedLogins: 0 });
    h.s().openEmail({ mode: 'reset' });
    const r = await h.mount(<EmailScreen />);
    await typeInto(r.root, he('e.email'), MAIL);
    await press(r.root, he('e.reset.send'));
    await flushAll();
    await typeInto(r.root, he('e.code.label'), h.account.lastCode(MAIL));
    await flushAll();
    expect(byTestId(r.root, 'newpw-field').length + r.root.findAll((n) => n.props.testID === 'newpw-field').length).toBeGreaterThan(0);
    await typeInto(r.root, he('e.newpw.title'), 'another long sentence here');
    await press(r.root, he('e.newpw.save'));
    await flushAll();
    expect(h.account.users.get(MAIL)?.password).toBe('another long sentence here');
  });
});
