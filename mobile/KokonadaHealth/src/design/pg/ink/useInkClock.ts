// The ink's clock, a small JS-thread ticker for the blob fallback (no worklets: the model it feeds is plain code). The pebble's
// glide lives on the UI thread in the canvas's scene (InkCanvas `scene`).
// Reduced motion starts no timer at all, so the field is one frame and nothing wakes the JS thread (T-15).
import { useEffect, useRef, useState } from 'react';
import { INK_FRAME_MS } from './inkModel';
import { appActivity, useAppActive, type AppActivity } from './useAppActive';

export type Ticker = { setInterval(fn: () => void, ms: number): unknown; clearInterval(handle: unknown): void; now(): number };
const realTicker: Ticker = { setInterval: (fn, ms) => setInterval(fn, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>), now: () => Date.now() };

/**
 * Milliseconds the field has been running, advancing at the field's 30 fps; 0 and still when frozen. It stops its timer while
 * the app is away (MB-727: a headless task keeps JS timers alive, and a 30 fps setState for a field nobody sees is wasted work)
 * and carries on from where it stopped when the app returns, so the blobs do not jump.
 */
export function useInkClock(frozen: boolean, ticker: Ticker = realTicker, activity: AppActivity = appActivity): number {
  const [t, setT] = useState(0);
  const start = useRef<number | null>(null);
  const ran = useRef(0); // what had run when the timer last stopped
  const active = useAppActive(activity);
  useEffect(() => {
    if (frozen || !active) return undefined;
    start.current = ticker.now() - ran.current;
    const handle = ticker.setInterval(() => setT(ticker.now() - (start.current ?? 0)), INK_FRAME_MS);
    return () => {
      ticker.clearInterval(handle);
      ran.current = ticker.now() - (start.current ?? 0);
    };
  }, [frozen, active, ticker]);
  return frozen ? 0 : t;
}

export type Placement = { cx: number; cy: number; r: number; opacity: number };
