// P3's route entry (charter §1): `P3.playing`, in the pushed group, the now-playing screen itself, so no strip shows
// over it (showsNowPlaying, R-P3-1). P3 has no regulated copy, so its regulatedKeys derive from copy/keys.ts empty.
// The screen reads its PlaybackPort from P3PlaybackProvider, which the composition root binds.

import type { PageRoute } from '../P1/navigation/contract.ts';
import { REGULATED_KEYS } from './copy/keys.ts';
import { PlayingScreen } from './PlayingPage.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P3.playing': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P3.playing', group: 'pushed', component: PlayingScreen, showsNowPlaying: true, regulatedKeys: REGULATED_KEYS },
];
