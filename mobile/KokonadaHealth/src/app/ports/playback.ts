// The playback port, provider-neutral (B2 P3 charter §2, QA-134; P2 §3 "Provider notice"; PR-SEAMS).
// Two adapters implement it: spotifyPlaybackAdapter.ts and noProviderPlaybackAdapter.ts (P3-L). Only the
// Spotify adapter imports C-P3-1's openSpotifyStoreListingAlone(); a page holds no item-bound link and never
// infers the provider. Types only.
//
// (r3, E-P3-3) moreLikeThis.request() delegates to SessionPort's commit path, so the item-119 gate covers it;
// the page never imports SessionPort, and no adapter emits request_playlist on its own. It resolves an
// outcome P3 can draw (RA-158, TASKS UI-354), so a failed commit never dead-ends on P3.

import type { OnChange, Unsubscribe } from './common.ts';

/**
 * Whether playback can run (P3 brief §1: disconnected, notInstalled, needsSignIn, noProvider). P2 bars
 * commit, heart and Live on anything but `ready` (RA-57); on anything but ready or disconnected it shows the
 * provider notice.
 */
export type PlaybackAvailability = 'ready' | 'connecting' | 'disconnected' | 'notInstalled' | 'needsSignIn' | 'noProvider';

/** (RA-71, RA-98) The cover: a uri, a bounded retry in progress, or none. */
export type CoverView = { readonly uri: string } | 'retrying' | 'none';

export interface NowPlayingView {
  /** (r3 build note) `none` on the no-provider adapter's view; `provider.beta` renders only on Spotify's. */
  readonly provider: 'spotify' | 'none';
  readonly title: string | null;
  readonly artist: string | null;
  readonly isPlaying: boolean;
  /** (P3-F; r3, E-P3-4) A restricted control is not displayed. `toggle` is false until C-P3-5 pins the SDK field. */
  readonly restrictions: { readonly next: boolean; readonly previous: boolean; readonly toggle: boolean };
  readonly cover: CoverView;
  /** (R2, RA-98) The terminal cover failure, or null; retryCover() re-runs the resolver and never resumes playback. */
  readonly coverFailed: { readonly uri: string; readonly reason: string } | null;
  /** (RA-79; C-P3-3) Position and duration in ms, clamped, at the monotonic `positionAt`; null while unknown. */
  readonly position: { readonly ms: number; readonly durationMs: number; readonly positionAt: number } | null;
  /** (DEC-193) The title and cover link. */
  readonly itemWebUrl: string | null;
  /** A track this app did not start: no transport, no metadata, never paused (QA-104). */
  readonly foreign: boolean;
  /** (P3 lane, additive) The set's own id for the item on screen: `Why this music` opens P4.receipt{trackId}. */
  readonly trackId?: string | null;
  /** (P3 lane, additive) The item on screen is the last playable item of the set (P3 §3 end of set). */
  readonly endOfSet?: boolean;
  /** (P3 lane, additive) The set on screen came from Live (P3 §3: a Live arrival is announced once, rate-limited). */
  readonly live?: boolean;
}

/** (P3 lane, additive; RA-77) One Up Next row: only items the provider can link back to are listed. */
export interface UpNextEntry {
  readonly id: string;
  readonly title: string | null;
  readonly artist: string | null;
  /** The item on screen now. */
  readonly current: boolean;
}

export type MoreLikeThisOutcome =
  | { readonly kind: 'started' }
  | { readonly kind: 'failed'; readonly reason: 'offline' | 'generic' | 'withdrawalOwed' | 'timeout' };

export interface PlaybackPort {
  availability(): PlaybackAvailability;
  /** Null when nothing is playing. */
  nowPlaying(): NowPlayingView | null;
  subscribe(onChange: OnChange): Unsubscribe;
  toggle(): void;
  next(): void;
  previous(): void;
  retryCover(): void;
  /** Non-interactive (RA-53); only signIn() passes the one-shot interactive request. */
  reconnect(): void;
  /** The only authorize path. */
  signIn(): void;
  /** (R2, RA-101) Item-free: the notInstalled notice and the no-set EmptyState. The only store action a page calls. */
  openStoreListing(): void;
  /** (DEC-193) Foregrounds the exact item in the provider's app. */
  openInProvider(): void;
  /**
   * (P3 lane, additive) The install probe's answer: true installed, false not installed, null not probed yet.
   * The LinkBack renders only once it is known (MB-070); the adapter re-probes on foreground.
   */
  installed?(): boolean | null;
  /** (P3 lane, additive; DEC-193) The title and cover link: opens `itemWebUrl`, item-bound, no query. */
  openItemPage?(): void;
  /** (P3 lane, additive) The set, in order, for the Up Next sheet; empty when there is none. */
  upNext?(): readonly UpNextEntry[];
  /** (P3 lane, additive) Jump to a playable Up Next row. */
  jumpTo?(id: string): void;
  /** (P3 lane, additive) A row's own LinkBack: the exact item in the provider's app, or the store listing. */
  openUpNextItem?(id: string): void;
  /** (r3, E-P3-3) Offered only while `available` (the adapter's byte-equal intent check, single-flight, RA-78). */
  readonly moreLikeThis: { readonly available: boolean; request(): Promise<MoreLikeThisOutcome> };
}
