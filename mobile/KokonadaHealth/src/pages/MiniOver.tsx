// The mini player on the body and archive tabs (prototype L560, L563, L577: `${MINI()}${TAB()}` on every screen that sits on the tab bar).
// The player itself is the board's (P2/v3/MiniPlayer.tsx), used as it is: its glass, its place 94 dp above the bottom, 58 high. The tab's
// ScreenFrame takes `miniShown`, so its list fades out and ends over the player; nothing changes when no set plays.
import { useState } from 'react';
import { useApp } from '../app/AppContext';
import { MiniPlayer, miniStands } from './P2/v3/MiniPlayer';
import { miniExtra } from './P2/v3/boardLayout';

export function useMiniShown(): boolean {
  return useApp((s) => miniStands(s.set.phase));
}

/** How much taller than its 58 the mini player is now (large text), for the list that ends over it, and where it tells its height. */
export function useMiniExtra(): [number, (height: number) => void] {
  const [height, setHeight] = useState(0);
  return [miniExtra(height), setHeight];
}

export { MiniPlayer as MiniLayer };
