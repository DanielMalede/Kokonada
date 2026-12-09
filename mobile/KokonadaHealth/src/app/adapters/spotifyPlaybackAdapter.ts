// The Spotify playback adapter (B2 P3 charter §2, QA-134; owner ruling 2026-12-08: Spotify stays the provider and
// the provider can be swapped at any time). It implements the provider-neutral PlaybackPort over the existing v1
// playback graph: the conductor (playbackOrchestrator), its now-playing and player-status stores, the App Remote
// controller, and the Spotify link-back. A page never sees a Spotify type, a URI or an SDK call; another provider
// is another adapter behind the same port.
//
//   · createSpotifyPlaybackCore(deps) is the adapter itself, over injected parts (tested over the real conductor).
//   · createSpotifyPlaybackAdapter(options) binds it to the app's singletons in playbackServices.ts.
//
// Rules it keeps:
//   · (RA-54, CMP-034) it never asks for a set on its own; More like this delegates to SessionPort's commit only
//     (createMoreLikeThis: end of set, byte-equal intent, single flight; r3 E-P3-3);
//   · (H-B2-1, items 117 and 122) it never emits playback_event or track_skipped;
//   · (RA-98) the one pause after a cover failure is its own, through the pure latch (coverFailure.ts);
//   · (RA-77, HX-4) only items the link-back can open are listed, and every link is the exact item, no query.

import { createMoreLikeThis, type MoreLikeThisDeps, type NowPlaying } from '../../experience/playback/playbackOrchestrator.ts';
import type { QueueTrack } from '../../experience/playback/playbackQueue.ts';
import type { NowPlayingStore } from '../../experience/playback/nowPlayingStore.ts';
import type { SetAimsStore } from '../../experience/playback/setAimsStore.ts';
import type { PlayerStatusStore } from '../../experience/player/playerStatusStore.ts';
import type { PlayerUnavailableReason } from '../../experience/player/spotifyController.ts';
import { parseSpotifyContentUri } from '../../experience/player/spotifyContentLink.ts';
import { createCoverPauseLatch } from '../../playback/model/coverFailure.ts';
import type { OnChange, Unsubscribe } from '../ports/common.ts';
import type { CoverView, NowPlayingView, PlaybackAvailability, PlaybackPort, UpNextEntry } from '../ports/playback.ts';

/** The Spotify links, item-bound (spotifyLinkBack.ts). Only this adapter reaches openSpotifyStoreListingAlone(). */
export interface SpotifyLinks {
  isInstalled(): Promise<boolean>;
  openInApp(uri: string): void;
  openWebPage(uri: string): void;
  openStoreForItem(uri: string): void;
  openStoreAlone(): void;
}

/** The conductor's members the adapter drives (PlaybackOrchestrator). */
export interface SpotifyConductor {
  getNowPlaying(): NowPlaying;
  getQueueTracks(): QueueTrack[];
  togglePlayPause(): Promise<void>;
  skipNext(): void;
  skipPrev(): void;
  jumpToId(id: string): void;
}

export interface SpotifyPlaybackDeps {
  nowPlaying: NowPlayingStore;
  playerStatus: PlayerStatusStore;
  player: {
    availabilityReason(): PlayerUnavailableReason | null;
    /** The plain connect (Reconnect). Non-interactive under the v2 policy (RA-53). */
    connect(): Promise<boolean>;
    /** The only authorize path. */
    signIn(): Promise<boolean>;
  };
  orchestrator: SpotifyConductor;
  links: SpotifyLinks;
  /** Re-runs the cover resolver for the same pair; never resumes playback. Absent: Retry is inert. */
  retryCover?: () => void;
  /** Whether the account has Spotify linked; false makes the port noProvider. Absent: linked. */
  providerLinked?: () => boolean | null;
  /** The loaded set's aims (C-P4-2): a non-null liveSource marks a Live set. Absent: never live. */
  setAims?: SetAimsStore;
  /** Calls back when the app returns to the foreground (re-probe the install, MB-070). */
  onForeground?: (cb: () => void) => Unsubscribe;
  /** SessionPort's commit and the cold lane's byte-equal intent check. Absent: More like this is never offered. */
  moreLikeThis?: Pick<MoreLikeThisDeps, 'commit' | 'intentMatches'>;
}

export interface SpotifyPlaybackCore {
  readonly port: PlaybackPort;
  /** Tells subscribers again (an outside fact the port reads changed, e.g. the provider link). */
  refresh(): void;
  dispose(): void;
}

