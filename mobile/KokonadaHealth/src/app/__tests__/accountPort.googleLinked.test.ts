// MB-788: which kind of account is signed in comes from the server (`googleLinked` is on an email account only, http.md H-31, H-69), so a
// Google sign-in into an email account it was linked to is that email account here too.
import { googleAccountPort, kindOf } from '../accountPort';
import { currentUserStore } from '../../auth/currentUser';
import { signedInOf } from '../sessionWatch';

const UID = 'c'.repeat(24);
const mockUser = { value: {} as Record<string, unknown> };
jest.mock('../../auth/auth', () => ({
  googleStep: async () => ({ type: 'idToken', stage: 'google', idToken: 't' }),
  exchangeGoogle: async () => ({ type: 'exchanged', stage: 'exchange', record: { v: 2, access: 'a', refresh: 'r', uid: 'c'.repeat(24) }, user: mockUser.value }),
  signOut: async () => undefined, googleConfirm: async () => ({ type: 'cancelled' }), googlePick: async () => ({ type: 'cancelled', stage: 'google' }),
}));
jest.mock('../../auth/session', () => ({ authSession: { setSession: async () => undefined, sessionEpoch: () => 0, getSessionUid: () => 'c'.repeat(24), getRefreshToken: () => null, clear: async () => undefined, renewSession: async () => true, whileRenewing: (run: () => unknown) => run() } }));
jest.mock('../thisPhone', () => ({ thisPhone: {
  supported: () => true, nonce: async () => ({ ok: true, data: { nonce: 'n-1' } }),
  sign: async (_p: string, _a: string, nonce: string) => ({ installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', nonce, sig: 's' }),
} }));
jest.mock('../../net/apiClient', () => ({ apiClient: { send: async (_m: string, path: string) => (path.endsWith('/unlink') ? { ok: true, data: { token: 'a2', refreshToken: 'r2', eraseToken: null, user: { id: 'c'.repeat(24), displayName: '', email: 'd@example.com', googleLinked: false } } } : { ok: false, status: 404 }) } }));
const plane = { hasSession: () => true, getSessionUid: () => UID, sessionEpoch: () => 0, subscribe: () => () => undefined };

afterEach(() => currentUserStore.getState().clear());

it('the server\'s word decides the kind', () => {
  expect([kindOf(undefined), kindOf(null), kindOf(true), kindOf(false)]).toEqual([
    { kind: 'google' }, { kind: 'google' }, { kind: 'email', googleLinked: true }, { kind: 'email', googleLinked: false },
  ]);
});

it('Google opens the email account it was linked to; unlinked, the session and the identity both say so', async () => {
  mockUser.value = { id: UID, displayName: '', email: 'd@example.com', googleLinked: true };
  const p = googleAccountPort();
  await p.signInGoogle('he');
  expect(p.session()).toMatchObject({ id: UID, kind: 'email', googleLinked: true });
  expect(signedInOf(plane, currentUserStore)).toMatchObject({ accountId: UID, googleLinked: true });
  expect(await p.unlinkGoogle!({})).toEqual({ ok: true, data: { googleLinked: false } });
  expect(p.session()).toMatchObject({ kind: 'email', googleLinked: false });
  expect(signedInOf(plane, currentUserStore)).toMatchObject({ googleLinked: false });
});

it('a Google account carries no such word', async () => {
  mockUser.value = { id: UID, displayName: 'D', email: 'd@example.com' };
  const p = googleAccountPort();
  await p.signInGoogle('he');
  expect(p.session()?.kind).toBe('google');
  expect(signedInOf(plane, currentUserStore)).not.toHaveProperty('googleLinked');
});
