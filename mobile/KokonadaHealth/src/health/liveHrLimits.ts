// RA-62, RA-156 (C-P2-4): how old a heart-rate reading may be and still count as present. One constant,
// read by the warm store's freshness check, the heart press's one-shot (P2) and Body's live number (P7).
//
// DEC-087 (OPEN, partly ruled) owns this value: its freshness limits per field are not ruled yet, so the
// number below is a placeholder that T9 holds for the owner's ruling. Changing it changes only this line.
export const LIVE_HR_MAX_AGE_MS = 30_000;

/** P-03 (placeholder, parameters.md): seconds after the strap's link began before its readings count as `settled`. */
export const STRAP_WARMUP_S = 60;
/** MB-599: a reading of a link younger than that. The sender (`settled`) and the screen ("the strap is settling") ask here. */
export const strapWarming = (r: { at: number; linkedAt: number }): boolean => r.at - r.linkedAt < STRAP_WARMUP_S * 1000;

/**
 * RA-62: the reading when its monotonic stamp is within LIVE_HR_MAX_AGE_MS of `now` (the same clock),
 * otherwise null. It lives here, with the limit, so the warm store imports nothing from src/health.
 */
export function freshLiveHr(s: { liveHr: number | null; liveHrAt: number | null }, now: number): number | null {
  if (s.liveHr == null || s.liveHrAt == null) return null;
  const age = now - s.liveHrAt;
  return age >= 0 && age <= LIVE_HR_MAX_AGE_MS ? s.liveHr : null;
}
