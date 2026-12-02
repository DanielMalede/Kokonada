// shadow.positionWallClock (#336 /ship resilience audit, RA-6, S3): positionAt is monotonic. A wall clock stepped
// back an hour must not freeze Now Playing's position behind nowPlayingStore's older-report guard. The real
// playbackServices graph. A mutation guard: green while positionAt comes from performance.now, red from Date.now.
// The audit's proposed test 3, as written.
import { SpotifyRemote } from '@kokonada/spotify-remote';

jest.mock('../net/socketFactory', () => {
  const { FakeSocketServer } = jest.requireActual('../testing/socket');
  const mockServer = new FakeSocketServer({ validTokens: ['access-a'] });
  return { createBackendSocket: mockServer.createSocket, mockServer };
});

describe('shadow · RA-6 · the position survives a backward wall-clock step', () => {
  afterAll(() => { require('../experience/playback/playbackServices').player.dispose(); });

  it('a report after Date.now steps back 1 h still lands', () => {
    (SpotifyRemote as any).getTrackImage = jest.fn(async (u: string) => `file:///c/${u}.jpg`);
    require('../experience/playback/playbackServices');
    const { nowPlayingStore } = require('../experience/playback/nowPlayingStore');
    const calls = (SpotifyRemote.onPlayerStateChanged as jest.Mock).mock.calls;
    expect(calls.length).toBeGreaterThan(0); // control: the real controller subscribed
    const emit = calls[calls.length - 1][0];
    const t0 = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(t0);
    try {
      emit({ trackUri: 'spotify:track:a', isPaused: false, positionMs: 10_000, durationMs: 200_000 });
      expect(nowPlayingStore.getState().position?.ms).toBe(10_000);
      clock.mockReturnValue(t0 - 3_600_000);
      emit({ trackUri: 'spotify:track:a', isPaused: false, positionMs: 11_000, durationMs: 200_000 });
      expect(nowPlayingStore.getState().position?.ms).toBe(11_000);
    } finally {
      clock.mockRestore();
    }
  });
});
