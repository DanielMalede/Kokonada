// The v3 mount site, end to end over the app's real token plane (authSession, its keychain the jest stand-in) and the
// real identity store (MB-441): with nobody signed in the v3 entry comes up and nothing is asked of the server; a sign-in
// brings the signed-in app up over the session's services merged with the account services, without a restart; a
// sign-out lands on the v3 entry and closes the socket. The v3 socket and the REST client are the stateful fake server's
// (the REST client is the app's real ApiClient, its fetch answered by the fake's routes); the outbox marker is a stateful
// fake (MB-383). The launch itself (a stored session, one that cannot be read) is pebbleIgnition.test.ts's.
import React from 'react';
import { NativeModules, Platform } from 'react-native';
import { fakeOutbox } from '../../native/__tests__/__fixtures__/fakes';
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { render, texts, act } from '../ui/__tests__/__fixtures__/rt';

const mockState: { srv: any; connects: number; disconnects: number; grants: unknown[]; secure: any; spotify: boolean; health: string[] } = { srv: null, connects: 0, disconnects: 0, grants: [], secure: null, spotify: true, health: [] };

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
    const route = `${init.method} ${url.replace('http://test', '')}`;
    if (route === 'GET /api/integrations/status') { mockState.srv.log.push({ event: route }); return { status: 200, ok: true, json: async () => ({ spotifyConnected: mockState.spotify }) }; }
    if (route === 'POST /api/auth/login') return { status: 200, ok: true, json: async () => ({ token: 'a1', refreshToken: 'r1', eraseToken: null, user: { id: mockUid, displayName: '', email: 'c@example.com', googleLinked: false } }) };
    if (route === 'POST /api/auth/nonce') { mockState.srv.log.push({ event: route }); return { status: 200, ok: true, json: async () => ({ nonce: 'n-1', expiresAt: 'x' }) }; }
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    const r = await mockState.srv.http.request(init.method, url.replace('http://test', ''), body, init.headers);
    const status = r.status ?? (r.ok ? 200 : 500);
    return { status, ok: status >= 200 && status < 300, json: async () => { if (status === 204) throw new SyntaxError('Unexpected end of JSON input'); return r.ok ? r.data : { code: r.code }; } };
  };
  const apiClient = new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl });
  return { apiClient, apiGet: (route: string) => apiClient.get(route) };
});
jest.mock('../../health/consentApi', () => ({
  grantConsent: async (provenance: unknown) => { mockState.grants.push(provenance); return { ok: true, data: { granted: true, grantId: 'g7' } }; },
}));
// The boot's encrypted store and the health lane (src/prodBootstrap.ts) are native-bound: stateful stand-ins here.
jest.mock('../../prodBootstrap', () => ({
  bootSecureStore: () => mockState.secure, openV3Store: async () => undefined,
  v3Health: {
    start: (restored: boolean) => { mockState.health.push(restored ? 'start restored' : 'start'); },
    stop: async () => { mockState.health.push('stop'); }, withdrawn: async () => { mockState.health.push('withdrawn'); },
    linked: async () => undefined, changed: async () => undefined, isLinked: () => true, reading: () => null, subscribe: () => () => undefined,
  },
}));
// Google's own picker and the exchange; the session they give goes through the real token plane.
const mockUid = 'c'.repeat(24);
jest.mock('../../auth/auth', () => ({
  googleStep: async () => ({ type: 'idToken', stage: 'google', idToken: 't' }),
  exchangeGoogle: async () => ({ type: 'exchanged', stage: 'exchange', record: { v: 2, access: 'a1', refresh: 'r1', uid: mockUid }, user: { id: mockUid, displayName: 'D', email: 'c@example.com' } }),
  signOut: async () => jest.requireActual('../../auth/session').authSession.clear(),
}));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: { configure: () => undefined, connect: async () => undefined, isConnected: async () => true, isSpotifyInstalled: async () => true, playUri: async () => undefined, pause: async () => undefined, resume: async () => undefined, onPlayerStateChanged: () => () => undefined },
}));

// Required after the mocks.
const { FakeServer } = require('../../state/v3/__tests__/__fixtures__/fakeServer');
const { PebbleEntry, pebbleServices } = require('../PebbleEntry');
const { createAppStore } = require('../../state/v3/appStore');

const signIn = async () => {
  await authSession.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: mockUid });
  currentUserStore.getState().setUser({ id: mockUid, displayName: 'D', email: 'c@example.com' } as never);
};
const asked = () => mockState.srv.log.map((l: { event: string }) => l.event);

