// RA-3 (#340 /ship audit): a re-sent heart rate is judged by the age of the READING, not of the request.
// The reading's stamp (the warm store's liveHrAt) and the socket's clock must be one monotonic source, so the
// age is a difference on one clock; the last case pins that both read performance.now().
export {};
import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

const LIMIT = 30_000;

describe('shadow · RA-3 · the re-send limit is measured from the sample', () => {
  it('a reading 25 s old at request time is not re-sent 10 s later', () => {
    let t = 100_000;
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIMIT, now: () => t,
      getAccessToken: () => 'a-1', refreshToken: async () => 'a-1', isSessionActive: () => true,
      getEpoch: () => 1, getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
      onPlaylist: jest.fn(), onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    const reqId = (c as any).requestHeartPlaylist(72, t - 25_000);
    t += 10_000; // the reading is now 35 s old
    server.drop();
    server.flush();
    const sent = server.receivedOn('request_heart_playlist', server.latest());
    expect(sent[sent.length - 1]).toEqual({ reqId, heartRate: null });
  });

  it('control: a reading 5 s old at request time is re-sent with its rate 10 s later', () => {
    let t = 100_000;
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIMIT, now: () => t,
      getAccessToken: () => 'a-1', refreshToken: async () => 'a-1', isSessionActive: () => true,
      getEpoch: () => 1, getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
      onPlaylist: jest.fn(), onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    const reqId = (c as any).requestHeartPlaylist(72, t - 5_000);
    t += 10_000;
    server.drop();
    server.flush();
    const sent = server.receivedOn('request_heart_playlist', server.latest());
    expect(sent[sent.length - 1]).toEqual({ reqId, heartRate: 72 });
  });

  it('a request with no sample stamp re-sends null', () => {
    const t = 0;
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIMIT, now: () => t,
      getAccessToken: () => 'a-1', refreshToken: async () => 'a-1', isSessionActive: () => true,
      getEpoch: () => 1, getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
      onPlaylist: jest.fn(), onLoggedOut: jest.fn(),
    });
    c.connect();
    server.flush();
    const reqId = c.requestHeartPlaylist(72);
    server.drop();
    server.flush();
    const sent = server.receivedOn('request_heart_playlist', server.latest());
    expect(sent[sent.length - 1]).toEqual({ reqId, heartRate: null });
  });

  it('the reading stamp and the socket clock are one source: both read performance.now()', () => {
    const { monotonicNow: warmClock } = require('../state/warm/warmStore');
    const { monotonicNow: socketClock } = require('../net/serverWait');
    const spy = jest.spyOn(globalThis.performance, 'now');
    for (const v of [1_234.5, 98_765.25]) {
      spy.mockReturnValue(v);
      expect(warmClock()).toBe(v);
      expect(socketClock()).toBe(v);
    }
    spy.mockRestore();
  });
});
