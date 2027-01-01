// MB-847 (SP-16): while EMAIL_ACCOUNTS is off no email action reaches the server, whatever screen or old state called it; a
// Google account keeps all of its own.
import { accountHarness } from './__fixtures__/accountHarness';

const PW = 'a long sentence to recall';
const MAIL = ['signup', 'verify', 'resendCode', 'login', 'resetRequest', 'resetVerify', 'resetConfirm', 'changePassword', 'requestEmailChange', 'confirmEmailChange', 'linkGoogle', 'unlinkGoogle'] as const;

/** The real fake, with a note of every email call that reached it. */
async function mail(emailAccounts: boolean) {
  const h = await accountHarness({ emailAccounts });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
  const went: string[] = [];
  for (const k of MAIL) {
    const port = h.account as unknown as Record<string, (...a: unknown[]) => unknown>;
    const real = port[k].bind(h.account);
    port[k] = (...a) => { went.push(k); return real(...a); };
  }
  return { h, went };
}

it('off: every email action refuses and nothing is sent', async () => {
  const { h, went } = await mail(false);
  const s = h.s();
  const refused = { ok: false, code: 'NOT_BUILT' };
  expect(await s.emailSignup('me@example.com', PW)).toMatchObject(refused);
  expect(await s.emailVerify('me@example.com', '123456')).toMatchObject(refused);
  expect(await s.emailResend('me@example.com', 'signup')).toMatchObject(refused);
  expect(await s.emailLogin('me@example.com', PW)).toMatchObject(refused);
  expect(await s.resetRequest('me@example.com')).toMatchObject(refused);
  expect(await s.resetVerify('me@example.com', '123456')).toMatchObject(refused);
  expect(await s.resetConfirm(PW)).toMatchObject(refused);
  expect(await s.changePassword(PW, 'another long sentence')).toBe('failed');
  expect(await s.requestEmailChange(PW, 'new@example.com')).toBe('failed');
  expect(await s.confirmEmailChange('123456')).toBe('failed');
  expect([await s.linkGoogle(), await s.unlinkGoogle()]).toEqual(['failed', 'failed']);
  expect(went).toEqual([]);
});

it('on: the same calls go out', async () => {
  const { h, went } = await mail(true);
  await h.s().emailLogin('me@example.com', PW);
  await h.s().changePassword(PW, 'another long sentence');
  expect(went).toEqual(['login', 'changePassword']);
});

it('off: a Google account signs in, is told its address is Google\'s, and signs out', async () => {
  const h = await accountHarness();
  expect(await h.s().signInGoogle(true)).toBe('ok');
  expect(h.s().session).toMatchObject({ kind: 'google' });
  expect(await h.s().requestEmailChange('', 'new@example.com')).toBe('google');
  await h.s().signOut();
  expect([h.s().session, h.account.current]).toEqual([null, null]);
});
