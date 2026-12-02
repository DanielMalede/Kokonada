// C-P3-3 wiring (B2 P3 charter §3; RA-79, RA-71): the REAL playbackServices graph (SpotifyPlayerController
// -> orchestrator, CoverArtResolver -> nowPlayingStore) driven by a native PlayerState emission. The position
// and duration from that PlayerState reach the store paired with its track, at a monotonic positionAt, and a
// failed cover fetch enters the bounded retry (status `retrying`), never a silent null. Only the native
// module is replaced (the global stub from jest.setup, plus a scripted image bridge).

import { SpotifyRemote } from '@kokonada/spotify-remote';

jest.mock('../../../net/socketFactory', () => {
  const { FakeSocketServer } = jest.requireActual('../../../testing/socket');
  const mockServer = new FakeSocketServer({ validTokens: ['access-a'] });
  return { createBackendSocket: mockServer.createSocket, mockServer };
});

const flush = async () => { for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r)); };

type Emit = (state: { trackUri: string | null; isPaused: boolean; imageUri?: string | null; positionMs?: number; durationMs?: number }) => void;
let emit: Emit;
let nowPlayingStore: typeof import('../nowPlayingStore').nowPlayingStore;
const failing = new Set<string>();

beforeAll(() => {
  (SpotifyRemote as any).getTrackImage = jest.fn(async (imageUri: string) => {
    if (failing.has(imageUri)) throw Object.assign(new Error('fetch failed'), { code: 'IMAGE_FETCH_FAILED' });
    return `file:///cache/${imageUri}.jpg`;
  });
  require('../playbackServices');
  nowPlayingStore = require('../nowPlayingStore').nowPlayingStore;
  const calls = (SpotifyRemote.onPlayerStateChanged as jest.Mock).mock.calls;
  expect(calls.length).toBeGreaterThan(0); // the real controller subscribed — not a vacuous harness
  emit = calls[calls.length - 1][0];
});

afterAll(() => { require('../playbackServices').player.dispose(); });

describe('playbackServices — C-P3-3 wiring', () => {
  it('a PlayerState with position and duration stores them, paired with its track, at a monotonic time', async () => {
    emit({ trackUri: 'spotify:track:aaa', isPaused: false, imageUri: 'spotify:image:aaa', positionMs: 31_000, durationMs: 200_000 });
    const first = nowPlayingStore.getState().position;
    expect(first).toMatchObject({ trackUri: 'spotify:track:aaa', ms: 31_000, durationMs: 200_000 });
    emit({ trackUri: 'spotify:track:aaa', isPaused: false, imageUri: 'spotify:image:aaa', positionMs: 32_000, durationMs: 200_000 });
    const second = nowPlayingStore.getState().position;
    expect(second?.ms).toBe(32_000);
    expect(second!.positionAt).toBeGreaterThanOrEqual(first!.positionAt);
    await flush();
    expect(nowPlayingStore.getState().coverStatus).toBe('resolved');
  });

  it('a legacy PlayerState with no position makes the position unknown, never a stale number', () => {
    emit({ trackUri: 'spotify:track:aaa', isPaused: false, imageUri: 'spotify:image:aaa' });
    expect(nowPlayingStore.getState().position).toBeNull();
  });

  it('a failed cover fetch enters the bounded retry', async () => {
    failing.add('spotify:image:bbb');
    emit({ trackUri: 'spotify:track:bbb', isPaused: false, imageUri: 'spotify:image:bbb', positionMs: 0, durationMs: 1000 });
    await flush();
    expect(nowPlayingStore.getState().coverStatus).toBe('retrying');
    expect(nowPlayingStore.getState().coverUri).toBeNull();
    // A track change cancels the pending retry (no live timer outlives the test).
    emit({ trackUri: null, isPaused: true, imageUri: null });
    expect(nowPlayingStore.getState().coverStatus).toBe('none');
  });
});
