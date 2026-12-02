// shadow.pushedSetHeld (B2 P3 charter §3 C-P3-2, RA-54; CMP-034, QA-104 (S11-1), QA-175): a pushed set the
// conductor may not play touches nothing. "Load but do not play" would replace the queue under the audible
// track; the next PlayerState would read it as foreign and the no-context reclaim would play the pushed
// set's next track. Real orchestrator and controller over a counting remote. The resilience brief's proposed
// test (G1 B2 P3, round 1, §5), unchanged but for the import paths and the typed deps.
export {};

import { PlaybackOrchestrator } from '../playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../playbackQueue';
import { SpotifyPlayerController, type SpotifyRemoteLike } from '../../player/spotifyController';

const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

function build() {
  const played: string[] = [];
  const remote: SpotifyRemoteLike = {
    connect: async () => {}, disconnect: async () => {}, isConnectedAsync: async () => true,
    playUri: async (uri: string) => { played.push(uri); },
    pause: async () => {}, resume: async () => {},
    addListener: () => {}, removeAllListeners: () => {},
  };
  const orchestrator = new PlaybackOrchestrator({
    player: new SpotifyPlayerController({ remote, getToken: async () => 'ready' }),
    socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
    queue: new PlaybackQueue(),
    scheduler: { schedule: () => 1, cancel: () => {} },
    acceptPushed: () => false,
    autoContinue: () => false,
  });
  return { orchestrator, played };
}

describe('shadow · RA-54 · a refused push leaves the set that is playing exactly as it was', () => {
  it('no play, same queue, same track, still playing; later ticks of the audible track change nothing', async () => {
    const w = build();
    await w.orchestrator.handlePlaylist({ trigger: 'emotion', reqId: 3, tracks: [T('m1'), T('m2')] });
    w.orchestrator.syncToRemote('spotify:track:m1', false, 1_000, 200_000);
    expect(w.played).toEqual(['spotify:track:m1']); // control

    await w.orchestrator.handlePlaylist({ trigger: 'biometric', reqId: 3, tracks: [T('b1'), T('b2'), T('b3')] });
    w.orchestrator.syncToRemote('spotify:track:m1', false, 31_000, 200_000);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 61_000, 200_000);
    await settle();

    expect(w.played).toEqual(['spotify:track:m1']);
    expect(w.orchestrator.getQueueTracks().map((t) => t.id)).toEqual(['m1', 'm2']);
    expect(w.orchestrator.getNowPlaying().track?.id).toBe('m1');
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(true);
  });
});
