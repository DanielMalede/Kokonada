// MB-277 (RA-1, #339 /ship audit): with getEpoch wired, as playbackServices wires it, a request of the
// session that opens the next socket is still delivered. Each case fails under the mutation it names.
// RA-2 (MB-278): a request of a newer session never rides an older session's still-open socket.
export {};

import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';
// MB-332: the live heart-rate limit, as playbackServices injects it; these re-sends happen within it.
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };
const intent = () => ({ taps: [], textPrompt: '', activity: null });

describe('shadow · MB-277 · a request of the same epoch is still delivered', () => {
  // mutation: handleConnect drops whenever an epoch is recorded
  it('a tokenless request at boot is sent once the stored session loads (bootstrap moves no epoch)', async () => {
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    let token: string | null = null;
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
      getAccessToken: () => token,
      refreshToken: async () => token,
      isSessionActive: () => true,
      getEpoch: () => 0,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    const reqId = c.requestHeartPlaylist(71, performance.now()) /* RA-3: a reading taken now, on the socket clock */;
    expect(server.sockets).toHaveLength(0);
    token = 'a-1'; // authSession.bootstrap() installs the stored pair; the epoch stays (authSession.ts:145-155)
    c.ensureOpen();
    server.flush();
    expect(server.receivedOn('request_heart_playlist', server.latest())).toEqual([{ reqId, heartRate: 71 }]);
  });

  // mutation: handleConnect drops whenever an epoch is recorded (the refresh opens under the same epoch)
  it('a request swallowed by auth_expired is re-sent on the refreshed socket of the same epoch', async () => {
    const server = new FakeSocketServer({ validTokens: ['a-1', 'a-2'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
      getAccessToken: () => 'a-1',
      refreshToken: async () => 'a-2',
      isSessionActive: () => true,
      getEpoch: () => 4,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    server.expire('a-1');
    const reqId = c.requestHeartPlaylist(71, performance.now()) /* RA-3: a reading taken now, on the socket clock */; // refused at the server: auth_expired, refresh, reopen
    await settle();
    server.flush();
    const a2 = server.sockets.find((s) => s.token === 'a-2');
    expect(a2?.state).toBe('connected');
    expect(server.receivedOn('request_heart_playlist', a2)).toEqual([{ reqId, heartRate: 71 }]);
  });

  // mutation: the building retry drops whenever an epoch is recorded
  it('a building retry re-sends on the socket of its own epoch', () => {
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const scheduled: Array<() => void> = [];
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
      getAccessToken: () => 'a-1',
      refreshToken: async () => 'a-1',
      isSessionActive: () => true,
      getEpoch: () => 4,
      setTimer: (fn) => { scheduled.push(fn); return scheduled.length; },
      clearTimer: () => {},
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    const a = server.latest();
    const reqId = c.requestHeartPlaylist(71, performance.now()) /* RA-3: a reading taken now, on the socket clock */;
    server.send('playlist_building', { reqId }, a);
    server.deliver();
    expect(scheduled).toHaveLength(1);
    scheduled[0]();
    expect(server.receivedOn('request_heart_playlist', a)).toEqual([{ reqId, heartRate: 71 }, { reqId, heartRate: 71 }]);
  });

  // mutation: replaceFor's `pending.epoch >= epoch` becomes `>` (the #339 deviation from "always clears")
  it("replaceFor of the request's own epoch, repeated, keeps it: B's tokenless request reaches B", () => {
    const server = new FakeSocketServer({ validTokens: ['b-1'] });
    let token: string | null = null;
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
      getAccessToken: () => token,
      refreshToken: async () => token,
      isSessionActive: () => true,
      getEpoch: () => 2,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    const reqId = c.requestHeartPlaylist(64, performance.now()) /* RA-3: a reading taken now, on the socket clock */;
    c.replaceFor(2);
    c.replaceFor(2);
    c.replaceFor(1); // an older call is a no-op for a newer request
    token = 'b-1';
    c.ensureOpen();
    server.flush();
    expect(server.receivedOn('request_heart_playlist', server.latest())).toEqual([{ reqId, heartRate: 64 }]);
  });
});

describe('shadow · MB-278 · a newer session never rides an older socket', () => {
  // RED at f50478e: the direct emit (socketClient.ts:545) goes out on A's connected socket
  it("MB-278: a request of account B never rides account A's still-open socket", () => {
    const server = new FakeSocketServer({ validTokens: ['a-1', 'b-1'] });
    let epoch = 1;
    let token = 'a-1';
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
      getAccessToken: () => token,
      refreshToken: async () => token,
      isSessionActive: () => true,
      getEpoch: () => epoch,
      getEmotionIntent: intent,
      onPlaylist: jest.fn(),
      onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    const a = server.latest();
    expect(a.state).toBe('connected');
    // B signs in; A's teardown was superseded (sessionTeardown.ts:86,105) and nothing calls replaceFor (MB-275)
    epoch = 2;
    token = 'b-1';
    const reqId = c.requestHeartPlaylist(64, performance.now()) /* RA-3: a reading taken now, on the socket clock */;
    server.flush();
    expect(server.receivedOn('request_heart_playlist', a)).toEqual([]);
    const b = server.sockets.find((s) => s.token === 'b-1');
    expect(b?.state).toBe('connected');
    expect(server.receivedOn('request_heart_playlist', b)).toEqual([{ reqId, heartRate: 64 }]);
  });
});
