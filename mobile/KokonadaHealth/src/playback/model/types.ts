// The playback model's types (B2 P3 charter §1, the playback seam): what P3, P4 and the strip read. Types only, so
// a page that imports them pulls no runtime code. They re-export the provider-neutral port (QA-134) and add the
// shapes the seam's pure models share.

export type {
  CoverView,
  MoreLikeThisOutcome,
  NowPlayingView,
  PlaybackAvailability,
  PlaybackPort,
  UpNextEntry,
} from '../../app/ports/playback.ts';

/** (RA-79) A position as the page draws it: ms in [0, durationMs], or null while unknown. */
export interface ClockReading {
  readonly ms: number;
  readonly durationMs: number;
}

/** Which link a LinkBack shows (DEC-193): the item in the installed app, the store listing, or nothing yet. */
export type LinkBackKind = 'open' | 'get' | null;
