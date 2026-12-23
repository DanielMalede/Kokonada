// The production account port: Google only. Google's mockStep and the mockExchange are the auth module's; here they are
// replaced by an in-memory stand-in with the same outcomes, to prove the port's own translation and that every
// email route is refused as not built (never silently "ok").
import { googleAccountPort } from '../accountPort';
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
}));
jest.mock('../../auth/session', () => ({ authSession: { setSession: async (r: unknown) => { mockInstalled.push(r); } } }));

describe('googleAccountPort', () => {
  beforeEach(() => {
    mockInstalled.length = 0; mockSignedOut = 0;
    mockStep = { type: 'idToken', stage: 'google', idToken: 'tok' };
  });

  it('a successful sign-in installs the session pair and holds the account', async () => {
    const p = googleAccountPort();
    const r = await p.signInGoogle('he');
    expect(r).toEqual({ type: 'signedIn', session: { id: 'u'.repeat(24), kind: 'google', email: 'd@example.com', newPhoneUntil: null } });
    expect(mockInstalled).toHaveLength(1);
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
      p.requestEmailChange('a', 'b', {}), p.confirmEmailChange('1'), p.revokeOthers('user'), p.stepUpCode('delete'),
      p.stepUpVerify('delete', '1'), p.deleteAccount({}), p.deletionStatus('r'), p.exportData({}),
    ];
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, code: 'NOT_BUILT' });
    expect(p.deleteHeldHealthData).toBeUndefined();
    expect(p.reportSentence).toBeUndefined();
  });
});
