// RA-9 · QA-167 (proposed), QA-007: a handshake refused as 'unauthorized' (backend/app/sockets/index.js:42-71)
// is refreshed once and reopened, with no outside trigger. RED at ba8c303: src/net/socketClient.ts:210-221 drops
// the socket and sets needsRefresh, and nothing reopens until a request (:131-132).
export {};

import * as path from 'path';
import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';
import { loadMutant } from '../testing/mutant';
import { SRC_ROOT } from '../testing/guards/productionImports';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };

// #330 RA-7: since RA-3 a later refusal waits on setTimer; here the delay runs on the next tick, so the loop
// really reaches the cap inside the test instead of stopping at a real 1-2 s timer.
function client(server: FakeSocketServer, first: string, next: () => string | null, Ctor: typeof KokonadaSocket = KokonadaSocket) {
  let token: string | null = first;
  const refreshToken = jest.fn(async () => { token = next(); return token; });
  const onLoggedOut = jest.fn();
  const c = new Ctor({
    createSocket: server.createSocket,
    setTimer: (fn: () => void) => setImmediate(fn),
    clearTimer: (id: unknown) => clearImmediate(id as ReturnType<typeof setImmediate>),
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

  async function deletedAccount(Ctor: typeof KokonadaSocket = KokonadaSocket) {
    const server = new FakeSocketServer({ validTokens: [] });
    let n = 0;
    const { c, refreshToken, onLoggedOut } = client(server, 'access-0', () => `access-${(n += 1)}`, Ctor);
    c.connect();
    for (let i = 0; i < 30; i += 1) { server.flush(); await settle(); }
    c.disconnect(); // ends any delayed reconnect, so no timer outlives the test
    return { server, refreshToken, onLoggedOut };
  }

  it('a deleted account (every handshake refused, every refresh "succeeds", RA-19): bounded, never a loop', async () => {
    const { server, refreshToken, onLoggedOut } = await deletedAccount();
    expect(refreshToken).toHaveBeenCalledTimes(5); // DEFAULT_MAX_AUTH_REFRESHES: the cap, reached (#330 RA-7)
    expect(server.sockets).toHaveLength(6);
    expect(onLoggedOut).not.toHaveBeenCalled(); // the session still stands; the shell probes /me (CH C4)
  });

  it('PLANTED (#330 RA-7): with the storm cap check dropped (in memory) the same case loops past the cap and fails', async () => {
    const mutant = loadMutant<{ KokonadaSocket: typeof KokonadaSocket }>(
      path.join(SRC_ROOT, 'net', 'socketClient.ts'),
      [{ find: 'if (this.authFailures > (this.deps.maxAuthRefreshes ?? DEFAULT_MAX_AUTH_REFRESHES)) {', replace: 'if (false) { /* planted: no cap */' }],
      require,
    );
    const { server, refreshToken } = await deletedAccount(mutant.KokonadaSocket);
    expect(refreshToken.mock.calls.length).toBeGreaterThan(5);
    expect(server.sockets.length).toBeGreaterThan(6);
  }, 30000);
});
