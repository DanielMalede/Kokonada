// A stateful fake PlaybackPort (B2 P3 charter §1, the lab's fakePlaybackPort.ts): synthetic data only (compliance X6,
// CMP-037). It keeps real port semantics: a referentially stable view between changes, subscribers told on every
// change, commands recorded in a log (P3-23) and applied (toggle flips isPlaying, as the command's result would).

import type { MoreLikeThisOutcome, NowPlayingView, PlaybackAvailability, PlaybackPort, UpNextEntry } from '../../../../app/ports/playback.ts';

export const SYNTHETIC_VIEW: NowPlayingView = {
  provider: 'spotify',
  title: 'Synthetic Song',
  artist: 'Lab Artist',
  isPlaying: true,
  restrictions: { next: false, previous: false, toggle: false },
  cover: 'none',
  coverFailed: null,
  position: { ms: 42_000, durationMs: 200_000, positionAt: 0 },
  itemWebUrl: 'https://open.spotify.com/track/synthetic0000000000001',
  foreign: false,
  trackId: 'lab-1',
  endOfSet: false,
};

export const SYNTHETIC_UP_NEXT: readonly UpNextEntry[] = [
  { id: 'lab-1', title: 'Synthetic Song', artist: 'Lab Artist', current: true },
  { id: 'lab-2', title: 'Second Synthetic', artist: 'Lab Artist Two', current: false },
  { id: 'lab-3', title: 'Third Synthetic', artist: 'Lab Artist Three', current: false },
];

export interface FakePlaybackState {
  availability: PlaybackAvailability;
  view: NowPlayingView | null;
  installed: boolean | null;
  upNext: readonly UpNextEntry[];
  moreAvailable: boolean;
  moreOutcome: MoreLikeThisOutcome;
}

export interface FakePlaybackPort extends PlaybackPort {
  readonly log: string[];
  set(patch: Partial<FakePlaybackState>): void;
  patchView(patch: Partial<NowPlayingView>): void;
}

export function createFakePlaybackPort(initial: Partial<FakePlaybackState> = {}): FakePlaybackPort {
  const state: FakePlaybackState = {
    availability: 'ready', view: SYNTHETIC_VIEW, installed: true, upNext: SYNTHETIC_UP_NEXT, moreAvailable: false,
    moreOutcome: { kind: 'started' }, ...initial,
  };
  const listeners = new Set<() => void>();
  const log: string[] = [];
  const notify = () => { for (const l of [...listeners]) l(); };
  const record = (name: string) => () => { log.push(name); };
  return {
    log,
    set(patch) { Object.assign(state, patch); notify(); },
    patchView(patch) { if (state.view) state.view = { ...state.view, ...patch }; notify(); },
    availability: () => state.availability,
    nowPlaying: () => state.view,
    subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
    toggle() {
      log.push('toggle');
      if (state.view) { state.view = { ...state.view, isPlaying: !state.view.isPlaying }; notify(); }
    },
    next: record('next'),
    previous: record('previous'),
    retryCover: record('retryCover'),
    reconnect: record('reconnect'),
    signIn: record('signIn'),
    openStoreListing: record('openStoreListing'),
    openInProvider: record('openInProvider'),
    installed: () => state.installed,
    openItemPage: record('openItemPage'),
    upNext: () => state.upNext,
    jumpTo: (id) => { log.push(`jumpTo ${id}`); },
    openUpNextItem: (id) => { log.push(`openUpNextItem ${id}`); },
    moreLikeThis: {
      get available() { return state.moreAvailable; },
      async request() { log.push('more'); return state.moreOutcome; },
    },
  };
}
