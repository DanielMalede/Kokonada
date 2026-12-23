// The plain heart-rate reading of the board's pill and the Body screen (prototype L521, L548-L556; orchestrator ruling 3
// of 2026-12-23). Display only: nothing here may reach the pebble, a motion, a request, the generation or a log
// (src/__tests__/bodyReadingDisplayOnly.test.ts pins who may read it). Null without the consent or without a source.
//
// What the server does not send (H-26): the heart rate itself, its confidence and the comparison with the personal
// baseline. The number therefore exists only while this phone's own live lane has a fresh one; the confidence follows
// the prototype's rule by age (L554); the baseline line is null.
import type { HrSource } from '../../net/wire';
import type { AppState } from './appStore';

const MIN = 60_000;
const HOUR = 60 * MIN;
export type ReadingAge = 'live' | 'min' | 'hours' | 'old';
export type BodyReading = {
  bpm: number | null; age: ReadingAge; ageN: number; source: HrSource; confidence: 'medium' | 'low'; baseline: null;
};
export type LiveHr = { bpm: number; at: number };
/** RA-62: the same limit as the health lane's (src/health/liveHrLimits.ts LIVE_HR_MAX_AGE_MS). */
export const LIVE_FRESH_MS = 30_000;

export function bodyReading(s: Pick<AppState, 'grantId' | 'withdrawPending' | 'liveHr' | 'pulse'>, nowMs: number): BodyReading | null {
  if (!s.grantId || s.withdrawPending) return null;
  const live = s.liveHr;
  if (live && nowMs - live.at >= 0 && nowMs - live.at <= LIVE_FRESH_MS) {
    return { bpm: live.bpm, age: 'live', ageN: 0, source: 'ble_strap', confidence: 'medium', baseline: null };
  }
  const b = s.pulse.data?.body;
  if (!b?.source || !b.sampleAt) return null;
  const at = Date.parse(b.sampleAt);
  if (!Number.isFinite(at)) return null;
  const ms = Math.max(0, nowMs - at);
  const [age, ageN]: [ReadingAge, number] = ms >= 24 * HOUR ? ['old', Math.floor(ms / (24 * HOUR))]
    : ms >= HOUR ? ['hours', Math.floor(ms / HOUR)] : ms >= MIN ? ['min', Math.floor(ms / MIN)] : ['live', 0];
  return { bpm: null, age, ageN, source: b.source, confidence: age === 'hours' || age === 'old' ? 'low' : 'medium', baseline: null };
}
