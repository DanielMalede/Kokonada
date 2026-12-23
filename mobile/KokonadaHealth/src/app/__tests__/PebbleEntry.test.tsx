// The v3 mount site, end to end over the app's real token plane (authSession, its keychain the jest stand-in) and the
// real identity store: no session shows the fallback (the v2 flow signs in); a sign-in brings the v3 app up over the
// session's services merged with the account services, without a restart; a sign-out puts the fallback back and
// closes the socket. The v3 socket and the REST client are the stateful fake server's (the REST client is the app's
// real ApiClient, its fetch answered by the fake's routes); the outbox marker is a stateful fake (MB-383).
import React from 'react';
import { Text } from 'react-native';
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { render, texts, act } from '../ui/__tests__/__fixtures__/rt';

const mockState: { srv: any; connects: number; disconnects: number; grants: unknown[]; secure: any } = { srv: null, connects: 0, disconnects: 0, grants: [], secure: null };

jest.mock('../../net/socketFactory', () => ({
  createV3Socket: () => ({
    ...mockState.srv.socket,
    on: (e: string, cb: any) => mockState.srv.socket.on(e, cb),
    off: (e: string, cb: any) => mockState.srv.socket.off(e, cb),
    emit: (e: string, p: any) => mockState.srv.socket.emit(e, p),
    emitWithAck: (e: string, p: any, t: number) => mockState.srv.socket.emitWithAck(e, p, t),
    connect: () => { mockState.connects += 1; },
    disconnect: () => { mockState.disconnects += 1; },
  }),
}));
jest.mock('../../net/apiClient', () => {
  const { ApiClient } = jest.requireActual('../../net/apiClient');
  const fetchImpl = async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    const r = await mockState.srv.http.request(init.method, url.replace('http://test', ''), body, init.headers);
    const status = r.status ?? (r.ok ? 200 : 500);
    return { status, ok: status >= 200 && status < 300, json: async () => (r.ok ? r.data : { code: r.code }) };
  };
  return { apiClient: new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl }) };
});
jest.mock('../../health/consentApi', () => ({
  grantConsent: async (provenance: unknown) => { mockState.grants.push(provenance); return { ok: true, data: { granted: true, grantId: 'g7' } }; },
}));
// The boot's encrypted store (src/prodBootstrap.ts bootSecureStore) is native-bound: a stateful stand-in here.
jest.mock('../../prodBootstrap', () => ({ bootSecureStore: () => mockState.secure }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: { configure: () => undefined, connect: async () => undefined, isConnected: async () => true, isSpotifyInstalled: async () => true, playUri: async () => undefined, pause: async () => undefined, resume: async () => undefined, onPlayerStateChanged: () => () => undefined },
}));

// Required after the mocks.
const { FakeServer } = require('../../state/v3/__tests__/__fixtures__/fakeServer');
const { PebbleEntry, pebbleServices } = require('../PebbleEntry');

const UID = 'c'.repeat(24);
const signIn = async () => {
  await authSession.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: UID });
  currentUserStore.getState().setUser({ id: UID, displayName: 'D', email: 'c@example.com' } as never);
};

describe('PebbleEntry', () => {
  beforeEach(async () => {
    mockState.srv = new FakeServer();
    mockState.connects = 0; mockState.disconnects = 0; mockState.grants = [];
    await authSession.clear();
    currentUserStore.getState().clear();
  });

  it('the services: none without a session; with one, the session part merged with the account part', async () => {
    expect(pebbleServices()).toBeNull();
    await signIn();
    const s = pebbleServices()!;
    expect(s.device?.spotify).toBeDefined();
    expect(typeof s.phone?.openMail).toBe('function');
    expect(s.account?.session()).toEqual({ id: UID, kind: 'google', email: 'c@example.com', newPhoneUntil: null });
    expect(s.emailAccounts).toBe(false);
    expect(await s.grantConsent!()).toBe('g7');
    expect(mockState.grants).toHaveLength(1);
    expect(mockState.grants[0]).toMatchObject({ appVersion: expect.any(String) });
    s.close!();
  });

  it('fallback, then the v3 app after a sign-in without a restart, then the fallback after a sign-out', async () => {
    const marks: Array<string | null> = [];
    const outbox = { setSignedIn: async (id: string | null) => { marks.push(id); } };
    const r = await render(<PebbleEntry fallback={<Text>v2</Text>} outbox={outbox} />);
    expect(texts(r.root)).toBe('v2');
    expect(mockState.connects).toBe(0);

    await act(async () => { await signIn(); });
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    expect(mockState.connects).toBe(1);
    expect(marks).toEqual([UID]);

    await act(async () => { await authSession.clear(); });
    expect(texts(r.root)).toBe('v2');
    expect(mockState.disconnects).toBe(1);
    expect(currentUserStore.getState().user).toBeNull();
    expect(marks).toEqual([UID, null]);
  });
});
