// RA-1 / RA-2 / RA-4 (PR #330, C4): replaceFor(epoch) ends the older session's request, gate and storm budget
// even when its socket is already down; a socket is labelled with the epoch its refresh started under; a new
// storm window gets its own probe.
export {};

import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };
const intent = () => ({ taps: [], textPrompt: '', activity: null });

describe('shadow · C4 · replaceFor and the epoch label', () => {
  it('RA-1: a heart request of account A, pending while its socket stayed down, never reaches account B', async () => {
    const server = new FakeSocketServer({ validTokens: ['b-1'] });
    let epoch = 1;
    let token: string | null = 'a-1';
    let fresh: string | null = null; // A's refresh: unavailable, so A stays down with its session standing
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => token,
      refreshToken: async () => fresh,
      isSessionActive: () => token !== null,
      getEpoch: () => epoch,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush(); // a-1 refused: dropped, one refresh, unavailable, stays down
    await settle();
    c.requestHeartPlaylist(71); // A's request, pending on no socket
    await settle();
    epoch = 2; token = 'b-1'; fresh = 'b-1'; // account B signs in
    c.replaceFor(2);
    c.ensureOpen();
    await settle();
    server.flush();
    const b = server.sockets.find((s) => s.token === 'b-1');
    expect(b).toBeDefined();
    expect(server.receivedOn('request_heart_playlist', b)).toEqual([]);
  });

  it("RA-2: a refresh that lands after a sign-in never labels A's socket with B's epoch", async () => {
    const server = new FakeSocketServer({ validTokens: ['a-2', 'b-1'] });
    let epoch = 1;
    let token: string | null = 'a-1';
    const refreshToken = jest.fn(async (): Promise<string | null> => token);
    // B signs in while A's rotation is being saved (authSession.ts:284-290): A's fresh token still comes back
    refreshToken.mockImplementationOnce(async () => { epoch = 2; token = 'b-1'; return 'a-2'; });
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => token,
      refreshToken,
      isSessionActive: () => true,
      getEpoch: () => epoch,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush(); // a-1 refused
    await settle();
    server.flush();
    c.replaceFor(2);
    c.ensureOpen();
    await settle();
    server.flush();
    expect(server.sockets.filter((s) => s.token.startsWith('a-') && s.state === 'connected')).toHaveLength(0);
    expect(server.latest().token).toBe('b-1');
  });

  // MB-277 = SA330-1 (#330): a pending request is bound to the epoch it was sent under, whatever opens
  // the next socket.
  it("MB-277: a tokenless heart request of account A never reaches account B's socket", async () => {
    const server = new FakeSocketServer({ validTokens: ['b-1'] });
    let epoch = 1;
    let token: string | null = null; // A's token plane is not read yet: nothing opens, no epoch recorded
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => token,
      refreshToken: async () => token,
      isSessionActive: () => true,
      getEpoch: () => epoch,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.requestHeartPlaylist(71); // A's request, pending on no socket
    expect(server.sockets).toHaveLength(0);
    epoch = 2; token = 'b-1'; // account B signs in
    c.replaceFor(2);
    c.ensureOpen();
    await settle();
    server.flush();
    const b = server.sockets.find((s) => s.token === 'b-1');
    expect(b?.state).toBe('connected');
    expect(server.receivedOn('request_heart_playlist', b)).toEqual([]);
  });

  it("MB-277: A's request never rides the refusal delay onto account B's socket", async () => {
    const server = new FakeSocketServer({ validTokens: ['b-2'] });
    let epoch = 1;
    let token: string | null = 'a-1';
    let rotation = 1;
    const timers: Array<() => void> = [];
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => token,
      // A's rotations keep being refused; once B holds the session, its rotation is accepted
      refreshToken: async () => (epoch === 1 ? `a-${++rotation}` : 'b-2'),
      isSessionActive: () => true,
      getEpoch: () => epoch,
      random: () => 0,
      setTimer: (fn) => { timers.push(fn); return timers.length; },
      clearTimer: () => {},
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.requestHeartPlaylist(71); // opens a-1 under epoch 1
    server.flush(); // a-1 refused: the window's first, an immediate refresh to a-2
    await settle();
    server.flush(); // a-2 refused: the second, its reconnect waits on the delay
    await settle();
    expect(timers).toHaveLength(1);
    epoch = 2; token = 'b-1'; // B signs in; no replaceFor
    timers[0]();
    await settle();
    server.flush();
    const b = server.sockets.find((s) => s.token === 'b-2');
    expect(b?.state).toBe('connected');
    expect(server.receivedOn('request_heart_playlist', b)).toEqual([]);
  });

  it('RA-4: a storm in a new window gets its own /me probe', async () => {
    const server = new FakeSocketServer({ validTokens: [] });
    let t = 0;
    const onAuthStorm = jest.fn();
    const c = new KokonadaSocket({
      createSocket: server.createSocket,
      getAccessToken: () => 'x-0',
      refreshToken: async () => 'x-1',
      isSessionActive: () => true,
      now: () => t,
      maxAuthRefreshes: 1,
      onAuthStorm,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    for (let i = 0; i < 4; i += 1) { server.flush(); await settle(); }
    expect(onAuthStorm).toHaveBeenCalledTimes(1);
    t = 120_000; // a quiet gap longer than the window
    c.ensureOpen();
    for (let i = 0; i < 4; i += 1) { await settle(); server.flush(); }
    expect(onAuthStorm).toHaveBeenCalledTimes(2);
  });
});
