// The production account port: Google only. Google's mockStep and the mockExchange are the auth module's; here they are
// replaced by an in-memory stand-in with the same outcomes, to prove the port's own translation and that every
// email route is refused as not built (never silently "ok").
import { googleAccountPort, newPhoneUntilOf } from '../accountPort';
import { currentUserStore } from '../../auth/currentUser';

const mockInstalled: unknown[] = [];
let mockStep: unknown = { type: 'idToken', stage: 'google', idToken: 'tok' };
let mockExchange: unknown = {
  type: 'exchanged', stage: 'mockExchange', record: { v: 2, access: 'a', refresh: 'r', uid: 'u'.repeat(24) },
  user: { id: 'u'.repeat(24), displayName: 'D', email: 'd@example.com' },
};
let mockSignedOut = 0;

jest.mock('../../auth/auth', () => ({
  googleStep: async () => mockStep,
  exchangeGoogle: async () => mockExchange,
  signOut: async () => { mockSignedOut += 1; },
  googleConfirm: async () => ({ type: 'cancelled' }),
}));
// The token plane as AuthSession keeps it: the epoch moves with a session installed or ended; the keychain can refuse a save.
const mockPlane = { epoch: 0, refresh: null as string | null, saveFails: false };
const mockPosts: Array<{ path: string; body: unknown; held: string | null }> = [];
jest.mock('../../auth/session', () => ({ authSession: {
  setSession: async (r: { refresh: string }) => { mockPlane.epoch += 1; mockPlane.refresh = r.refresh; if (mockPlane.saveFails) throw new Error('keychain'); mockInstalled.push(r); },
  sessionEpoch: () => mockPlane.epoch,
  getRefreshToken: () => mockPlane.refresh,
  clear: async (o: { onlyIfEpoch?: number } = {}) => { if (o.onlyIfEpoch !== undefined && o.onlyIfEpoch !== mockPlane.epoch) return; mockPlane.epoch += 1; mockPlane.refresh = null; },
} }));
jest.mock('../../net/apiClient', () => ({ apiClient: { post: async (path: string, body: unknown) => { mockPosts.push({ path, body, held: mockPlane.refresh }); return { ok: true, data: {} }; } } }));

