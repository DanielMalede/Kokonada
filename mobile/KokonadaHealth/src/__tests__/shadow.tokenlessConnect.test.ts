// RA-7: a connect attempt before the token plane is read is "not ready", never "the session ended".
// RED at ba8c303: src/net/socketClient.ts:110 calls onLoggedOut, which the app wires to authSession.clear()
// (src/experience/playback/playbackServices.ts:70); with no held pair, clear() still bumps the epoch and resets
// the Keychain (src/auth/authSession.ts:194-202), so the pending bootstrap discards its load (:107-109).
export {};

import { KokonadaSocket } from '../net/socketClient';
import { AuthSession, type TokenPair } from '../auth/authSession';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const intent = () => ({ taps: [], textPrompt: '', activity: null });

describe('shadow · RA-7 · no token yet is not a session end', () => {
  it('connect() and ensureOpen() with no token neither end the session nor open a socket', () => {
    const server = new FakeSocketServer();
    const onLoggedOut = jest.fn();
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => null,
      refreshToken: jest.fn(async () => null),
      isSessionActive: () => false,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut,
    });
    c.connect();
    c.ensureOpen();
    expect(onLoggedOut).not.toHaveBeenCalled();
    expect(server.sockets).toHaveLength(0);
  });

  it("the app's wiring: a request before the Keychain read lands never wipes the stored session", async () => {
    let land!: (p: TokenPair | null) => void;
    const deps = {
      loadTokens: jest.fn(() => new Promise<TokenPair | null>((r) => { land = r; })),
      saveTokens: jest.fn(async () => {}),
      clearTokens: jest.fn(async () => {}),
      refreshEndpoint: jest.fn(async () => ({ kind: 'unavailable' as const })),
    };
    const session = new AuthSession(deps);
    const server = new FakeSocketServer({ validTokens: ['access-1'] });
    const sock = new KokonadaSocket({ // playbackServices.ts:57-70
      createSocket: server.createSocket,
      getAccessToken: () => session.getAccessToken(),
      refreshToken: () => session.refresh(),
      isSessionActive: () => session.hasSession(),
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: () => { void session.clear(); },
    });
    const boot = session.bootstrap();
    sock.ensureOpen(); // a foreground or a request before the read lands (local-first)
    land({ access: 'access-1', refresh: 'krt-1' });
    await boot;
    expect(deps.clearTokens).not.toHaveBeenCalled();
    expect(session.hasSession()).toBe(true);
    sock.ensureOpen();
    server.flush();
    expect(server.latest().token).toBe('access-1');
    expect(server.latest().state).toBe('connected');
  });
});
