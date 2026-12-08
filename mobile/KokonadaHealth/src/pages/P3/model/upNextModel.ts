// The Up Next sheet's model (P3 spec §3): the now-playing row pinned above the rows that follow it (CA-B2-19), the
// rows inert while the player is not ready, the disconnected notice at the top. Pure.

import type { PlaybackAvailability, UpNextEntry } from '../../../playback/model/types.ts';

export interface UpNextModel {
  readonly current: UpNextEntry | null;
  readonly rows: readonly UpNextEntry[];
  /** Rows are not pressable; their links still work. */
  readonly inert: boolean;
  readonly disconnected: boolean;
}

export function upNextModel(entries: readonly UpNextEntry[], availability: PlaybackAvailability): UpNextModel {
  const at = entries.findIndex((e) => e.current);
  return {
    current: at >= 0 ? entries[at] : null,
    rows: entries.slice(at + 1),
    inert: availability !== 'ready',
    disconnected: availability === 'disconnected',
  };
}
