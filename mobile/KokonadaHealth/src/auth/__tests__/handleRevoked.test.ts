// S-17 (docs/contracts/socket.md): the server says `auth_revoked` {v:3, reason} and then disconnects the socket. The
// account's epoch moved, so the held tokens are dead on the server: the phone ends its session at once, with the
// reason, so the UI can say why (another phone, signed out everywhere, a password reset, an email change, deletion).
// A real AuthSession over a stateful in-memory keychain.

import { AuthSession, bindRevokeTarget, handleRevoked, type SessionEvent } from '../authSession';

function build() {
  const store: { value: any } = { value: { v: 2, access: 'a-1', refresh: 'krt-1', uid: 'a'.repeat(24) } };
  const session = new AuthSession({
    loadTokens: async () => store.value,
    saveTokens: async (t) => { store.value = t; },
    clearTokens: async () => { store.value = null; },
    refreshEndpoint: async () => ({ kind: 'ok', tokens: { access: 'a-2', refresh: 'krt-2' } }),
  });
  const events: SessionEvent[] = [];
  session.subscribe((e) => events.push(e));
  return { session, store, events };
}

afterEach(() => bindRevokeTarget(null));

describe('handleRevoked (S-17)', () => {
  it.each(['other_phone', 'signed_out_everywhere', 'password_reset', 'email_changed', 'account_deleted'] as const)(
    'ends the held session for %s, clears the keychain and names the reason',
    async (reason) => {
      const { session, store, events } = build();
      await session.bootstrap();
      bindRevokeTarget(session);
      expect(await handleRevoked({ v: 3, reason })).toBe(true);
      expect(session.hasSession()).toBe(false);
      expect(store.value).toBeNull();
      expect(events).toEqual([{ type: 'ended', reason: 'revoked', revokedReason: reason, epoch: 0 }]);
    },
  );

  it('accepts a bare reason string, as the contract names it handleRevoked(reason)', async () => {
    const { session, events } = build();
    await session.bootstrap();
    bindRevokeTarget(session);
    expect(await handleRevoked('other_phone')).toBe(true);
    expect(events[0]).toMatchObject({ reason: 'revoked', revokedReason: 'other_phone' });
  });

  it('an unknown reason still ends the session (the server disconnected it), with no named reason', async () => {
    const { session, events } = build();
    await session.bootstrap();
    bindRevokeTarget(session);
    expect(await handleRevoked({ v: 3, reason: 'something_new' })).toBe(true);
    expect(session.hasSession()).toBe(false);
    expect(events[0]).toEqual({ type: 'ended', reason: 'revoked', revokedReason: null, epoch: 0 });
  });

  it('a revoke that arrives after the session changed never ends the newer session', async () => {
    const { session } = build();
    await session.bootstrap();
    bindRevokeTarget(session);
    const epoch = session.sessionEpoch();
    await session.setSession({ access: 'other', refresh: 'krt-other' });
    expect(await session.endAsRevoked('other_phone', { onlyIfEpoch: epoch })).toBe(false);
    expect(session.getAccessToken()).toBe('other');
  });

  it('with no session held it does nothing and emits nothing', async () => {
    const { session, events } = build();
    bindRevokeTarget(session);
    expect(await handleRevoked({ v: 3, reason: 'other_phone' })).toBe(false);
    expect(events).toEqual([]);
  });

  it('with no bound session it does nothing and never throws', async () => {
    await expect(handleRevoked({ v: 3, reason: 'other_phone' })).resolves.toBe(false);
  });

  it('a keychain failure still ends the session in memory and never rejects', async () => {
    const session = new AuthSession({
      loadTokens: async () => ({ access: 'a', refresh: 'r' }),
      saveTokens: async () => {},
      clearTokens: async () => { throw new Error('keystore'); },
      refreshEndpoint: async () => ({ kind: 'dead' }),
    });
    await session.bootstrap();
    bindRevokeTarget(session);
    await expect(handleRevoked({ v: 3, reason: 'password_reset' })).resolves.toBe(true);
    expect(session.hasSession()).toBe(false);
  });

  it('the production session is bound', () => {
    jest.isolateModules(() => {
      jest.doMock('react-native-keychain', () => ({}));
      const { authSession } = require('../session');
      const mod = require('../authSession');
      expect(mod.revokeTarget()).toBe(authSession);
    });
  });
});
