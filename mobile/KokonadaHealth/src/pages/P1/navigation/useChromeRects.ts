// P1's chrome-rects seam (B1 P1 charter §5 MainTabs: "useChromeRects() is null before layout, republishes
// on change, de-duplicated. A static test pins its imports."; PR-SEAMS). Every page may import it (§0.1),
// so it imports only react and the contract. ChromeHost measures the chrome and provides a
// ChromeRectsSource; B2's P2 reads its quiet-zone slots from it, and modals their strip clearance (§6).
//
// The de-duplication is here, in the reader: a source that publishes equal rects as a new object gives the
// page the object it already holds, so React skips the render.

import { createContext, useContext, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ChromeRects, ChromeRectsSource, Rect } from './contract.ts';

/** Provided by ChromeHost through every screen layout; null with no layout above. */
export const ChromeRectsContext = createContext<ChromeRectsSource | null>(null);

const KEYS = ['avatar', 'navAndStrip', 'notice', 'strip'] as const;

const sameRect = (a: Rect | null, b: Rect | null): boolean =>
  a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

const sameRects = (a: ChromeRects | null, b: ChromeRects | null): boolean =>
  a === b || (a !== null && b !== null && KEYS.every((key) => sameRect(a[key], b[key])));

/** The chrome's rects, or null before the first layout. Throws with no screen layout above (fail closed). */
export function useChromeRects(): ChromeRects | null {
  const source = useContext(ChromeRectsContext);
  if (source === null) throw new Error('useChromeRects was read with no chrome-rects provider above (ChromeHost provides it)');
  const held = useRef<ChromeRects | null>(null);
  const subscribe = useMemo(() => (onChange: () => void) => source.subscribe(onChange), [source]);
  const snapshot = () => {
    const next = source.get();
    if (!sameRects(held.current, next)) held.current = next;
    return held.current;
  };
  return useSyncExternalStore(subscribe, snapshot);
}
