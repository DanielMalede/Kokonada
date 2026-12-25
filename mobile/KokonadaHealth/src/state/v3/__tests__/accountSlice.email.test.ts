// MB-810: what the store makes of the answers of the e-mail account's routes that the walk does not meet.
import { accountHarness } from './__fixtures__/accountHarness';

const MAIL = 'me@example.com';
const row = () => ({ password: 'a long sentence to recall', verified: true, code: null, sends: 0, failedLogins: 0 });
async function inside() {
  const h = await accountHarness({ emailAccounts: true });
  h.account.users.set(MAIL, row());
  h.signIn({ id: 'u1', kind: 'email', email: MAIL, newPhoneUntil: null });
  return h;
}
async function atNewPassword() {
  const h = await inside();
  h.s().openEmail({ mode: 'reset', lockEmail: MAIL });
  await h.s().resetRequest(MAIL);
  await h.s().resetVerify(MAIL, h.account.lastCode(MAIL));
  return h;
}

describe('a new password signs every device out, this one too', () => {
  it('the server says so on the socket before it answers: the form tells it, not the "signed out" screen', async () => {
    const h = await atNewPassword();
    const real = h.account.resetConfirm.bind(h.account);
    h.account.resetConfirm = async (t, pw) => { h.srv.push('auth_revoked', { v: 3, reason: 'password_reset' }); return real(t, pw); };
    expect(await h.s().resetConfirm('another long sentence')).toEqual({ ok: true });
    expect([h.s().screen, h.s().remote, h.s().session, h.s().toast?.key, h.closed.count]).toEqual(['email', null, null, 'e.toast.pwSaved', 1]);
  });

  it('the answer is lost and the session is over all the same: the "signed out" screen says it', async () => {
    const h = await atNewPassword();
    h.account.resetConfirm = async () => { h.s().endedRemotely('password_reset'); return { ok: false, code: 'NETWORK' }; };
    expect(await h.s().resetConfirm('another long sentence')).toMatchObject({ ok: false, code: 'NETWORK' });
    expect([h.s().screen, h.s().remote?.kind]).toEqual(['remote', 'signed_out']);
  });

  it('ten minutes after the code the server takes no new password: a new code is asked for', async () => {
    const h = await atNewPassword();
    h.account.resetConfirm = async () => ({ ok: false, code: 'UNAUTHENTICATED' });
    expect(await h.s().resetConfirm('another long sentence')).toEqual({ ok: false, code: 'CODE_EXPIRED' });
    expect(await h.s().resetConfirm('another long sentence')).toEqual({ ok: false, code: 'CODE_STALE' });
    expect(h.s().session?.email).toBe(MAIL);
  });
});

it('the server asks for a mailed code where the phone thought none was needed: the code sheet, over the sheet that asked', async () => {
  const h = await inside();
  h.account.changePassword = async () => ({ ok: false, code: 'STEPUP_REQUIRED' });
  h.account.requestEmailChange = async () => ({ ok: false, code: 'STEPUP_REQUIRED' });
  h.s().openSheet({ kind: 'pwchg' });
  expect(await h.s().changePassword('x', 'another long sentence')).toBe('stepup');
  expect(h.s().sheet).toEqual({ kind: 'stepup', back: { kind: 'pwchg' } });
  h.s().cancelStepUp();
  h.s().openSheet({ kind: 'emchg' });
  expect(await h.s().requestEmailChange('x', 'new@example.com')).toBe('stepup');
  expect(h.s().sheet).toEqual({ kind: 'stepup', back: { kind: 'emchg' } });
});

it('too many codes for the new address is its own answer', async () => {
  const h = await inside();
  h.account.requestEmailChange = async () => ({ ok: false, code: 'SENDS_LIMITED', retryAfterSec: 900 });
  expect(await h.s().requestEmailChange('x', 'new@example.com')).toBe('sends');
});

it.each([
  ['CODE_WRONG', 'wrong'], ['CODE_LOCKED', 'locked'], ['CODE_EXPIRED', 'expired'], ['CODE_STALE', 'stale'],
  ['NETWORK', 'offline'], ['RATE_LIMITED', 'limit'], ['SERVER', 'failed'], ['CONFLICT', 'failed'],
] as const)('the code of a new address answered %s reads as %s', async (code, said) => {
  const h = await inside();
  h.account.confirmEmailChange = async () => ({ ok: false, code });
  expect(await h.s().confirmEmailChange('123456')).toBe(said);
});
