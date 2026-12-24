// The ink's clock, a small JS-thread ticker for the blob fallback (no worklets: the model it feeds is plain code). The pebble's
// glide lives on the UI thread in the canvas's scene (InkCanvas `scene`).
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
