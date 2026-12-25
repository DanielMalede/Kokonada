// The account calls of track 6 (docs/contracts/http.md H-30…H-48) over the real ApiClient and a real AuthSession.
// The fake fetch is a small route table that records each request; the outbox is a recording fake of the N-02 seam
// (track 5 owns the native module). A Session answer is installed: the v2 record in the keychain and the erase token
// handed to the outbox with its expiry, never kept in JS.

import { ApiClient } from '../../net/apiClient';
import { AuthSession } from '../authSession';
import { createAccountApi } from '../accountApi';

const UID = 'b'.repeat(24);
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/[=]+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const ERASE = `${b64({ alg: 'HS256' })}.${b64({ typ: 'erase', exp: 1_800_000_000 })}.sig`;
const SESSION = { token: 'acc-1', refreshToken: 'krt_1', eraseToken: ERASE, user: { id: UID, displayName: 'A', email: 'a@x.io' } };
const INST = { installationId: 'i-1', model: 'Pixel', nonce: 'n', sig: 's' };

function harness(routes: Record<string, { status: number; body?: unknown }>) {
  const seen: Array<{ method: string; path: string; headers: Record<string, string>; body: any }> = [];
  const fetchImpl = jest.fn(async (url: string, init: any) => {
    const path = url.replace('https://k.test', '');
    seen.push({ method: init.method, path, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const a = routes[`${init.method} ${path}`] ?? { status: 404, body: { code: 'NOT_FOUND' } };
    return { status: a.status, ok: a.status < 300, json: async () => a.body } as any;
  });
  const store: { value: any } = { value: null };
  const session = new AuthSession({
    loadTokens: async () => store.value,
    saveTokens: async (t) => { store.value = t; },
    clearTokens: async () => { store.value = null; },
    refreshEndpoint: async () => ({ kind: 'dead' }),
  });
  const api = new ApiClient({ baseUrl: 'https://k.test', getAccessToken: () => session.getAccessToken(), refresh: () => session.refresh(), session, fetchImpl: fetchImpl as unknown as typeof fetch });
  const erase: Array<[string, string, string]> = [];
  const outbox = { setEraseToken: async (a: string, t: string, e: string) => { erase.push([a, t, e]); } };
  return { account: createAccountApi({ api, session, outbox }), seen, store, session, erase };
}

describe('public calls (no session token)', () => {
  it('signup is public and answers accepted', async () => {
    const h = harness({ 'POST /api/auth/signup': { status: 202, body: {} } });
    expect(await h.account.signup({ email: 'a@x.io', password: 'long enough pw', lang: 'en' })).toEqual({ ok: true, data: {} });
    expect(h.seen[0].headers.Authorization).toBeUndefined();
  });

  it('login installs the session: the v2 record, and the erase token with its expiry in the outbox', async () => {
    const h = harness({ 'POST /api/auth/login': { status: 200, body: SESSION } });
    const r = await h.account.login({ email: 'a@x.io', password: 'pw', installation: INST });
    expect(r).toEqual({ ok: true, data: SESSION.user });
    expect(h.store.value).toEqual({ v: 2, access: 'acc-1', refresh: 'krt_1', uid: UID });
    expect(h.session.getAccessToken()).toBe('acc-1');
    expect(h.erase).toEqual([[UID, ERASE, new Date(1_800_000_000 * 1000).toISOString()]]);
  });

  it('verify installs the session too', async () => {
    const h = harness({ 'POST /api/auth/verify': { status: 200, body: SESSION } });
    expect((await h.account.verify({ email: 'a@x.io', code: '123456', password: 'long enough pw', purpose: 'signup', installation: INST })).ok).toBe(true);
    // SEC-382-2 (H-31 amended): the password travels with the code; the server checks it before verifying.
    expect(h.seen[0].body).toEqual({ email: 'a@x.io', code: '123456', password: 'long enough pw', purpose: 'signup', installation: INST });
    expect(h.session.hasSession()).toBe(true);
  });

  it('a wrong code reaches the caller with its tries left, and nothing is installed', async () => {
    const h = harness({ 'POST /api/auth/verify': { status: 400, body: { code: 'CODE_WRONG', triesLeft: 2 } } });
    const r = await h.account.verify({ email: 'a@x.io', code: '000000', password: 'long enough pw', purpose: 'signup', installation: INST });
    expect(r).toMatchObject({ ok: false, code: 'CODE_WRONG', triesLeft: 2 });
    expect(h.session.hasSession()).toBe(false);
    expect(h.erase).toEqual([]);
  });

  it('a Session answer that is malformed is not installed', async () => {
    const h = harness({ 'POST /api/auth/login': { status: 200, body: { token: 'a', user: { id: UID } } } });
    expect(await h.account.login({ email: 'a@x.io', password: 'pw', installation: INST })).toEqual({ ok: false, malformed: true, error: 'invalid session' });
    expect(h.session.hasSession()).toBe(false);
  });

  // A session asked with no installation (every client until the native installation key exists) carries
  // eraseToken: null: it is still a session, installed; the outbox simply gets nothing.
  it.each([null, undefined])('an erase token of %p still installs the session, and the outbox gets nothing', async (eraseToken) => {
    const h = harness({ 'POST /api/auth/login': { status: 200, body: { ...SESSION, eraseToken } } });
    expect(await h.account.login({ email: 'a@x.io', password: 'pw', installation: INST })).toEqual({ ok: true, data: SESSION.user });
    expect(h.store.value).toEqual({ v: 2, access: 'acc-1', refresh: 'krt_1', uid: UID });
    expect(h.erase).toEqual([]);
  });

  it('an erase token that is not a string is malformed', async () => {
    const h = harness({ 'POST /api/auth/login': { status: 200, body: { ...SESSION, eraseToken: 42 } } });
    expect(await h.account.login({ email: 'a@x.io', password: 'pw', installation: INST })).toEqual({ ok: false, malformed: true, error: 'invalid session' });
    expect(h.session.hasSession()).toBe(false);
  });

  it('an unreadable erase token still installs the session, and the outbox gets nothing', async () => {
    const h = harness({ 'POST /api/auth/login': { status: 200, body: { ...SESSION, eraseToken: 'not-a-jwt' } } });
    expect((await h.account.login({ email: 'a@x.io', password: 'pw', installation: INST })).ok).toBe(true);
    expect(h.session.hasSession()).toBe(true);
    expect(h.erase).toEqual([]);
  });

  // MB-810: the prototype signs every device out, this one too (L499), so the session of the answer is ended and never installed.
  it('reset: request, verify for a reset token, confirm under that token; the session it answers is ended on the server, not installed', async () => {
    const h = harness({
      'POST /api/auth/password/reset/request': { status: 202, body: {} },
      'POST /api/auth/password/reset/verify': { status: 200, body: { resetToken: 'rst' } },
      'POST /api/auth/password/reset/confirm': { status: 200, body: SESSION },
      'POST /api/auth/logout': { status: 200, body: {} },
    });
    await h.account.resetRequest({ email: 'a@x.io' });
    const v = await h.account.resetVerify({ email: 'a@x.io', code: '123456' });
    expect(v).toEqual({ ok: true, data: { resetToken: 'rst' } });
    const c = await h.account.resetConfirm('rst', { newPassword: 'a new long pw', installation: INST });
    expect(c).toEqual({ ok: true, data: {} });
    expect(h.seen.map((s) => s.headers.Authorization)).toEqual([undefined, undefined, 'Bearer rst', 'Bearer acc-1']);
    expect(h.seen[3].body).toEqual({ refreshToken: 'krt_1' });
    expect([h.session.hasSession(), h.store.value, h.erase]).toEqual([false, null, []]);
  });

  it('undo of an email change is public and carries only the undo token', async () => {
    const h = harness({ 'POST /api/auth/email/change/undo': { status: 200, body: { restored: true } } });
    expect(await h.account.undoEmailChange({ undoToken: 'keu_x' })).toEqual({ ok: true, data: { restored: true } });
    expect(h.seen[0].headers.Authorization).toBeUndefined();
  });

  it('deletion status is asked under the receipt alone', async () => {
    const h = harness({ 'GET /api/auth/account/deletion-status': { status: 200, body: { state: 'done' } } });
    expect(await h.account.deletionStatus('kdr_r')).toEqual({ ok: true, data: { state: 'done' } });
    expect(h.seen[0].headers.Authorization).toBe('Bearer kdr_r');
  });
});

describe('signed-in calls', () => {
  async function signedIn(routes: Record<string, { status: number; body?: unknown }>) {
    const h = harness(routes);
    await h.session.setSession({ v: 2, access: 'held', refresh: 'krt_0', uid: UID });
    return h;
  }

  it('change password sends the step-up token and installs the session it answers', async () => {
    const h = await signedIn({ 'POST /api/auth/password/change': { status: 200, body: SESSION } });
    const r = await h.account.changePassword({ currentPassword: 'old', newPassword: 'new long pw' }, 'su-1');
    expect(r.ok).toBe(true);
    expect(h.seen[0].headers).toMatchObject({ Authorization: 'Bearer held', 'X-Step-Up-Token': 'su-1' });
    expect(h.session.getAccessToken()).toBe('acc-1');
  });

  it('with no step-up token no header is sent, and STEP_UP_REQUIRED reaches the caller', async () => {
    const h = await signedIn({ 'POST /api/auth/email/change/request': { status: 403, body: { code: 'STEP_UP_REQUIRED' } } });
    const r = await h.account.requestEmailChange({ currentPassword: 'pw', newEmail: 'b@x.io' });
    expect(r).toMatchObject({ ok: false, status: 403, code: 'STEP_UP_REQUIRED' });
    expect(h.seen[0].headers['X-Step-Up-Token']).toBeUndefined();
  });

  it('step-up: a code is sent for an action, verify answers the token', async () => {
    const h = await signedIn({
      'POST /api/auth/step-up/code': { status: 202, body: {} },
      'POST /api/auth/step-up/verify': { status: 200, body: { stepUpToken: 'su' } },
    });
    await h.account.stepUpCode({ action: 'delete' });
    expect(await h.account.stepUpVerify({ action: 'delete', code: '123456' })).toEqual({ ok: true, data: { stepUpToken: 'su' } });
    expect(h.seen.map((s) => s.body)).toEqual([{ action: 'delete' }, { action: 'delete', code: '123456' }]);
  });

  it('sign out every other phone installs the fresh session (this phone stays signed in)', async () => {
    const h = await signedIn({ 'POST /api/auth/sessions/revoke-others': { status: 200, body: SESSION } });
    expect((await h.account.revokeOthers({ reason: 'user', installation: INST })).ok).toBe(true);
    expect(h.session.getAccessToken()).toBe('acc-1');
  });

  it('confirm email change installs the session', async () => {
    const h = await signedIn({ 'POST /api/auth/email/change/confirm': { status: 200, body: SESSION } });
    expect((await h.account.confirmEmailChange({ code: '123456' })).ok).toBe(true);
    expect(h.store.value.access).toBe('acc-1');
  });

  it('the erase token of a sign-in goes to the outbox with its expiry; one that cannot be read does not', async () => {
    const h = harness({});
    await h.account.holdEraseToken(UID, ERASE);
    await h.account.holdEraseToken(UID, 'not-a-jwt');
    expect(h.erase).toEqual([[UID, ERASE, new Date(1_800_000_000 * 1000).toISOString()]]);
    expect(h.seen).toEqual([]);
  });

  it('an erase token that arrives after another account signed in stays with the account that asked', async () => {
    const h = await signedIn({ 'POST /api/auth/erase-token': { status: 200, body: { eraseToken: 'e2', expiresAt: '2027-01-01T00:00:00.000Z' } } });
    h.erase.length = 0;
    const asked = h.account.refreshEraseToken({ installation: INST });
    await h.session.setSession({ v: 2, access: 'x', refresh: 'y', uid: 'c'.repeat(24) });
    await asked;
    expect(h.erase).toEqual([[UID, 'e2', '2027-01-01T00:00:00.000Z']]);
  });

  it('a fresh erase token is handed to the outbox under the held account', async () => {
    const h = await signedIn({ 'POST /api/auth/erase-token': { status: 200, body: { eraseToken: 'e2', expiresAt: '2027-01-01T00:00:00.000Z' } } });
    expect(await h.account.refreshEraseToken({ installation: INST })).toEqual({ ok: true, data: { eraseToken: 'e2', expiresAt: '2027-01-01T00:00:00.000Z' } });
    expect(h.erase).toEqual([[UID, 'e2', '2027-01-01T00:00:00.000Z']]);
    expect(h.seen[h.seen.length - 1].body).toEqual({ installation: INST }); // SEC-BP-4: the phone's signature goes with it
  });

  it('delete sends clientAt, the Idempotency-Key and the step-up token, and answers the receipt', async () => {
    const h = await signedIn({ 'DELETE /api/auth/account': { status: 202, body: { receipt: 'kdr_r' } } });
    const r = await h.account.deleteAccount({ clientAt: '2026-12-17T10:00:00.000Z' }, { idempotencyKey: 'k-1', stepUpToken: 'su' });
    expect(r).toEqual({ ok: true, data: { receipt: 'kdr_r' } });
    expect(h.seen[0].headers).toMatchObject({ 'Idempotency-Key': 'k-1', 'X-Step-Up-Token': 'su' });
    expect(h.seen[0].body).toEqual({ clientAt: '2026-12-17T10:00:00.000Z' });
  });
});
