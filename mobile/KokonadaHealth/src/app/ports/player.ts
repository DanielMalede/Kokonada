// The player as the v3 store sees it: Spotify App Remote (modules/spotify-remote) behind a port. The phone owns
// the track boundary (socket.md rule 3): every index change arrives with its cause, `null` for a change that is
// not a boundary (start, pause, stop). Tests drive it with a stateful fake; production adapts the native module.
import type { BoundaryCause } from '../../net/wire';
import type { PauseCause } from '../../native';

export type BoundaryCauseOrNull = BoundaryCause | null;
/** `positionMs`, `durationMs`: the player's own clock for the current track, when it reports them. */
export type PlayerState = { index: number; playing: boolean; msToTrackEnd: number; count: number; positionMs?: number; durationMs?: number };
/**
 * Whether the player is on its way to a sound: a song is being started; it could not be, or the player says it has none; the
 * Spotify app was closed and the sound ended with it (MB-596); Spotify plays, and not from this phone (MB-597).
 */
export type PlayerSound = 'ok' | 'loading' | 'stopped' | 'closed' | 'elsewhere';
/** What came of opening the link to the player (MB-478): Spotify's own sign-in is needed, or it is not installed. */
export type PlayerLink = 'connected' | 'needs_sign_in' | 'not_installed' | 'failed';

/** RA-B19: the `code` of a pause or a resume the player took and did not answer in time: it may still happen. */
export type NoAnswer = 'NO_ANSWER';

export interface PlayerPort {
  /**
   * Starts the set's queue from its first track; false when the player refused (no app, not premium). `contextUri`: the
   * playlist that holds the same tracks in the same order; the player may play that instead, and goes song by song without it.
   */
  play(uris: string[], opts?: { contextUri?: string | null }): Promise<boolean>;
  /**
   * Replaces the songs from place `fromIndex` to the end while the set plays. The current song, one being started and the
   * songs before them never change. Answers the first place that was replaced; null: no set plays, or it has no such place.
   */
  replaceTail?(fromIndex: number, uris: string[]): Promise<number | null>;
  /** Reads where the player is now and tells it as a change (the app was away and may have missed some). */
  look?(): Promise<void>;
  /**
   * MB-754: whether the set's music plays now, asked of the player itself after a time nothing was told; a yes is told as a
   * change too. False: paused, closed, or it plays something that is not the set's (a stop after that leaves that music
   * alone). Null: there was no answer. Absent: the player tells every change.
   */
  playsNow?(): Promise<boolean | null>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  /** Ends the set. Rejects when a song of it may still be playing: Spotify was asked to pause twice and did not (MB-498). */
  stop(): Promise<void>;
  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void): () => void;
  /** Tells each change of `PlayerSound` (it starts at 'ok'). Absent: the player cannot tell. */
  watchSound?(cb: (sound: PlayerSound) => void): () => void;
  /** MB-849: the last song ended and Spotify, asked twice to pause, did not: it may play on. */
  watchPlaysOn?(cb: () => void): () => void;
  /**
   * MB-478: opens the link to the player now. Non-interactive never shows anything; interactive (a button the person
   * pressed) may show the player's own one-time sign-in. Absent: the player needs no link.
   */
  connect?(opts: { interactive: boolean }): Promise<PlayerLink>;
  /**
   * MB-891: why the link of the last start was refused, there before play() answers false. Null: it had its link, no start was made,
   * or a new one began. It opens nothing and asks nothing.
   */
  startRefusal?(): Exclude<PlayerLink, 'connected'> | null;
  /** MB-896: lets go of a link that was opened for no set, or for one that was left before it played. A set that plays keeps it. `now`: the app went
   *  behind another one (MB-1012): the late start of a song asked for in vain is not waited for, as a sleeping app's timers stand still. */
  release?(opts?: { now?: boolean }): void;
  /** RA-6: pauses the player if it plays one of these songs, and no set is on or on its way here. Any other music is left alone.
   *  `still` is asked again right before the pause, as opening the link can take long; false: it was not wanted any more (RA-12). */
  quiet?(uris: string[], still: () => boolean): Promise<boolean>;
  /** Moves the music from another device to this phone; false when it could not be moved. */
  playHere?(): Promise<boolean>;
  /** MB-595: what stopped the music `agoMs` ago, as far as the phone tells; null: not known. */
  pauseCause?(agoMs: number): Promise<PauseCause | null>;
  /** Tells Spotify's own word on Premium (a chosen song plays in full) when it is read; null: Spotify did not say. */
  watchOnDemand?(cb: (canPlay: boolean | null) => void): () => void;
  /** Reads that word again now, over an open link only (it opens none). */
  askOnDemand?(): void;
  /** RA-7: lets go of the native player (its listener); a disposed adapter plays nothing more. */
  dispose?(): void;
}
