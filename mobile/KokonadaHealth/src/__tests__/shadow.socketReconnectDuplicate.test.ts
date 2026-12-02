export {};
import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';
// MB-332: the live heart-rate limit, as playbackServices injects it; these re-sends happen within it.
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';
jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});
const intent = () => ({ taps: [], textPrompt: '', activity: null });
describe('shadow · MB-168 · one send per (re)connect', () => {
  it('MB-168: a building retry that fires while the transport is down is sent once, on reconnect', () => {
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const scheduled: Array<() => void> = [];
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS, getAccessToken: () => 'a-1', refreshToken: async () => 'a-1',
      isSessionActive: () => true, getEpoch: () => 4,
      setTimer: (fn) => { scheduled.push(fn); return scheduled.length; }, clearTimer: () => {},
      getEmotionIntent: intent, onPlaylist: jest.fn(), onLoggedOut: jest.fn(),
    });
    c.connect(); server.flush();
    const a = server.latest();
    const reqId = c.requestHeartPlaylist(71, performance.now()) /* RA-3: a reading taken now, on the socket clock */;
    server.send('playlist_building', { reqId }, a); server.deliver();
    expect(scheduled).toHaveLength(1);
    server.drop(); scheduled[0](); server.flush();
    expect(server.sockets).toHaveLength(1);
    expect(server.receivedOn('request_heart_playlist', a)).toEqual([{ reqId, heartRate: 71 }, { reqId, heartRate: 71 }]);
  });
});
