// Which surface screen the root is drawing (PebbleRoot provides it), for the parts of a screen that depend on it: the band of
// the pebble (Pebble.tsx) and the masks of a list that ends over the tab bar (ScreenFrame).
import { createContext, useContext } from 'react';
import type { ScreenId } from '../../design/pg/surface/screens';

export const SurfaceScreenContext = createContext<ScreenId | null>(null);

const TABBED: ReadonlySet<ScreenId> = new Set<ScreenId>(['session', 'playing', 'archive', 'body', 'receipt']);
/** The tab bar floats over this screen. */
export function useOverTabBar(): boolean {
  const screen = useContext(SurfaceScreenContext);
  return screen !== null && TABBED.has(screen);
}

/** True while the connection's bar (StatusBarNote) stands at the top of the window: every ScreenFrame then starts at 112. */
export const BannerContext = createContext(false);
