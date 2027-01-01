// The production composition end to end (#378 SEC-378-1, RA-7, RA-16), over the app's real token plane, the real
// identity store and the real REST client (its fetch answered by the stateful fake server's routes):
//   • another account signing in on the phone (A, then B, with no sign-out between) closes A's socket, opens a fresh
//     one that carries B's token, and nothing more reaches A's socket;
//   • the calls with their own headers (H-02's If-Match, H-25's Idempotency-Key) go through the real client and the
//     server takes them: never CLIENT_UNSUPPORTED.
import React from 'react';
import { authSession } from '../../auth/session';
import { currentUserStore } from '../../auth/currentUser';
import { render, texts, act } from '../ui/__tests__/__fixtures__/rt';

type Sock = { token: string; emits: string[]; disconnects: number };
const mockState: { srv: any; sockets: Sock[]; secure: any } = { srv: null, sockets: [], secure: null };

jest.mock('../../net/socketFactory', () => ({
  createV3Socket: (token: () => string | null) => {
    const me: Sock = { token: token() ?? '', emits: [], disconnects: 0 };
    mockState.sockets.push(me);
    return {
      on: (e: string, cb: any) => mockState.srv.socket.on(e, cb),
      off: (e: string, cb: any) => mockState.srv.socket.off(e, cb),
      emit: (e: string, p: any) => { me.emits.push(e); mockState.srv.socket.emit(e, p); },
      emitWithAck: (e: string, p: any, t: number) => { me.emits.push(e); return mockState.srv.socket.emitWithAck(e, p, t); },
      connect: () => undefined,
      disconnect: () => { me.disconnects += 1; },
    };
  },
}));
jest.mock('../../net/apiClient', () => {
  const { ApiClient } = jest.requireActual('../../net/apiClient');
  const fetchImpl = async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    const r = await mockState.srv.http.request(init.method, url.replace('http://test', ''), body, init.headers);
    const status = r.status ?? (r.ok ? 200 : 500);
    return { status, ok: status >= 200 && status < 300, json: async () => { if (status === 204) throw new SyntaxError('Unexpected end of JSON input'); return r.ok ? r.data : { code: r.code }; } };
  };
  const apiClient = new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl });
  return { apiClient, apiGet: (p: string) => apiClient.get(p) };
});
jest.mock('../../health/consentApi', () => ({ grantConsent: async () => ({ ok: true, data: { granted: true, grantId: 'g7' } }) }));
jest.mock('../../prodBootstrap', () => ({
  bootSecureStore: () => mockState.secure, openV3Store: async () => undefined,
  v3Health: { start: () => undefined, stop: async () => undefined, withdrawn: async () => undefined, linked: async () => undefined, changed: async () => undefined, isLinked: () => true, reading: () => null, subscribe: () => () => undefined, },
}));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: { configure: () => undefined, connect: async () => undefined, isConnected: async () => true, isSpotifyInstalled: async () => true, playUri: async () => undefined, pause: async () => undefined, resume: async () => undefined, onPlayerStateChanged: () => () => undefined },
}));

const { FakeServer } = require('../../state/v3/__tests__/__fixtures__/fakeServer');
const { PebbleEntry, pebbleServices } = require('../PebbleEntry');
const { createAppStore } = require('../../state/v3/appStore');

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const signInAs = async (uid: string, access: string, email: string) => {
  await authSession.setSession({ v: 2, access, refresh: `r-${access}`, uid });
  currentUserStore.getState().setUser({ id: uid, displayName: 'D', email } as never);
};
const outbox = { setSignedIn: async () => undefined };

describe('PebbleEntry — account switch and the real REST client', () => {
  beforeEach(async () => {
    mockState.srv = new FakeServer();
    mockState.sockets = [];
    await authSession.clear();
    currentUserStore.getState().clear();
  });

  it('A then B with no sign-out between: A\'s socket is closed, a fresh one carries B\'s token, nothing more reaches A\'s', async () => {
    const r = await render(<PebbleEntry outbox={outbox} />);
    await act(async () => { await new Promise((res) => setTimeout(res, 0)); });
    expect(mockState.sockets).toEqual([]);
    await act(async () => { await signInAs(A, 'a1', 'a@example.com'); });
    expect(mockState.sockets.map((s) => s.token)).toEqual(['a1']);
    await act(async () => { await signInAs(B, 'b1', 'b@example.com'); });
    expect(texts(r.root)).not.toBe('');
    const [sa, sb] = mockState.sockets;
    expect(sa.disconnects).toBe(1);
    expect(sb?.token).toBe('b1');
    expect(sb.disconnects).toBe(0);
    const afterSwitch = sa.emits.length;
    await act(async () => { await new Promise((res) => setTimeout(res, 50)); });
    expect(sa.emits.length).toBe(afterSwitch);
  });

  it('RA-16: H-02 (If-Match) and H-25 (Idempotency-Key, purpose) go through the real client and are taken', async () => {
    await signInAs(A, 'a1', 'a@example.com');
    mockState.srv.consent.grantId = 'gA';
    const services = pebbleServices();
    const store = createAppStore(services);
    await store.getState().boot();
    expect(store.getState().grantId).toBe('gA');
    expect(await store.getState().editPlan((p: any) => ({ ...p, persistent: { ...p.persistent, setLenMin: 60 } }))).toBe('ok');
    expect(await store.getState().withdrawConsent()).toBe('done');
    const wd = mockState.srv.log.find((l: any) => l.event === 'POST /api/consent/withdraw');
    expect(wd.payload.body.purpose).toBe('health_biometric_processing');
    expect(wd.payload.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(mockState.srv.consent.grantId).toBeNull();
    store.getState().dispose();
  });
});
