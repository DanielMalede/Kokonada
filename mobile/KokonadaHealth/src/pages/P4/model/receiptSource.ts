// P4's receipt source port and its adapter (B2 P4 charter §2 C-P4-2, fork P4-D A: the queue's codes plus
// setAimsStore; no new route). Page-local because no shared port carries the set: PlaybackPort's NowPlayingView has
// no track id, no queue and no aims. The integrator may lift it into src/app/ports/ later.
//
//   · The adapter takes its sources injected (structural types), so this file imports no singleton and no native
//     module: the composition root passes the orchestrator's getQueueTracks, nowPlayingStore, setAimsStore and the
//     Spotify link-back functions (src/experience/player/spotifyLinkBack.ts).
//   · view() is a cached snapshot, rebuilt only after a source changed, so useSyncExternalStore reads a stable value.
//   · The set is re-read on every setAimsStore change: the conductor loads the queue first and then reports the set
//     (playbackServices onSet -> replace or clear), so a new set or a clear always reaches the page.
//   · The install probe answers true, false or null (not known yet, or the probe failed): LinkBack draws nothing
//     until it is known (MB-070).

import type { OnChange, Unsubscribe } from '../../../app/ports/common.ts';
import type { HealthStatePort } from '../../../app/ports/healthState.ts';
import type { AttributionLogos } from '../../../design/v2/components/AttributionSlot/AttributionSlot.tsx';
import type { ReceiptCover, ReceiptSet, ReceiptTrackInput } from './receiptModel.ts';

export interface ReceiptSourceView {
  readonly set: ReceiptSet | null;
  readonly playingTrackId: string | null;
  readonly cover: ReceiptCover;
  /** Spotify installed: true, false, or null until the probe answers. */
  readonly spotifyInstalled: boolean | null;
}

export interface ReceiptSourcePort {
  view(): ReceiptSourceView;
  subscribe(onChange: OnChange): Unsubscribe;
  /** Re-runs the install probe (on mount and on foreground). */
  probe(): Promise<void>;
  /** OPEN SPOTIFY: the exact item in the app. */
  openItem(uri: string | null): void;
  /** The title's link: the item's own web page (DEC-193). */
  openItemWeb(uri: string | null): void;
  /** GET SPOTIFY FREE: the store listing, beside a linkable item. */
  openStoreListing(uri: string | null): void;
}

/** What the composition root passes P4. The logos are the root's Metro assets (AttributionSlot's manifest files). */
export interface ReceiptPorts {
  readonly source: ReceiptSourcePort;
  readonly healthState: HealthStatePort;
  readonly spotifyLogos: AttributionLogos;
}

interface StoreLike<S> {
  getState(): S;
  subscribe(listener: () => void): () => void;
}

interface QueueTrackLike {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly uri: string | null;
  readonly receipt: { readonly codes?: unknown } | null;
}

interface NowPlayingLike {
  readonly track: { readonly id: string; readonly uri: string | null } | null;
  readonly coverUri: string | null;
  readonly coverTrackUri: string | null;
}

/** spotifyLinkBack.ts: isSpotifyInstalled, foregroundSpotify, openSpotifyWebPage, openSpotifyStoreListing. */
export interface ReceiptSpotifyLinks {
  isInstalled(): Promise<boolean>;
  openItem(uri: string | null): Promise<void>;
  openItemWeb(uri: string | null): Promise<void>;
  openStoreListing(uri: string | null): Promise<void>;
}

export interface ReceiptSourceDeps {
  readonly queue: { getQueueTracks(): readonly QueueTrackLike[] };
  readonly nowPlaying: StoreLike<NowPlayingLike>;
  readonly setAims: StoreLike<{ readonly aims: unknown }>;
  readonly spotify: ReceiptSpotifyLinks;
}

const swallow = (p: Promise<void>): void => {
  p.catch(() => undefined);
};

export function createReceiptSourceAdapter(deps: ReceiptSourceDeps): ReceiptSourcePort & { dispose(): void } {
  const listeners = new Set<OnChange>();
  let installed: boolean | null = null;
  let cached: ReceiptSourceView | null = null;

  const changed = () => {
    cached = null;
    for (const l of [...listeners]) l();
  };

  const build = (): ReceiptSourceView => {
    const list = deps.queue.getQueueTracks();
    const tracks: ReceiptTrackInput[] = list.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      uri: t.uri,
      codes: t.receipt?.codes ?? null,
    }));
    const np = deps.nowPlaying.getState();
    const playing = np.track;
    const cover: ReceiptCover =
      playing && playing.uri !== null && np.coverUri !== null && np.coverTrackUri === playing.uri ? { uri: np.coverUri } : 'none';
    return {
      set: tracks.length > 0 ? { tracks, aims: deps.setAims.getState().aims } : null,
      playingTrackId: playing ? playing.id : null,
      cover,
      spotifyInstalled: installed,
    };
  };

  const offAims = deps.setAims.subscribe(changed);
  const offNowPlaying = deps.nowPlaying.subscribe(changed);

  return {
    view() {
      if (cached === null) cached = build();
      return cached;
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    async probe() {
      let next: boolean | null;
      try {
        next = (await deps.spotify.isInstalled()) === true;
      } catch {
        next = null;
      }
      if (next !== installed) {
        installed = next;
        changed();
      }
    },
    openItem: (uri) => swallow(deps.spotify.openItem(uri)),
    openItemWeb: (uri) => swallow(deps.spotify.openItemWeb(uri)),
    openStoreListing: (uri) => swallow(deps.spotify.openStoreListing(uri)),
    dispose() {
      offAims();
      offNowPlaying();
      listeners.clear();
    },
  };
}

/** A plain fake for tests and the lab: holds a view, records the calls, notifies on update(). */
export function createFakeReceiptSource(initial: ReceiptSourceView): ReceiptSourcePort & {
  update(patch: Partial<ReceiptSourceView>): void;
  readonly calls: Array<[string, string | null]>;
} {
  let current = initial;
  const listeners = new Set<OnChange>();
  const calls: Array<[string, string | null]> = [];
  return {
    calls,
    view: () => current,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    probe: async () => undefined,
    openItem: (uri) => { calls.push(['openItem', uri]); },
    openItemWeb: (uri) => { calls.push(['openItemWeb', uri]); },
    openStoreListing: (uri) => { calls.push(['openStoreListing', uri]); },
    update(patch) {
      current = { ...current, ...patch };
      for (const l of [...listeners]) l();
    },
  };
}
