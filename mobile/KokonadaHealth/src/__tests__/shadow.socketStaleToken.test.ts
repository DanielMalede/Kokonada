// RA-9 · QA-167 (proposed), QA-007: a handshake refused as 'unauthorized' (backend/app/sockets/index.js:42-71)
// is refreshed once and reopened, with no outside trigger. RED at ba8c303: src/net/socketClient.ts:210-221 drops
// the socket and sets needsRefresh, and nothing reopens until a request (:131-132).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };

function client(server: FakeSocketServer, first: string, next: () => string | null) {
  let token: string | null = first;
  const refreshToken = jest.fn(async () => { token = next(); return token; });
  const onLoggedOut = jest.fn();
  const c = new KokonadaSocket({
    createSocket: server.createSocket,
    getAccessToken: () => token,
    refreshToken,
    isSessionActive: () => token !== null,
    getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
    onPlaylist: jest.fn(),
    onLoggedOut,
  });
  return { c, refreshToken, onLoggedOut };
}

describe('shadow · RA-9 · a refused handshake refreshes once and reconnects', () => {
  it('cold start on an expired stored token: one refresh, then a connected socket on the fresh token', async () => {
    const server = new FakeSocketServer({ validTokens: ['access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush(); // access-1 refused → connect_error 'unauthorized'
    await settle();
    server.flush(); // the reopened socket's handshake
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it("a warm return after the token expired: the manager's reconnect is refused, then refreshed once", async () => {
    const server = new FakeSocketServer({ validTokens: ['access-1', 'access-2'] });
    const { c, refreshToken, onLoggedOut } = client(server, 'access-1', () => 'access-2');
    c.connect();
    server.flush();
    server.expire('access-1');
    server.drop();
    server.flush();
    await settle();
    server.flush();
    expect(refreshToken).toHaveBeenCalledTimes(1);
    expect(server.latest().token).toBe('access-2');
    expect(server.latest().state).toBe('connected');
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it('a deleted account (every handshake refused, every refresh "succeeds", RA-19): bounded, never a loop', async () => {
    const server = new FakeSocketServer({ validTokens: [] });
    let n = 0;
    const { c, refreshToken, onLoggedOut } = client(server, 'access-0', () => `access-${(n += 1)}`);
    c.connect();
    for (let i = 0; i < 30; i += 1) { server.flush(); await settle(); }
    expect(refreshToken.mock.calls.length).toBeGreaterThan(0);
    expect(refreshToken.mock.calls.length).toBeLessThanOrEqual(5); // DEFAULT_MAX_AUTH_REFRESHES, socketClient.ts:62
    expect(server.sockets.length).toBeLessThanOrEqual(6);
    expect(onLoggedOut).not.toHaveBeenCalled(); // the session still stands; the shell probes /me (CH C4)
    c.disconnect(); // #330 RA-3: ends the later refusal's delayed reconnect, so no timer outlives the test
  });
});
