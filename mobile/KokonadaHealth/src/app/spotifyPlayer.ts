// The PlayerPort over Spotify App Remote (modules/spotify-remote). App Remote plays one URI at a time, so the set's
// queue lives here. The phone owns the track boundary (socket.md rule 3): when Spotify reports a track other than
// the one this adapter started, the current track ended on its own (Spotify auto-played past it) — a natural
// boundary — and the adapter starts the next one. Its own playUri calls are expected, never boundaries.
import type { PlayerPort, PlayerState, BoundaryCauseOrNull } from './ports/player';

export type RemoteState = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

export interface RemoteLike {
  playUri(uri: string): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  onPlayerStateChanged(cb: (s: RemoteState) => void): () => void;
}

export function spotifyPlayer(remote: RemoteLike): PlayerPort {
  let uris: string[] = [];
  let index = -1;
  let playing = false;
  let msToTrackEnd = 0;
  /** The URI this adapter last asked for; a report of it is never a boundary. */
  let expected: string | null = null;
  const subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();

  const emit = (cause: BoundaryCauseOrNull) => {
    const s: PlayerState = { index, playing, msToTrackEnd, count: uris.length };
    subs.forEach((cb) => cb(s, cause));
  };

  /** RA-7: SpotifyRemote is one module for the whole app; an adapter left behind by a rebuilt store must not act. */
  let disposed = false;

  const start = async (i: number): Promise<boolean> => {
    if (disposed) return false;
    index = i;
    if (i >= uris.length) {
      expected = null;
      playing = false;
      await remote.pause().catch(() => undefined);
      return true;
    }
    expected = uris[i];
    try {
      await remote.playUri(uris[i]);
      playing = true;
      return true;
    } catch {
      playing = false;
      return false;
    }
  };

  const unsubscribe = remote.onPlayerStateChanged((st) => {
    if (disposed) return;
    if (typeof st.positionMs === 'number' && typeof st.durationMs === 'number') msToTrackEnd = Math.max(0, st.durationMs - st.positionMs);
    if (index < 0 || index >= uris.length) return;
    if (expected && st.trackUri && st.trackUri !== expected && !uris.includes(st.trackUri)) {
      // Spotify moved past our track by itself (to a track outside the set): a natural boundary. A late report of
      // a track of the set itself (the one just left) is not one.
      void start(index + 1).then(() => emit('natural'));
      return;
    }
    if (st.trackUri === expected) {
      // Every report of the current track: play state and the time left (steer_set's msToTrackEnd) stay fresh.
      playing = !st.isPaused;
      emit(null);
    }
  });

  return {
    async play(list) {
      if (disposed) return false;
      uris = list.slice();
      const ok = await start(0);
      if (!ok) { uris = []; index = -1; return false; }
      emit(null);
      return true;
    },
    async pause() { await remote.pause(); playing = false; emit(null); },
    async resume() { await remote.resume(); playing = true; emit(null); },
    async next() {
      if (index < 0 || index >= uris.length) return;
      await start(index + 1);
      emit('skip');
    },
    async previous() {
      if (index <= 0) return;
      await start(index - 1);
      emit('previous');
    },
    async stop() {
      expected = null;
      await remote.pause().catch(() => undefined);
      uris = []; index = -1; playing = false;
      emit(null);
    },
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      subs.clear();
      uris = []; index = -1; expected = null; playing = false;
    },
  };
}
