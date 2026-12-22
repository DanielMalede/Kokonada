// The mood plate's taps (prototype A.plate, A.pickm, A.undo, A.clear; token rule T-19): at most MAX_TAPS
// points in the unit circle, the fourth tap evicting the first. Pure functions: they never mutate their input.
import type { Tap } from '../../net/wire';

export const MAX_TAPS = 3;
/** The list alternative removes a point it lands on (prototype A.pickm, 0.02). */
export const TOGGLE_RADIUS = 0.02;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function addTap(taps: readonly Tap[], tap: Tap): Tap[] {
  // RA-13: a tap without real coordinates (an accessibility activation has no locationX) is never a point.
  if (!Number.isFinite(tap.x) || !Number.isFinite(tap.y) || Math.hypot(tap.x, tap.y) > 1) return taps as Tap[];
  const next = taps.slice();
  if (next.length >= MAX_TAPS) next.shift();
  next.push({ x: round3(tap.x), y: round3(tap.y) });
  return next;
}

export function toggleTap(taps: readonly Tap[], tap: Tap): Tap[] {
  const j = taps.findIndex((q) => Math.hypot(q.x - tap.x, q.y - tap.y) < TOGGLE_RADIUS);
  if (j < 0) return addTap(taps, tap);
  return taps.filter((_, i) => i !== j);
}

export function undoTap(taps: readonly Tap[]): Tap[] {
  return taps.slice(0, -1);
}

export function clearTaps(): Tap[] {
  return [];
}

const clamp = (n: number) => Math.max(-1, Math.min(1, n));

/** The wire form of S-01 and H-04: x and y only, each in [-1, 1]. */
export function tapsToWire(taps: readonly Tap[]): Tap[] {
  return taps.map((t) => ({ x: clamp(t.x), y: clamp(t.y) }));
}
