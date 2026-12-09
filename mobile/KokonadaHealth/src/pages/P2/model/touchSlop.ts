// A touch on the plate is a tap only while it stays inside the platform's touch slop (test build E2E #87 on P10, the same
// shared PlateTouch on P2): PlateTouch places a drag at its release, so a swipe over the plate that does not scroll anything
// placed a point. The page watches the touches without ever taking one, and drops the placement after a travelled touch.

export const TOUCH_SLOP = 8;

export interface TouchPoint {
  readonly x: number;
  readonly y: number;
}

/** Whether a touch has travelled farther than the slop. A point that is not a number is no tap. */
export function exceedsSlop(from: TouchPoint, to: TouchPoint): boolean {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return !(d <= TOUCH_SLOP);
}
