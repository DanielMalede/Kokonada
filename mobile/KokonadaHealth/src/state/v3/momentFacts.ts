// What the moment sheet shows, from what the server's H-05/H-06 answers carry (SH-moment-01, 08, 09). The server sends no
// title, no note and no time zone of the moment, so they are not here; `at` is shown in the phone's own time.
import type { ContextKey, Fit, MomentSummary, Reason, Tap } from '../../net/wire';
import { moodAnchorOf } from './pebbleFace';

/** prototype L1112: the words, the heart rate and the track list of a moment are gone after 30 days. */
export const MOMENT_DETAIL_DAYS = 30;

export type MomentFacts = {
  moodKey: ReturnType<typeof moodAnchorOf> | null; start: Tap[]; end: Tap | null; fit: Fit | null; reasons: Reason[];
  contextKey: ContextKey | null; at: Date; hasPoints: boolean; expired: boolean;
};
export function momentFacts(m: MomentSummary, nowMs: number): MomentFacts {
  const at = new Date(m.createdAt);
  return {
    moodKey: m.taps.length ? moodAnchorOf(m.taps) : null, start: m.taps, end: m.answers.howNow, fit: m.answers.fit, reasons: m.answers.reasons,
    contextKey: m.contextKey, at, hasPoints: m.taps.length > 0, expired: nowMs - at.getTime() >= MOMENT_DETAIL_DAYS * 24 * 3_600_000,
  };
}
