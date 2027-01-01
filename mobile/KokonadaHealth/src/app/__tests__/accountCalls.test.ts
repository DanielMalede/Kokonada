// The account port's server calls over the real accountApi, ApiClient and AuthSession, against a small server that keeps
// the contract's rules (http.md H-42 to H-49): a step-up is asked for only when a mail can be sent and the phone is new to
// it, a code opens one action once, a deletion answers a receipt whose state turns done, "sign out the others" moves the
// tokens of this phone.
import { ApiClient } from '../../net/apiClient';
import { AuthSession } from '../../auth/authSession';
import { createAccountApi } from '../../auth/accountApi';
import { createAccountCalls, type GoogleConfirm } from '../accountCalls';
import type { AccountSession } from '../../state/v3/accountPort';

const UID = 'a'.repeat(24);

class Server {
  online = true;
  wantsCode = false;
  finishes = true;
  access = 'acc-0'; refresh = 'ref-0';
  code: { action: string; code: string; tries: number; lang?: string } | null = null;
  stepUp: { action: string; token: string } | null = null;
  gone = false;
  keys: string[] = [];
  exports = 0;
  /** The answer of the next action is lost on the way back (the nonce it is signed with is not one). */
  loseAnswer = false;
  revoked: string[] = [];
  signed: unknown[] = [];
  /** BE-856: what the phone does when its socket is closed; the server closes it and refuses the old pair before H-42's answer is read. */
  socketClosed: (() => Promise<unknown>) | null = null;

  fetch = async (url: string, init: any) => {
    if (!this.online) throw new Error('offline');
    const { status, body } = this.answer(`${init.method} ${url.replace('https://k.test', '')}`, init.headers, init.body ? JSON.parse(init.body) : {});
    if (url.endsWith('/sessions/revoke-others') && status === 200) await this.socketClosed?.();
    if (this.loseAnswer && !url.endsWith('/auth/nonce')) { this.loseAnswer = false; throw new Error('reset'); }
    return { status, ok: status < 300, headers: { get: () => null }, json: async () => body } as any;
  };

  private answer(route: string, h: Record<string, string>, b: any): { status: number; body: unknown } {
    if (route === 'GET /api/auth/account/deletion-status') return h.Authorization === 'Bearer kdr_1' ? { status: 200, body: { state: this.finishes ? 'done' : 'pending' } } : { status: 404, body: { code: 'NOT_FOUND' } };
    if (route === 'POST /api/auth/nonce') return { status: 200, body: { nonce: 'n-1', expiresAt: 'x' } };
    if (h.Authorization !== `Bearer ${this.access}` || this.gone) return { status: 401, body: { error: 'x' } };
    const gate = (action: string) => {
      if (!this.wantsCode) return null;
      if (this.stepUp?.action !== action || h['X-Step-Up-Token'] !== this.stepUp.token) return { status: 403, body: { code: 'STEP_UP_REQUIRED' } };
      this.stepUp = null;
      return null;
    };
    switch (route) {
      case 'POST /api/auth/step-up/code': this.code = { action: b.action, code: '135790', tries: 0, lang: b.lang }; return { status: 202, body: {} };
      case 'POST /api/auth/step-up/verify':
        if (!this.code || this.code.action !== b.action) return { status: 400, body: { code: 'CODE_STALE' } };
        if (b.code !== this.code.code) { this.code.tries += 1; return { status: 400, body: { code: 'CODE_WRONG', triesLeft: 5 - this.code.tries } }; }
        this.stepUp = { action: b.action, token: 'su-1' };
        return { status: 200, body: { stepUpToken: 'su-1' } };
      case 'DELETE /api/auth/account': { const stop = gate('delete'); if (stop) return stop; this.keys.push(h['Idempotency-Key']); if (!this.loseAnswer) this.gone = true; return { status: 202, body: { receipt: 'kdr_1' } }; }
      case 'GET /api/auth/account/export': { const stop = gate('export'); if (stop) return stop; this.exports += 1; return { status: 200, body: { user: { id: UID } } }; }
      case 'POST /api/auth/sessions/revoke-others':
        if (b.installation?.sig !== `sign_out_others user:${UID} n-1`) return { status: 400, body: { code: 'BAD_REQUEST' } };
        this.signed.push(b.installation); this.revoked.push(b.reason); this.access = 'acc-1'; this.refresh = 'ref-1';
        return { status: 200, body: { token: 'acc-1', refreshToken: 'ref-1', eraseToken: null, user: { id: UID, displayName: 'Dana', email: 'd@example.com' } } };
      default: return { status: 404, body: { code: 'NOT_FOUND' } };
    }
  }
}

