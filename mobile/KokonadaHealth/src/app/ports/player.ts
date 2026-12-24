// The player as the v3 store sees it: Spotify App Remote (modules/spotify-remote) behind a port. The phone owns
// the track boundary (socket.md rule 3): every index change arrives with its cause, `null` for a change that is
// not a boundary (start, pause, stop). Tests drive it with a stateful fake; production adapts the native module.
import type { BoundaryCause } from '../../net/wire';

export type BoundaryCauseOrNull = BoundaryCause | null;
/** `positionMs`, `durationMs`: the player's own clock for the current track, when it reports them. */
export type PlayerState = { index: number; playing: boolean; msToTrackEnd: number; count: number; positionMs?: number; durationMs?: number };
/** Whether the player is on its way to a sound: a song is being started; it could not be, or the player says it has none. */
export type PlayerSound = 'ok' | 'loading' | 'stopped';
/** What came of opening the link to the player (MB-478): Spotify's own sign-in is needed, or it is not installed. */
export type PlayerLink = 'connected' | 'needs_sign_in' | 'not_installed' | 'failed';

export interface PlayerPort {
  /** Starts the set's queue from its first track; false when the player refused (no app, not premium). */
  play(uris: string[]): Promise<boolean>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  stop(): Promise<void>;
  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void): () => void;
  /** Tells each change of `PlayerSound` (it starts at 'ok'). Absent: the player cannot tell. */
  watchSound?(cb: (sound: PlayerSound) => void): () => void;
  /**
   * MB-478: opens the link to the player now. Non-interactive never shows anything; interactive (a button the person
   * pressed) may show the player's own one-time sign-in. Absent: the player needs no link.
   */
  connect?(opts: { interactive: boolean }): Promise<PlayerLink>;
  /** RA-7: lets go of the native player (its listener); a disposed adapter plays nothing more. */
  dispose?(): void;
}