describe('PebbleEntry', () => {
  beforeEach(async () => {
    await authSession.clear();
    currentUserStore.getState().clear();
    mockState.srv = new FakeServer();
    mockState.connects = 0; mockState.disconnects = 0; mockState.grants = []; mockState.spotify = true; mockState.health = [];
  });

  it('nobody signed in: the v3 splash, then the onboarding; no socket, no request but the version check (H-60, no token, nothing of the person); a sign-in and a sign-out without a restart', async () => {
    const marks: Array<string | null> = [];
    const outbox = { setSignedIn: async (id: string | null) => { marks.push(id); } };
    const r = await render(<PebbleEntry outbox={outbox} />);
    await act(async () => { await new Promise((res) => setTimeout(res, 0)); });
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    await act(async () => { await new Promise((res) => setTimeout(res, 800)); });
    expect(texts(r.root)).toContain('מה שמרגישים, בנגיעה אחת.');
    expect([mockState.connects, asked(), marks]).toEqual([0, ['GET /health'], []]);

    await act(async () => { await signIn(); });
    expect(mockState.connects).toBe(1);
    expect(marks).toEqual([mockUid]);
    expect(asked()).toContain('GET /api/plan/next');

    await act(async () => { await authSession.clear(); await new Promise((res) => setTimeout(res, 0)); });
    expect(r.root.findAll((n) => n.props?.testID === 'age').length).toBeGreaterThan(0);
    expect(mockState.disconnects).toBe(1);
    expect(currentUserStore.getState().user).toBeNull();
    expect(marks).toEqual([mockUid, null]);
    expect(mockState.health).toEqual(['stop', 'start', 'stop']);
  });

  it('a session that was here at the start asks for the erase token its phone lacks, signed for this account (H-45); a sign-in made here does not ask, nor does a phone that cannot sign', async () => {
    const { mod } = fakeOutbox();
    const signed: string[] = [];
    let signs = true;
    const sign = async (purpose: string, account: string, nonce: string) => {
      signed.push(`${purpose} ${account} ${nonce}`);
      return signs ? { installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', sig: 's' } : null;
    };
    (NativeModules as Record<string, unknown>).KokonadaOutbox = mod;
    (NativeModules as Record<string, unknown>).KokonadaInstallation = { sign, installationId: async () => 'i-1' };
    (Platform as { OS: string }).OS = 'android';
    const settle = () => act(async () => { await new Promise((res) => setTimeout(res, 0)); });
    try {
      const out = await render(<PebbleEntry />);
      await act(async () => { await signIn(); });
      await settle();
      expect(asked()).not.toContain('POST /api/auth/erase-token');
      await act(async () => { out.unmount(); });
      const again = await render(<PebbleEntry />);
      await settle();
      expect(asked().filter((e: string) => e === 'POST /api/auth/erase-token')).toHaveLength(1);
      expect(signed).toEqual([`erase_token user:${mockUid} n-1`]);
      await act(async () => { again.unmount(); });
      signs = false;
      const third = await render(<PebbleEntry />);
      await settle();
      expect(signed).toHaveLength(2);
      expect(asked().filter((e: string) => e === 'POST /api/auth/erase-token')).toHaveLength(1);
      await act(async () => { third.unmount(); });
    } finally {
      delete (NativeModules as Record<string, unknown>).KokonadaOutbox;
      delete (NativeModules as Record<string, unknown>).KokonadaInstallation;
      (Platform as { OS: string }).OS = 'ios';
    }
  });

  it('the services: with nobody, the phone\'s side and the account alone; with a session, its part merged with them', async () => {
    const out = pebbleServices();
    expect([out.signedOut, out.close, out.account?.session()]).toEqual([true, undefined, null]);
    const store = createAppStore(out);
    await store.getState().boot();
    expect([store.getState().ready, store.getState().serverDown, store.getState().startDown]).toEqual([true, false, 'no']);
    store.getState().go('session'); // the splash's way on a phone that saw the onboarding
    expect(store.getState().screen).toBe('age');
    expect([asked(), mockState.connects]).toEqual([['GET /health'], 0]); // the version check alone (H-60)
    store.getState().dispose();

    await signIn();
    const s = pebbleServices();
    expect(s.device?.spotify).toBeDefined();
    expect(typeof s.phone?.openMail).toBe('function');
    expect(s.account?.session()).toEqual({ id: mockUid, kind: 'google', email: 'c@example.com', newPhoneUntil: null, name: 'D' });
    expect([s.emailAccounts, s.signedOut, s.arrived, s.restored]).toEqual([false, undefined, undefined, false]);
    expect(await s.grantConsent!()).toBe('g7');
    expect(mockState.grants[0]).toMatchObject({ appVersion: expect.any(String) });
    await s.stopHealth!();
    expect(mockState.health).toContain('withdrawn');
    s.close!();
  });

  it.each([[true, 'session'], [false, 'connect']] as const)('a sign-in in the v3 app, Spotify connected %s: the new store starts on %s, once, with its toast and the 24 h window', async (spotify, screen) => {
    mockState.spotify = spotify;
    const out = pebbleServices();
    expect(await out.account!.signInGoogle('he')).toMatchObject({ type: 'signedIn' });
    const s = pebbleServices();
    expect(s.arrived).toEqual({ screen, toast: 'toast.googleIn' });
    expect(Date.parse(s.account!.session()!.newPhoneUntil!) - Date.now()).toBeGreaterThan(23 * 3_600_000); // MB-442
    const store = createAppStore(s);
    expect([store.getState().screen, store.getState().toast?.key]).toEqual([screen, 'toast.googleIn']);
    store.getState().dispose();
    s.close!();
    const again = pebbleServices();
    expect(again.arrived).toBeUndefined();
    again.close!();
  });

  it('a sign-in with an e-mail says its own words in the new store, not Google\'s (MB-810)', async () => {
    expect(await pebbleServices().account!.login('c@example.com', 'a long sentence to recall')).toMatchObject({ ok: true });
    const s = pebbleServices();
    expect([s.arrived, s.account!.session()?.kind]).toEqual([{ screen: 'session', toast: 'e.toast.signedIn' }, 'email']);
    s.close!();
  });
});