async function setup(more: { files?: boolean } = {}) {
  const srv = new Server();
  const disk: { value: any } = { value: null };
  const session = new AuthSession({
    loadTokens: async () => disk.value, saveTokens: async (t) => { disk.value = t; }, clearTokens: async () => { disk.value = null; },
    refreshEndpoint: async (r) => (r === srv.refresh && !srv.gone ? { kind: 'ok', tokens: { access: srv.access, refresh: srv.refresh } } : { kind: 'dead' }),
  });
  await session.setSession({ v: 2, access: 'acc-0', refresh: 'ref-0', uid: UID, signedInAt: 1000 });
  const api = new ApiClient({ baseUrl: 'https://k.test', getAccessToken: () => session.getAccessToken(), refresh: () => session.refresh(), session, fetchImpl: srv.fetch as unknown as typeof fetch });
  srv.socketClosed = () => session.refresh();
  const google = { next: { type: 'ok', email: 'D@example.com' } as GoogleConfirm, shown: 0 };
  const held = { email: 'd@example.com' as string | null, session: { id: UID, kind: 'google', email: 'd@example.com', newPhoneUntil: null, name: 'Dana' } as AccountSession | null };
  let n = 0;
  const accountApi = createAccountApi({ api, session, outbox: { setEraseToken: async () => undefined } });
  const key = { signs: true };
  const phone = {
    supported: () => true, nonce: accountApi.nonce,
    sign: async (purpose: string, account: string, nonce: string) => (key.signs ? { installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', nonce, sig: `${purpose} ${account} ${nonce}` } : null),
  };
  const calls = createAccountCalls({
    api: accountApi, phone,
    confirmGoogle: async () => { google.shown += 1; return google.next; },
    email: async () => held.email, session: () => held.session, newId: () => `key-${n += 1}`, now: () => new Date(0),
    ...(more.files ? { keepExport: async () => ({ handle: 'f1', sizeLabel: '1 KB' }) } : {}),
  });
  return { srv, session, disk, google, held, key, calls };
}

it('a deletion hands back the receipt and nothing else; its state is the server\'s own', async () => {
  const h = await setup();
  h.srv.finishes = false;
  expect(await h.calls.deleteAccount({})).toEqual({ ok: true, data: { receipt: 'kdr_1' } });
  expect(await h.calls.deletionStatus('kdr_1')).toEqual({ ok: true, data: { state: 'pending' } });
  h.srv.finishes = true;
  expect(await h.calls.deletionStatus('kdr_1')).toEqual({ ok: true, data: { state: 'done' } });
  expect(await h.calls.deletionStatus('kdr_2')).toEqual({ ok: false, code: 'NOT_FOUND' });
});

it('a server that wants a code says so; the code opens the one action it was sent for, once', async () => {
  const h = await setup({ files: true });
  h.srv.wantsCode = true;
  expect(await h.calls.deleteAccount({})).toEqual({ ok: false, code: 'STEPUP_REQUIRED' });
  expect(h.srv.gone).toBe(false);
  expect(await h.calls.stepUpCode('export', 'en')).toEqual({ ok: true, data: {} });
  expect(h.srv.code).toMatchObject({ action: 'export', lang: 'en' });
  expect(await h.calls.stepUpVerify('export', '000000')).toEqual({ ok: false, code: 'CODE_WRONG', triesLeft: 4 });
  expect(await h.calls.stepUpVerify('export', '135790')).toEqual({ ok: true, data: { stepUpToken: 'su-1' } });
  expect(await h.calls.deleteAccount({ stepUpToken: 'su-1' })).toEqual({ ok: false, code: 'STEPUP_REQUIRED' });
  expect(await h.calls.exportData({ stepUpToken: 'su-1' })).toEqual({ ok: true, data: { handle: 'f1', sizeLabel: '1 KB' } });
  expect(await h.calls.exportData({ stepUpToken: 'su-1' })).toEqual({ ok: false, code: 'STEPUP_REQUIRED' });
});

it('Google\'s window must bring back this account: another one, a cancel or an unknown address deletes nothing', async () => {
  const h = await setup();
  h.google.next = { type: 'ok', email: 'other@example.com' };
  expect(await h.calls.deleteAccount({ google: true })).toEqual({ ok: false, code: 'WRONG_ACCOUNT' });
  h.google.next = { type: 'cancelled' };
  expect(await h.calls.deleteAccount({ google: true })).toEqual({ ok: false, code: 'CANCELLED' });
  h.google.next = { type: 'ok', email: null };
  expect(await h.calls.deleteAccount({ google: true })).toEqual({ ok: false, code: 'WRONG_ACCOUNT' });
  h.held.email = null;
  expect(await h.calls.deleteAccount({ google: true })).toEqual({ ok: false, code: 'NETWORK' });
  expect([h.google.shown, h.srv.gone, h.srv.keys]).toEqual([3, false, []]);
  h.held.email = 'd@example.com';
  h.google.next = { type: 'ok', email: 'D@example.com' };
  expect(await h.calls.deleteAccount({ google: true })).toMatchObject({ ok: true });
});

it('an answer lost on the way is a failure, and the retry is the same deletion', async () => {
  const h = await setup();
  h.srv.loseAnswer = true;
  expect(await h.calls.deleteAccount({})).toEqual({ ok: false, code: 'NETWORK' });
  expect(await h.calls.deleteAccount({})).toMatchObject({ ok: true });
  expect(h.srv.keys).toEqual(['key-1', 'key-1']);
});

it('signing out the others keeps this phone in: the new pair is kept with its account and sign-in time, and nothing restarts', async () => {
  const h = await setup();
  const epoch = h.session.sessionEpoch();
  const events: unknown[] = [];
  h.session.subscribe((e) => events.push(e));
  expect(await h.calls.revokeOthers('not_me')).toMatchObject({ ok: true, data: { id: UID, name: 'Dana' } });
  expect(h.srv.revoked).toEqual(['not_me']);
  expect([h.session.sessionEpoch(), h.session.getAccessToken(), h.session.getSignedInAt()]).toEqual([epoch, 'acc-1', 1000]);
  expect(h.disk.value).toEqual({ v: 2, access: 'acc-1', refresh: 'ref-1', uid: UID, signedInAt: 1000 });
  expect(events).toEqual([]);
});

it.each([
  ['the answer never came back', (h: Awaited<ReturnType<typeof setup>>) => { h.srv.loseAnswer = true; }, 'NETWORK'],
])('BE-856: %s: the refusal the socket met counts then, and the session ends once', async (_l, spoil, code) => {
  const h = await setup();
  const events: unknown[] = [];
  h.session.subscribe((e) => events.push(e));
  spoil(h);
  expect(await h.calls.revokeOthers('user')).toEqual({ ok: false, code });
  expect([h.session.hasSession(), events.length]).toEqual([false, 1]);
});

it('BE-792: signing out the others is signed by this phone for its account; a phone that cannot sign, or with nobody signed in, asks for nothing', async () => {
  const h = await setup();
  h.key.signs = false;
  expect(await h.calls.revokeOthers('user')).toEqual({ ok: false, code: 'CANNOT_SIGN' });
  h.key.signs = true;
  const mine = h.held.session;
  h.held.session = null;
  expect(await h.calls.revokeOthers('user')).toEqual({ ok: false, code: 'UNAUTHENTICATED' });
  expect([h.srv.revoked, h.session.getAccessToken()]).toEqual([[], 'acc-0']);
  h.held.session = mine;
  expect(await h.calls.revokeOthers('user')).toMatchObject({ ok: true });
  expect(h.srv.signed).toEqual([{ installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', nonce: 'n-1', sig: `sign_out_others user:${UID} n-1` }]);
});

it('SP-10: confirming who it is asks Google\'s window for this account and the server for nothing; an empty proof confirms nothing', async () => {
  const h = await setup({ files: true });
  h.google.next = { type: 'ok', email: 'other@example.com' };
  expect(await h.calls.confirmIdentity!({ google: true })).toEqual({ ok: false, code: 'WRONG_ACCOUNT' });
  h.google.next = { type: 'cancelled' };
  expect(await h.calls.confirmIdentity!({ google: true })).toEqual({ ok: false, code: 'CANCELLED' });
  h.google.next = { type: 'ok', email: h.held.email };
  expect(await h.calls.confirmIdentity!({ google: true })).toEqual({ ok: true, data: {} });
  expect(await h.calls.confirmIdentity!({ password: 'x' })).toEqual({ ok: false, code: 'NOT_BUILT' });
  expect(await h.calls.confirmIdentity!({})).toEqual({ ok: false, code: 'NOT_BUILT' });
  expect([h.google.shown, h.srv.exports]).toEqual([3, 0]);
});

it('while the phone cannot keep a file, the export asks the server for nothing', async () => {
  const h = await setup();
  expect(await h.calls.exportData({})).toEqual({ ok: false, code: 'NOT_BUILT' });
  expect(h.srv.exports).toBe(0);
});

it('offline each call says it did not reach the server', async () => {
  const h = await setup();
  h.srv.online = false;
  expect(await h.calls.deleteAccount({})).toEqual({ ok: false, code: 'NETWORK' });
  expect(await h.calls.deletionStatus('kdr_1')).toEqual({ ok: false, code: 'NETWORK' });
  expect(await h.calls.revokeOthers('user')).toEqual({ ok: false, code: 'NETWORK' });
});
