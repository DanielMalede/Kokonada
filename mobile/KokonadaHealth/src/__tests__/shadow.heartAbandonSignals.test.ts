// RA-4 (#340 /ship audit): abandoning a pending heart request without a teardown tells the UI (MB-279's rule),
// so the loader never waits out the 20 s generation timeout. The signal carries no message: the UI shows its
// existing generic copy.
export {};
import { KokonadaSocket } from '../net/socketClient';
import { FakeSocketServer } from '../testing/socket';

jest.spyOn(console, 'log').mockImplementation(() => {});
jest.spyOn(console, 'warn').mockImplementation(() => {});

describe('shadow · RA-4 · an abandoned heart request is never a silent loader', () => {
  it('abandonPendingHeart reports a generation error once; with no heart request pending it reports nothing', () => {
    const onGenerationError = jest.fn();
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: 30_000, now: () => 0,
      getAccessToken: () => 'a-1', refreshToken: async () => 'a-1', isSessionActive: () => true,
      getEpoch: () => 1, getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
      onPlaylist: jest.fn(), onLoggedOut: jest.fn(), onGenerationError,
    });
    c.connect();
    server.flush();
    c.requestHeartPlaylist(72);
    c.abandonPendingHeart();
    expect(onGenerationError).toHaveBeenCalledTimes(1);
    expect(onGenerationError).toHaveBeenCalledWith(); // no message: the UI's own generic copy
    c.abandonPendingHeart();
    c.requestPlaylist();
    c.abandonPendingHeart();
    expect(onGenerationError).toHaveBeenCalledTimes(1);
  });

  // RA-10 (the delta audit at bba0035): a heart request that carries no rate has nothing to protect, so an
  // abandon leaves it pending and silent; its re-send still carries no rate.
  it('RA-10: a heart request with no rate is not abandoned: no error, and the reconnect re-sends it without a rate', () => {
    const onGenerationError = jest.fn();
    const server = new FakeSocketServer({ validTokens: ['a-1'] });
    const c = new KokonadaSocket({
      createSocket: server.createSocket, heartRateMaxAgeMs: 30_000, now: () => 0,
      getAccessToken: () => 'a-1', refreshToken: async () => 'a-1', isSessionActive: () => true,
      getEpoch: () => 1, getEmotionIntent: () => ({ taps: [], textPrompt: '', activity: null }),
      onPlaylist: jest.fn(), onLoggedOut: jest.fn(), onGenerationError,
    });
    c.connect();
    server.flush();
    const reqId = c.requestHeartPlaylist(null);
    c.abandonPendingHeart();
    expect(onGenerationError).not.toHaveBeenCalled();
    server.drop();
    server.flush();
    const sent = server.receivedOn('request_heart_playlist', server.latest());
    expect(sent[sent.length - 1]).toEqual({ reqId, heartRate: null });
  });
});
