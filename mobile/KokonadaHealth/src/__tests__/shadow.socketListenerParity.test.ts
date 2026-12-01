// RA-12 · QA-091 (S9-1), QA-045: no listener of ANY event outlives its socket. The current pins count
// only playlist_ready (shadow.qa4.network.test.ts:229). The planted mutant proves this check is total:
// dropping any one detach fails it, as a missing off('connection_error') under C4 would.
export {};

import * as path from 'path';
import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';
import { loadMutant } from '../testing/mutant';
import { SRC_ROOT } from '../testing/guards/productionImports';

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };
type SocketCtor = typeof KokonadaSocket;

async function churn(Ctor: SocketCtor) {
  const server = new FakeSocketServer({ validTokens: ['a1', 'a2'] });
  let token = 'a1';
  const c = new Ctor({
    createSocket: server.createSocket,
    getAccessToken: () => token,
    refreshToken: async () => { token = 'a2'; return token; },
    getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
    onPlaylist: jest.fn(),
    onLoggedOut: jest.fn(),
  });
  c.connect();
  server.flush();
  server.send('auth_expired'); // the server rejects the session: refresh, then a new socket
  server.deliver();
  await settle();
  server.flush();
  return { server, c };
}

describe('shadow · RA-12 · a replaced or closed socket keeps no listener of any event', () => {
  it('after an auth_expired swap and after disconnect()', async () => {
    const { server, c } = await churn(KokonadaSocket);
    expect(server.sockets).toHaveLength(2);
    server.assertNoLiveListeners({ except: [server.latest()] });
    c.disconnect();
    server.assertNoLiveListeners();
  });

  it('PLANTED: one dropped detach leaves the dead socket holding a listener, and the check names it', async () => {
    const mutant = loadMutant<{ KokonadaSocket: SocketCtor }>(
      path.join(SRC_ROOT, 'net', 'socketClient.ts'),
      [{ find: "s.off('disconnect', this.handleDisconnect);", replace: '/* planted: detach dropped */' }],
      require,
    );
    const { server } = await churn(mutant.KokonadaSocket);
    expect(() => server.assertNoLiveListeners({ except: [server.latest()] })).toThrow(/disconnect x1/);
  }, 30000); // compiling the mutant loads babel cold; under full-suite contention that overran 5 s (RA-235-9)
});
