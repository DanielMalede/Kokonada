// The mini player on the body and archive tabs (prototype L560, L563, L577: `${MINI()}${TAB()}` on every screen that sits on the tab bar).
// The player itself is the board's (P2/v3/MiniPlayer.tsx), used as it is: its glass, its place 94 dp above the bottom, 58 high. What a tab adds
// is the room under its last card, so the mini player never covers it, and nothing when no set plays.
import React from 'react';
import { View } from 'react-native';
import { useApp } from '../app/AppContext';
import { space, tabBarClearance } from '../app/theme/pebble';
import { PEBBLE } from '../design/pg/tokens/pebble.generated';
import { MiniPlayer } from './P2/v3/MiniPlayer';

const M = PEBBLE.layout.miniPlayer;

/** How far the mini player rises over the screen's own bottom room (the tab bar's clearance): its top edge, plus a gap. */
export const MINI_ROOM = Math.max(0, M.bottomDp + M.heightDp + space.s12 - tabBarClearance);

export function useMiniShown(): boolean {
  return useApp((s) => s.set.phase === 'playing');
}

/** The last child of a scrolling tab: an empty strip as high as the mini player's overhang. */
export function MiniRoom() {
  if (!useMiniShown()) return null;
  return <View testID="mini-room" style={{ height: MINI_ROOM }} />;
}

export { MiniPlayer as MiniLayer };
