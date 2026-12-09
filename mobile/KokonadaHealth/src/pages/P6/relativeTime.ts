// "Last signal {time}" (B3 P6 spec §8; designer B3 ALIVE, live relative time). A page-local formatter: the whole minutes
// since a reading, from an age in ms; the words are the test build's existing draft key `body.age` (en and he both word
// it, with "just now" at 0), so no wording lives here and no new key is owed. The clock is the caller's (a monotonic one,
// as the strap's lastSignalAt is). Pure.

export interface RelativeAgo {
  readonly key: 'body.age';
  readonly minutes: number;
}

/** How often a shown time is re-read: twice a minute, so the minute it names is never a whole one stale. */
export const RELATIVE_TICK_MS = 30_000;

/** An age in ms to whole minutes. A negative or non-finite age (a clock that ran backwards) reads as 0, just now. */
export function relativeAgo(ageMs: number): RelativeAgo {
  const minutes = Number.isFinite(ageMs) && ageMs > 0 ? Math.floor(ageMs / 60_000) : 0;
  return { key: 'body.age', minutes };
}