/** Every command is best-effort: a rejected one never escapes into the UI. */
const ignore = (): undefined => undefined;
const NO_RESTRICTIONS = { next: false, previous: false, toggle: false } as const;
const isTrack = (uri: string | null | undefined): uri is string => parseSpotifyContentUri(uri)?.type === 'track';

export function createSpotifyPlaybackCore(deps: SpotifyPlaybackDeps): SpotifyPlaybackCore {
  const listeners = new Set<OnChange>();
  let version = 0;
  let cached: { version: number; view: NowPlayingView | null } | null = null;
  let installed: boolean | null = null;
  let disposed = false;
  const latch = createCoverPauseLatch();

  const notify = () => {
    version += 1;
    for (const l of [...listeners]) l();
  };

  const probe = () => {
    deps.links.isInstalled().then(
      (yes) => {
        if (disposed || installed === yes) return;
        installed = yes;
        notify();
      },
      () => undefined,
    );
  };

  const queue = () => deps.orchestrator.getQueueTracks().filter((t) => isTrack(t.uri));
  const current = (): QueueTrack | null => deps.nowPlaying.getState().track;

  const endOfSet = (): boolean => {
    const t = current();
    if (!t) return false;
    const list = queue();
    const at = list.findIndex((q) => q.id === t.id);
    return at >= 0 && at === list.length - 1;
  };

  const more = createMoreLikeThis({
    commit: deps.moreLikeThis?.commit ?? (async () => ({ kind: 'failed', failure: { source: 'client', kind: 'abandoned' } })),
    endOfSet,
    intentMatches: () => (deps.moreLikeThis ? deps.moreLikeThis.intentMatches() : false),
  });

  const computeView = (): NowPlayingView | null => {
    const s = deps.nowPlaying.getState();
    const track = s.track;
    const remoteUri = s.position?.trackUri ?? null;
    const foreign = remoteUri !== null && (!track || remoteUri !== track.uri);
    if (!track && !foreign) return null;
    if (foreign || !track) {
      return {
        provider: 'spotify', title: null, artist: null, isPlaying: false, restrictions: NO_RESTRICTIONS, cover: 'none',
        coverFailed: null, position: null, itemWebUrl: null, foreign: true, trackId: null, endOfSet: false, live: false,
      };
    }
    const uri = track.uri;
    let cover: CoverView = 'none';
    if (s.coverUri && s.coverTrackUri === uri) cover = { uri: s.coverUri };
    else if (s.coverStatus === 'retrying') cover = 'retrying';
    const position = s.position && s.position.trackUri === uri
      ? { ms: s.position.ms, durationMs: s.position.durationMs, positionAt: s.position.positionAt }
      : null;
    return {
      provider: 'spotify',
      title: track.title,
      artist: track.artist,
      isPlaying: s.isPlaying,
      // (r3, E-P3-4) The SDK's restrictions are not forwarded yet (C-P3-5): nothing is hidden.
      restrictions: NO_RESTRICTIONS,
      cover,
      coverFailed: s.coverFailed && s.coverFailed.uri === uri ? { uri: s.coverFailed.uri, reason: s.coverFailed.reason } : null,
      position,
      itemWebUrl: parseSpotifyContentUri(uri)?.webUrl ?? null,
      foreign: false,
      trackId: track.id,
      endOfSet: endOfSet(),
      live: (deps.setAims?.getState().aims?.liveSource ?? null) !== null,
    };
  };

  // (RA-98) The pause decision runs on every store change, whether or not a page is mounted.
  const decidePause = () => {
    const s = deps.nowPlaying.getState();
    const command = latch.decide({
      failedFor: s.coverFailed?.uri ?? null,
      nowPlayingUri: s.track?.uri ?? null,
      isPlaying: s.isPlaying,
      inQueue: (uri) => queue().some((t) => t.uri === uri),
    });
    if (command) deps.orchestrator.togglePlayPause().catch(ignore);
  };

  const offStore = deps.nowPlaying.subscribe(() => { decidePause(); notify(); });
  const offStatus = deps.playerStatus.subscribe(() => notify());
  const offAims = deps.setAims?.subscribe(() => notify());
  const offForeground = deps.onForeground?.(probe);
  probe();

  const itemUri = (): string | null => {
    const t = current();
    return t && isTrack(t.uri) ? t.uri : null;
  };
  const openItem = (uri: string | null) => {
    if (!uri) return;
    if (installed === false) deps.links.openStoreForItem(uri);
    else deps.links.openInApp(uri);
  };

  const port: PlaybackPort = {
    availability(): PlaybackAvailability {
      if (deps.providerLinked?.() === false) return 'noProvider';
      const status = deps.playerStatus.getState().status;
      if (status === 'connected') return 'ready';
      if (status === 'connecting') return 'connecting';
      const reason = deps.player.availabilityReason();
      if (reason) return reason;
      if (installed === false) return 'notInstalled';
      return 'disconnected';
    },
    nowPlaying() {
      if (!cached || cached.version !== version) cached = { version, view: computeView() };
      return cached.view;
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    toggle: () => { deps.orchestrator.togglePlayPause().catch(ignore); },
    next: () => deps.orchestrator.skipNext(),
    previous: () => deps.orchestrator.skipPrev(),
    retryCover: () => deps.retryCover?.(),
    reconnect: () => { deps.player.connect().catch(ignore); },
    signIn: () => { deps.player.signIn().catch(ignore); },
    openStoreListing: () => deps.links.openStoreAlone(),
    openInProvider: () => openItem(itemUri()),
    installed: () => installed,
    openItemPage: () => {
      const uri = itemUri();
      if (uri) deps.links.openWebPage(uri);
    },
    upNext(): readonly UpNextEntry[] {
      const at = current()?.id ?? null;
      return queue().map((t) => ({ id: t.id, title: t.title, artist: t.artist, current: t.id === at }));
    },
    jumpTo: (id) => deps.orchestrator.jumpToId(id),
    openUpNextItem: (id) => openItem(queue().find((t) => t.id === id)?.uri ?? null),
    moreLikeThis: more,
  };

  return {
    port,
    refresh: notify,
    dispose() {
      disposed = true;
      offStore();
      offStatus();
      offAims?.();
      offForeground?.();
      listeners.clear();
    },
  };
}

export interface SpotifyPlaybackOptions {
  providerLinked?: SpotifyPlaybackDeps['providerLinked'];
  moreLikeThis?: SpotifyPlaybackDeps['moreLikeThis'];
}

/**
 * The adapter bound to the app's playback graph (playbackServices.ts) and the Spotify link-back (spotifyLinkBack.ts).
 * The graph is required here, at bind time, so a page or a test that imports only the port types loads none of it.
 */
export function createSpotifyPlaybackAdapter(options: SpotifyPlaybackOptions = {}): SpotifyPlaybackCore {
  const services = require('../../experience/playback/playbackServices.ts') as typeof import('../../experience/playback/playbackServices.ts');
  const linkBack = require('../../experience/player/spotifyLinkBack.ts') as typeof import('../../experience/player/spotifyLinkBack.ts');
  const { AppState } = require('react-native') as typeof import('react-native');
  const { nowPlayingStore } = require('../../experience/playback/nowPlayingStore.ts') as typeof import('../../experience/playback/nowPlayingStore.ts');
  const { setAimsStore } = require('../../experience/playback/setAimsStore.ts') as typeof import('../../experience/playback/setAimsStore.ts');
  const { playerStatusStore } = require('../../experience/player/playerStatusStore.ts') as typeof import('../../experience/player/playerStatusStore.ts');
  const { connectPlayerIfLinked } = require('../../experience/player/playerBootGate.ts') as typeof import('../../experience/player/playerBootGate.ts');
  const { apiGet } = require('../../net/apiClient.ts') as typeof import('../../net/apiClient.ts');
  return createSpotifyPlaybackCore({
    nowPlaying: nowPlayingStore,
    playerStatus: playerStatusStore,
    player: {
      availabilityReason: () => services.player.availabilityReason(),
      // H2's boot gate for the person's Reconnect too (shadow.healthLane): only on a link the server confirms now.
      connect: () => connectPlayerIfLinked({ fetchIntegrations: () => apiGet('/api/integrations/status'), connect: () => services.player.connect() }),
      signIn: () => services.player.signIn(),
    },
    orchestrator: services.orchestrator,
    links: {
      isInstalled: () => linkBack.isSpotifyInstalled(),
      openInApp: (uri) => { linkBack.foregroundSpotify(uri).catch(ignore); },
      openWebPage: (uri) => { linkBack.openSpotifyWebPage(uri).catch(ignore); },
      openStoreForItem: (uri) => { linkBack.openSpotifyStoreListing(uri).catch(ignore); },
      openStoreAlone: () => { linkBack.openSpotifyStoreListingAlone().catch(ignore); },
    },
    // playbackServices keeps its cover resolver private: Retry stays inert until it exports a retry (see the report).
    retryCover: undefined,
    providerLinked: options.providerLinked,
    setAims: setAimsStore,
    onForeground: (cb) => {
      const sub = AppState.addEventListener('change', (s) => { if (s === 'active') cb(); });
      return () => sub.remove();
    },
    moreLikeThis: options.moreLikeThis,
  });
}