describe('googleAccountPort', () => {
  beforeEach(() => {
    mockInstalled.length = 0; mockSignedOut = 0; mockPosts.length = 0; mockPlane.refresh = null; mockPlane.saveFails = false;
    jest.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    mockStep = { type: 'idToken', stage: 'google', idToken: 'tok' };
  });

  it('a successful sign-in installs the session pair and holds the account', async () => {
    const p = googleAccountPort();
    const r = await p.signInGoogle('he');
    expect(r).toEqual({ type: 'signedIn', session: { id: 'u'.repeat(24), kind: 'google', email: 'd@example.com', newPhoneUntil: newPhoneUntilOf(1_800_000_000_000), name: 'D' } });
    // MB-442: the sign-in time is kept with the session record; the 24 h window (spec r12) runs from it.
    expect(mockInstalled).toEqual([expect.objectContaining({ v: 2, signedInAt: 1_800_000_000_000 })]);
    expect(Date.parse(newPhoneUntilOf(1_800_000_000_000)!) - 1_800_000_000_000).toBe(24 * 3_600_000);
    expect(newPhoneUntilOf(null)).toBeNull();
    expect(p.session()?.email).toBe('d@example.com');
  });

  it('a v3 sign-in also puts the identity where the app reads it (the mount and the v2 flow route from it)', async () => {
    currentUserStore.getState().clear();
    await googleAccountPort().signInGoogle('he');
    expect(currentUserStore.getState().user?.id).toBe('u'.repeat(24));
    currentUserStore.getState().clear();
  });

  it('a session the app already holds (signed in before this store) is the port\'s session until it signs in itself', async () => {
    const held = { id: 'h'.repeat(24), kind: 'google' as const, email: 'h@example.com', newPhoneUntil: null };
    let known: typeof held | null = held;
    const p = googleAccountPort(() => known);
    expect(p.session()).toEqual(held);
    known = null;
    expect(p.session()).toBeNull();
    await p.signInGoogle('he');
    expect(p.session()?.email).toBe('d@example.com');
    await p.signOut();
    known = held;
    expect(p.session()).toEqual(held);
    currentUserStore.getState().clear();
  });

  it('a session the keychain did not take is a failed sign-in, not a session that is gone at the next start', async () => {
    currentUserStore.getState().clear();
    mockPlane.saveFails = true;
    const p = googleAccountPort();
    expect(await p.signInGoogle('he')).toEqual({ type: 'failed', kind: 'unknown' });
    expect([p.session(), mockPlane.refresh, currentUserStore.getState().user]).toEqual([null, null, null]);
  });

  it('the mount looks ahead after the session is in and before the app hears who it is; its failure does not fail the sign-in', async () => {
    currentUserStore.getState().clear();
    const seen: unknown[] = [];
    const p = googleAccountPort(undefined, async (id) => { seen.push(id, mockPlane.refresh, currentUserStore.getState().user); throw new Error('x'); });
    expect((await p.signInGoogle('he')).type).toBe('signedIn');
    expect(seen).toEqual(['u'.repeat(24), 'r', null]);
    currentUserStore.getState().clear();
  });

  it('a sign-in whose session ended while it looked ahead is not a sign-in', async () => {
    currentUserStore.getState().clear();
    const p = googleAccountPort(undefined, async () => { mockPlane.epoch += 1; });
    expect((await p.signInGoogle('he')).type).toBe('failed');
    expect([p.session(), currentUserStore.getState().user]).toEqual([null, null]);
  });

  it('sign-out hands the server the held refresh token before the phone forgets it', async () => {
    const p = googleAccountPort();
    await p.signInGoogle('he');
    await p.signOut();
    expect(mockPosts).toEqual([{ path: '/api/auth/logout', body: { refreshToken: 'r' }, held: 'r' }]);
    currentUserStore.getState().clear();
  });

  it('a cancelled picker is an outcome, and installs nothing', async () => {
    mockStep = { type: 'cancelled', stage: 'google' };
    const p = googleAccountPort();
    expect(await p.signInGoogle('he')).toEqual({ type: 'cancelled' });
    expect(mockInstalled).toHaveLength(0);
    expect(p.session()).toBeNull();
  });

  it('a Google or mockExchange failure keeps its kind; an unknown kind reads as unknown', async () => {
    const p = googleAccountPort();
    mockStep = { type: 'failed', stage: 'google', kind: 'playServices' };
    expect(await p.signInGoogle('he')).toEqual({ type: 'failed', kind: 'playServices' });
    mockStep = { type: 'idToken', stage: 'google', idToken: 'tok' };
    mockExchange = { type: 'failed', stage: 'mockExchange', kind: 'termsOutdated' };
    expect(await p.signInGoogle('he')).toEqual({ type: 'failed', kind: 'termsOutdated' });
    mockExchange = { type: 'failed', stage: 'mockExchange', kind: 'something-new' };
    expect(await p.signInGoogle('he')).toEqual({ type: 'failed', kind: 'unknown' });
    expect(mockInstalled).toHaveLength(0);
  });

  it('sign-out forgets the account and signs Google out', async () => {
    const p = googleAccountPort();
    mockExchange = { type: 'exchanged', stage: 'mockExchange', record: { v: 2, access: 'a', refresh: 'r', uid: 'u'.repeat(24) }, user: { id: 'u'.repeat(24), displayName: 'D', email: 'd@example.com' } };
    await p.signInGoogle('he');
    await p.signOut();
    expect(p.session()).toBeNull();
    expect(mockSignedOut).toBe(1);
  });

  it('every email-account route answers NOT_BUILT, so nothing pretends to work', async () => {
    const p = googleAccountPort();
    const calls = [
      p.signup('a@b.co', 'x', 'he'), p.verify('a@b.co', '123456', 'x'), p.resendCode('a@b.co', 'signup'), p.login('a@b.co', 'x'),
      p.resetRequest('a@b.co'), p.resetVerify('a@b.co', '1'), p.resetConfirm('t', 'x'), p.changePassword('a', 'b', {}),
      p.requestEmailChange('a', 'b', {}), p.confirmEmailChange('1'),
      p.exportData({}), // while the phone cannot keep a file (the server's routes: accountCalls.test.ts)
    ];
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, code: 'NOT_BUILT' });
    expect(p.deleteHeldHealthData).toBeUndefined();
    expect('reportSentence' in p).toBe(false); // BE-843: a sentence report goes through the moments client (H-13), not this port
  });
});
