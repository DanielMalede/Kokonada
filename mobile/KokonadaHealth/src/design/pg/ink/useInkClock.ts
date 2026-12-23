// The ink's clock and the pebble's glide, as small JS-thread tickers (no worklets: the model they feed is plain code).
// Reduced motion starts no timer at all, so the field is one frame and nothing wakes the JS thread (T-15).
import { useEffect, useRef, useState } from 'react';
import { INK_FRAME_MS } from './inkModel';

export type Ticker = { setInterval(fn: () => void, ms: number): unknown; clearInterval(handle: unknown): void; now(): number };
const realTicker: Ticker = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>), now: () => Date.now() };

/** Milliseconds since mount, advancing at the field's 30 fps; 0 and still when frozen. */
export function useInkClock(frozen: boolean, ticker: Ticker = realTicker): number {
  const [t, setT] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (frozen) return undefined;
    start.current = ticker.now();
    const handle = ticker.setInterval(() => setT(ticker.now() - (start.current ?? 0)), INK_FRAME_MS);
    return () => ticker.clearInterval(handle);
  }, [frozen, ticker]);
  return frozen ? 0 : t;
}

export type Placement = { cx: number; cy: number; r: number; opacity: number };

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2); // ease-in-out

/** The pebble's placement, gliding from the last one to `target` over `durationMs` (0: it jumps). */
export function usePebbleGlide(target: Placement, durationMs: number, ticker: Ticker = realTicker): Placement {
  const [shown, setShown] = useState<Placement>(target);
  const from = useRef<Placement>(target);
  const current = useRef<Placement>(target);
  current.current = shown;
  useEffect(() => {
    if (durationMs === 0) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    from.current = current.current;
    const begun = ticker.now();
    const handle = ticker.setInterval(() => {
      const k = Math.min(1, (ticker.now() - begun) / durationMs);
      const e = ease(k);
      const a = from.current;
      setShown({ cx: a.cx + (target.cx - a.cx) * e, cy: a.cy + (target.cy - a.cy) * e, r: a.r + (target.r - a.r) * e, opacity: a.opacity + (target.opacity - a.opacity) * e });
      if (k >= 1) ticker.clearInterval(handle);
    }, INK_FRAME_MS);
    return () => ticker.clearInterval(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new target restarts the glide; the object identity is not the key
  }, [target.cx, target.cy, target.r, target.opacity, durationMs, ticker]);
  return shown;
}
