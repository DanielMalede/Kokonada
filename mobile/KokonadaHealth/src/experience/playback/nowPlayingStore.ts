import { createStore, type StoreApi } from 'zustand/vanilla';
import type { NowPlaying } from './playbackOrchestrator';
import type { CoverStatus } from './coverArtResolver';

// A tiny observable for the current playback state, so the Now Playing screen can
// subscribe (with useEffect cleanup) instead of the orchestrator holding a single
// component-bound callback. Ephemeral, never persisted.
//
// coverUri is DECOUPLED from the track: title/artist/receipt come from our queue, but the
// album cover is resolved from the LIVE App Remote player state (authoritative for what is
// audible) to a local file — so it is set on its own channel (setCover), never by set().
// coverTrackUri is the App Remote track URI that cover was reported with (HX-4 M3): the
// screen shows the cover only while it equals the track on screen.
//
// (C-P3-3) The position is a third channel, from the same PlayerState: position and duration in ms,
// clamped to [0, duration], paired with the track they were reported for, at a monotonic positionAt
// (RA-79). An unknown or invalid report makes it null, never a number. coverStatus and coverFailed carry
// the resolver's bounded retry (RA-71, RA-98).
export interface NowPlayingPosition {
  trackUri: string | null;
  ms: number;
  durationMs: number;
  positionAt: number;
}

export interface NowPlayingState extends NowPlaying {
  coverUri: string | null;
  coverTrackUri: string | null;
  coverStatus: CoverStatus;
  coverFailed: { uri: string; reason: string } | null;
  position: NowPlayingPosition | null;
  set(state: NowPlaying): void;
  setCover(coverUri: string | null, trackUri: string | null): void;
  setCoverStatus(status: CoverStatus, trackUri: string | null, reason?: string): void;
  setPosition(trackUri: string | null, ms: number | undefined, durationMs: number | undefined, at: number): void;
}

export type NowPlayingStore = StoreApi<NowPlayingState>;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function createNowPlayingStore(): NowPlayingStore {
  return createStore<NowPlayingState>((set, get) => ({
    track: null,
    isPlaying: false,
    coverUri: null,
    coverTrackUri: null,
    coverStatus: 'none',
    coverFailed: null,
    position: null,
    // Track/playing come from the orchestrator; the cover and the position are intentionally left
    // untouched here so a pause/resume emit can never blank them.
    set: (state) => set({ track: state.track, isPlaying: state.isPlaying }),
    setCover: (coverUri, trackUri) => set({ coverUri, coverTrackUri: trackUri }),
    setCoverStatus: (status, trackUri, reason) => set({
      coverStatus: status,
      coverFailed: status === 'failed' && trackUri ? { uri: trackUri, reason: reason ?? 'fetchFailed' } : null,
    }),
    setPosition: (trackUri, ms, durationMs, at) => {
      const prev = get().position;
      if (prev && finite(at) && at < prev.positionAt) return; // monotonic: an older report never wins
      if (!finite(ms) || !finite(durationMs) || durationMs <= 0 || !finite(at)) { set({ position: null }); return; }
      set({ position: { trackUri, ms: Math.min(Math.max(ms, 0), durationMs), durationMs, positionAt: at } });
    },
  }));
}

// App-level singleton (mirrors warmStore in state/store).
export const nowPlayingStore = createNowPlayingStore();
