// MB-788: the calls of linking and unlinking Google (http.md H-69, H-70) over the real accountApi, ApiClient and AuthSession, against a
// small server that keeps the route's rules: the id token and this phone's signature for that Google account, a nonce used once.
import { ApiClient } from '../../net/apiClient';
import { AuthSession } from '../../auth/authSession';
import { createAccountApi } from '../../auth/accountApi';
import { createAccountCalls } from '../accountCalls';
import type { GoogleStepOutcome } from '../../auth/auth';
import type { AccountSession } from '../../state/v3/accountPort';

const UID = 'a'.repeat(24);
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (sub: string) => `${b64({ alg: 'RS256' })}.${b64({ sub })}.sig`;
const picked = (sub: string): GoogleStepOutcome => ({ type: 'idToken', stage: 'google', idToken: token(sub) });

async function setup() {
  const srv = { online: true, nonces: 0, open: new Set<string>(), linked: null as string | null, taken: new Set(['g-taken']), seen: [] as string[], stepUp: [] as unknown[], access: 'acc-0', unlinks: 0 };
  const answer = (route: string, h: Record<string, string>, b: any): { status: number; body: unknown } => {
    srv.seen.push(route);
    if (route === 'POST /api/auth/nonce') { const nonce = `n-${srv.nonces += 1}`; srv.open.add(nonce); return { status: 200, body: { nonce, expiresAt: 'x' } }; }
    if (h.Authorization !== `Bearer ${srv.access}`) return { status: 401, body: {} };
    srv.stepUp.push(h['X-Step-Up-Token']);
    if (route === 'POST /api/auth/google/unlink') {
      const i = b.installation;
      if (!i || !srv.open.delete(i.nonce) || i.sig !== `sign_out_others user:${UID} ${i.nonce}`) return { status: 400, body: { code: 'BAD_REQUEST' } };
      srv.linked = null;
      srv.access = `acc-${srv.unlinks += 1}`; // every session from before it is over
      return { status: 200, body: { token: srv.access, refreshToken: `ref-${srv.unlinks}`, eraseToken: null, user: { id: UID, displayName: '', email: 'd@example.com', googleLinked: false } } };
    }
    if (route !== 'POST /api/auth/google/link') return { status: 404, body: { code: 'NOT_FOUND' } };
    const sub = JSON.parse(Buffer.from(b.idToken.split('.')[1], 'base64url').toString()).sub;
    const i = b.installation;
    if (!i || !srv.open.delete(i.nonce) || i.sig !== `google_link google:${sub} ${i.nonce}`) return { status: 400, body: { code: 'BAD_REQUEST' } };
    if (srv.taken.has(sub)) return { status: 409, body: { code: 'GOOGLE_TAKEN' } };
    srv.linked = sub;
    return { status: 200, body: { googleLinked: true } };
  };
  const fetchImpl = async (url: string, init: any) => {
    if (!srv.online) throw new Error('offline');
    const { status, body } = answer(`${init.method} ${url.replace('https://k.test', '')}`, init.headers, init.body ? JSON.parse(init.body) : {});
    return { status, ok: status < 300, headers: { get: () => null }, json: async () => body } as any;
  };
  const session = new AuthSession({
    loadTokens: async () => null, saveTokens: async () => undefined, clearTokens: async () => undefined, refreshEndpoint: async () => ({ kind: 'dead' }),
  });
  await session.setSession({ v: 2, access: 'acc-0', refresh: 'ref-0', uid: UID, signedInAt: 1000 });
  const api = new ApiClient({ baseUrl: 'https://k.test', getAccessToken: () => session.getAccessToken(), refresh: () => session.refresh(), session, fetchImpl: fetchImpl as unknown as typeof fetch });
  const accountApi = createAccountApi({ api, session, outbox: { setEraseToken: async () => undefined } });
  const held = { session: { id: UID, kind: 'email', email: 'd@example.com', newPhoneUntil: null, googleLinked: false } as AccountSession | null };
  const google = { next: picked('g-1') as GoogleStepOutcome, during: () => undefined as void };
  const key = { signs: true };
  const told: Array<[string, boolean]> = [];
  const calls = createAccountCalls({
    api: accountApi,
    phone: { supported: () => true, nonce: accountApi.nonce, sign: async (purpose, account, nonce) => (key.signs ? { installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', nonce, sig: `${purpose} ${account} ${nonce}` } : null) },
    confirmGoogle: async () => ({ type: 'cancelled' }), pickGoogle: async () => { google.during(); return google.next; }, googleLinked: (id, on) => { told.push([id, on]); },
    email: async () => 'd@example.com', session: () => held.session, newId: () => 'k', now: () => new Date(0),
  });
  return { srv, held, google, key, told, calls, session };
}

it('the picked account goes up with this phone\'s signature for it; the answer is told to whoever holds the session', async () => {
  const h = await setup();
  expect(await h.calls.linkGoogle!({ stepUpToken: 'su-1' })).toEqual({ ok: true, data: { googleLinked: true } });
  expect([h.srv.linked, h.srv.stepUp, h.told]).toEqual(['g-1', ['su-1'], [[UID, true]]]);
  expect(await h.calls.unlinkGoogle!({ stepUpToken: 'su-2' })).toEqual({ ok: true, data: { googleLinked: false } });
  expect([h.srv.linked, h.srv.stepUp, h.told]).toEqual([null, ['su-1', 'su-2'], [[UID, true], [UID, false]]]);
});

// SEC-BP-18: the server ends every session of the account; this phone goes on with the one the answer holds.
it('after an unlink this phone is still signed in, on the session of the answer', async () => {
  const h = await setup();
  await h.calls.linkGoogle!({});
  const epoch = h.session.sessionEpoch();
  expect((await h.calls.unlinkGoogle!({})).ok).toBe(true);
  expect([h.session.getAccessToken(), h.session.getRefreshToken(), h.session.sessionEpoch()]).toEqual(['acc-1', 'ref-1', epoch]);
  expect((await h.calls.linkGoogle!({})).ok).toBe(true); // the next call is let in
});

it('a phone that cannot sign unlinks nothing and keeps its session', async () => {
  const h = await setup();
  await h.calls.linkGoogle!({});
  h.key.signs = false;
  expect(await h.calls.unlinkGoogle!({})).toEqual({ ok: false, code: 'CANNOT_SIGN' });
  expect([h.srv.linked, h.session.getAccessToken(), h.told]).toEqual(['g-1', 'acc-0', [[UID, true]]]);
});

it('a refusal keeps the server\'s code, and nobody is told of a link', async () => {
  const h = await setup();
  h.google.next = picked('g-taken');
  expect(await h.calls.linkGoogle!({})).toEqual({ ok: false, code: 'GOOGLE_TAKEN' });
  expect(h.told).toEqual([]);
});

it.each<[string, GoogleStepOutcome, string]>([
  ['closed', { type: 'cancelled', stage: 'google' }, 'CANCELLED'],
  ['already open', { type: 'inProgress' }, 'CANCELLED'],
  ['with no network', { type: 'failed', stage: 'google', kind: 'network' }, 'GOOGLE_OFFLINE'],
  ['that failed', { type: 'failed', stage: 'google', kind: 'unknown' }, 'GOOGLE_FAILED'],
  ['with a token that names nobody', { type: 'idToken', stage: 'google', idToken: 'nonsense' }, 'GOOGLE_FAILED'],
])('a Google window %s: nothing is sent', async (_n, next, code) => {
  const h = await setup();
  h.google.next = next;
  expect(await h.calls.linkGoogle!({})).toEqual({ ok: false, code });
  expect(h.srv.seen).toEqual([]);
});

it('a phone that cannot sign, a line that is down, and another person signed in meanwhile link nothing', async () => {
  const h = await setup();
  h.key.signs = false;
  expect(await h.calls.linkGoogle!({})).toEqual({ ok: false, code: 'CANNOT_SIGN' });
  h.key.signs = true;
  h.srv.online = false;
  expect(await h.calls.linkGoogle!({})).toEqual({ ok: false, code: 'NETWORK' });
  h.srv.online = true;
  h.google.during = () => { h.held.session = null; };
  expect(await h.calls.linkGoogle!({})).toEqual({ ok: false, code: 'UNAUTHENTICATED' });
  expect([h.srv.linked, h.told]).toEqual([null, []]);
});
