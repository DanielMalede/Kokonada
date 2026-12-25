// MB-810: the port's e-mail accounts (http.md H-30 to H-40) through the app's own REST client and session, over the stateful fake of
// the server's routes. What each request carries, what the phone holds after it, and the code each refusal comes back as.
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { googleAccountPort } from '../accountPort';
import type { Lang } from '../../i18n/v3/t';
import { emailPhone, type EmailPhone } from './__fixtures__/emailPhone';
import { eraseTokenOf } from './__fixtures__/fakeAuthServer';

const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';
let m: EmailPhone;
let lang: Lang = 'he';
const port = (seen: Array<string | undefined> = []) => googleAccountPort(undefined, async (_id, toast) => { seen.push(toast); }, () => lang);
beforeEach(async () => { lang = 'he'; m = await emailPhone(); });
afterEach(async () => { await m.off(); });

describe('sign-up and its code', () => {
  it('a sign-up holds nothing; the right code installs the session, the erase token and the 24 hours', async () => {
    const seen: Array<string | undefined> = [];
    const p = port(seen);
    expect(await p.signup(MAIL, PW, 'en')).toEqual({ ok: true, data: {} });
    expect(m.srv.sent('POST /api/auth/signup')[0].body).toEqual({ email: MAIL, password: PW, lang: 'en' });
    expect([authSession.hasSession(), m.srv.mails[0].lang]).toEqual([false, 'en']);
    const r = await p.verify(MAIL, m.srv.lastCode(MAIL, 'signup'), PW);
    const id = m.srv.rows[0].id;
    expect(r).toMatchObject({ ok: true, data: { id, kind: 'email', email: MAIL, googleLinked: false } });
    expect(m.srv.sent('POST /api/auth/verify')[0].body).toMatchObject({ purpose: 'signup', installation: { installationId: 'i-1', sig: expect.stringMatching(/^sig\(sign_in password:dana@example\.com n-/) } });
    expect(Date.parse(p.session()!.newPhoneUntil!) - Date.now()).toBeGreaterThan(23 * 3_600_000);
    expect([authSession.getSessionUid(), JSON.parse(m.disk.value!).uid, currentUserStore.getState().user?.id]).toEqual([id, id, id]);
    await new Promise((res) => setImmediate(res));
    expect(m.box.s.tokens.get(id)).toBe(eraseTokenOf(id));
    expect(seen).toEqual(['e.toast.created']);
  });

  it('a wrong code says how many tries are left; the new one that was asked for works, the old one does not', async () => {
    const p = port();
    await p.signup(MAIL, PW, 'he');
    const first = m.srv.lastCode(MAIL, 'signup');
    expect(await p.verify(MAIL, '000000', PW)).toEqual({ ok: false, code: 'CODE_WRONG', triesLeft: 4 });
    m.srv.clock += 60_000;
    lang = 'en';
    expect(await p.resendCode(MAIL, 'signup')).toEqual({ ok: true, data: {} });
    expect(m.srv.mails[1].lang).toBe('en');
    expect(await p.verify(MAIL, first, PW)).toMatchObject({ ok: false, code: 'CODE_WRONG' });
    expect(await p.verify(MAIL, m.srv.lastCode(MAIL, 'signup'), PW)).toMatchObject({ ok: true });
  });

  // The server spends the code before it looks at the phone, so a second verify could only say "expired".
  it.each([['is refused', () => { m.srv.refusesPhone = true; }], ['cannot be checked', () => { m.srv.nonceStoreDown = true; }]] as const)('the code is right and this phone\'s signature %s: the person is signed in with the same password', async (_l, how) => {
    const p = port();
    await p.signup(MAIL, PW, 'he');
    how();
    expect(await p.verify(MAIL, m.srv.lastCode(MAIL, 'signup'), PW)).toMatchObject({ ok: true, data: { email: MAIL } });
    expect(m.srv.sent('POST /api/auth/login').map((l) => l.body)).toEqual([{ email: MAIL, password: PW }]);
    expect(m.box.s.tokens.size).toBe(0);
  });
});

describe('sign-in', () => {
  it('carries the signature for the address as the server writes it', async () => {
    m.srv.account(MAIL, PW);
    const seen: Array<string | undefined> = [];
    expect(await port(seen).login(' Dana@Example.com ', PW)).toMatchObject({ ok: true });
    expect(m.srv.sent('POST /api/auth/login')).toHaveLength(1);
    expect(seen).toEqual(['e.toast.signedIn']);
  });

  it('a signature the server refuses: signed in without it, once more and no further', async () => {
    m.srv.account(MAIL, PW);
    m.srv.refusesPhone = true;
    expect(await port().login(MAIL, PW)).toMatchObject({ ok: true });
    expect(m.srv.sent('POST /api/auth/login').map((l) => 'installation' in l.body)).toEqual([true, false]);
  });

  it('an account that was never verified: the code step then says "verified", not "created"', async () => {
    m.srv.account(MAIL, PW).verified = false;
    const seen: Array<string | undefined> = [];
    const p = port(seen);
    expect(await p.login(MAIL, PW)).toEqual({ ok: false, code: 'UNVERIFIED' });
    expect(await p.verify(MAIL, m.srv.lastCode(MAIL, 'signup'), PW)).toMatchObject({ ok: true });
    expect(seen).toEqual(['e.toast.verified']);
  });

  it('a keychain that refuses the session: no sign-in, and nothing half held', async () => {
    m.srv.account(MAIL, PW);
    m.disk.full = true;
    const p = port();
    expect(await p.login(MAIL, PW)).toEqual({ ok: false, code: 'NOT_KEPT' });
    expect([p.session(), authSession.hasSession(), currentUserStore.getState().user]).toEqual([null, false, null]);
  });
});

describe('a new password with a mailed code', () => {
  it('signs this phone out too: the held session goes, and the one the server answers with is ended there', async () => {
    m.srv.account(MAIL, PW);
    const p = port();
    await p.login(MAIL, PW);
    expect(await p.resetRequest(MAIL)).toEqual({ ok: true, data: {} });
    const v = await p.resetVerify(MAIL, m.srv.lastCode(MAIL, 'reset'));
    const token = v.ok ? v.data.resetToken : '';
    expect(await p.resetConfirm(token, 'short')).toEqual({ ok: false, code: 'WEAK_PASSWORD' });
    expect(p.session()?.email).toBe(MAIL);
    expect(await p.resetConfirm(token, 'another long sentence')).toEqual({ ok: true, data: {} });
    expect([p.session(), authSession.hasSession(), m.disk.value]).toEqual([null, false, null]);
    await new Promise((res) => setImmediate(res));
    expect(m.srv.loggedOut).toHaveLength(1);
    expect(await p.resetConfirm(token, 'another long sentence 2')).toEqual({ ok: false, code: 'UNAUTHENTICATED' });
    expect(await p.login(MAIL, PW)).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(await p.login(MAIL, 'another long sentence')).toMatchObject({ ok: true });
  });
});

describe('changes from inside the account', () => {
  const inside = async () => {
    m.srv.account(MAIL, PW);
    const p = port();
    await p.login(MAIL, PW);
    const code = async (action: 'password' | 'email') => {
      await p.stepUpCode(action, 'he');
      const r = await p.stepUpVerify(action, m.srv.lastCode(MAIL, `step_up ${action}`));
      m.srv.clock += 60_000;
      return r.ok ? r.data.stepUpToken : '';
    };
    return { p, code };
  };

  it('a new phone is asked for a code; one wrong password is counted once and refreshes nothing', async () => {
    const { p, code } = await inside();
    expect(await p.changePassword(PW, 'another long sentence', {})).toEqual({ ok: false, code: 'STEPUP_REQUIRED' });
    expect(await p.changePassword('not it', 'another long sentence', { stepUpToken: await code('password') })).toEqual({ ok: false, code: 'WRONG_PASSWORD' });
    expect([m.srv.wrongTries, m.srv.sent('POST /api/auth/refresh').length]).toEqual([1, 0]);
    expect(await p.requestEmailChange('not it', 'new@example.com', { stepUpToken: await code('email') })).toEqual({ ok: false, code: 'WRONG_PASSWORD' });
    expect([m.srv.wrongTries, m.srv.sent('POST /api/auth/refresh').length, authSession.hasSession()]).toEqual([2, 0, true]);
  });

  it('a new password renews this phone\'s session: the same sign-in, and its 24 hours do not start again', async () => {
    const { p, code } = await inside();
    const before = [authSession.sessionEpoch(), p.session()!.newPhoneUntil];
    const held = authSession.getAccessToken();
    expect(await p.changePassword(PW, 'another long sentence', { stepUpToken: await code('password') })).toMatchObject({ ok: true, data: { email: MAIL } });
    expect([authSession.sessionEpoch(), p.session()!.newPhoneUntil]).toEqual(before);
    expect(authSession.getAccessToken()).not.toBe(held);
  });

  it('a new address: the code goes to it, and from then on the app says it', async () => {
    const { p, code } = await inside();
    lang = 'en';
    expect(await p.requestEmailChange(PW, 'new@example.com', { stepUpToken: await code('email') })).toEqual({ ok: true, data: {} });
    expect(m.srv.mails[m.srv.mails.length - 1]).toMatchObject({ to: 'new@example.com', lang: 'en' });
    expect(await p.confirmEmailChange('000000')).toEqual({ ok: false, code: 'CODE_WRONG', triesLeft: 4 });
    expect(await p.confirmEmailChange(m.srv.lastCode('new@example.com', 'email_change'))).toMatchObject({ ok: true, data: { email: 'new@example.com', kind: 'email' } });
    expect([p.session()?.email, currentUserStore.getState().user?.email]).toEqual(['new@example.com', 'new@example.com']);
  });

  // SEC-BP-18: the server took Google off with the old address, and the row in "you" reads this.
  it('a new address: Google, which was of the old one, is no longer linked', async () => {
    const { p, code } = await inside();
    m.srv.rows[0].google = true;
    await p.login(MAIL, PW);
    expect([p.session()?.googleLinked, currentUserStore.getState().user?.googleLinked]).toEqual([true, true]);
    await p.requestEmailChange(PW, 'new@example.com', { stepUpToken: await code('email') });
    expect(await p.confirmEmailChange(m.srv.lastCode('new@example.com', 'email_change'))).toMatchObject({ ok: true, data: { kind: 'email', googleLinked: false } });
    expect([p.session()?.googleLinked, currentUserStore.getState().user?.googleLinked]).toEqual([false, false]);
  });
});

// An answer in the old style (`{ error: 'a sentence' }`) is no code: its status speaks.
it.each([
  ['the general limit', 429, { error: 'Too many requests, please try again later.' }, 'RATE_LIMITED'],
  ['a failure of the server', 500, { error: 'Internal server error' }, 'SERVER'],
  ['the flag is off there', 404, { code: 'NOT_FOUND' }, 'NOT_FOUND'],
  ['too many codes', 429, { code: 'SENDS_LIMITED', retryAfterSec: 60 }, 'SENDS_LIMITED'],
] as const)('%s', async (_l, status, body, code) => {
  m.srv.next.set('POST /api/auth/password/reset/request', { status, body });
  expect(await port().resetRequest(MAIL)).toMatchObject({ ok: false, code });
});

it('no connection is NETWORK on every step', async () => {
  m.srv.online = false;
  const p = port();
  const all = [p.signup(MAIL, PW, 'he'), p.verify(MAIL, '1', PW), p.resendCode(MAIL, 'reset'), p.login(MAIL, PW), p.resetRequest(MAIL), p.resetVerify(MAIL, '1'), p.resetConfirm('t', PW)];
  for (const r of await Promise.all(all)) expect(r).toEqual({ ok: false, code: 'NETWORK' });
});
