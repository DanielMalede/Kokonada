// The player as the v3 store sees it: Spotify App Remote (modules/spotify-remote) behind a port. The phone owns
// the track boundary (socket.md rule 3): every index change arrives with its cause, `null` for a change that is
// not a boundary (start, pause, stop). Tests drive it with a stateful fake; production adapts the native module.
import type { BoundaryCause } from '../../net/wire';

export type BoundaryCauseOrNull = BoundaryCause | null;
export type PlayerState = { index: number; playing: boolean; msToTrackEnd: number; count: number };

export interface PlayerPort {
  /** Starts the set's queue from its first track; false when the player refused (no app, not premium). */
  play(uris: string[]): Promise<boolean>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  stop(): Promise<void>;
  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void): () => void;
  /** RA-7: lets go of the native player (its listener); a disposed adapter plays nothing more. */
  dispose?(): void;
}
