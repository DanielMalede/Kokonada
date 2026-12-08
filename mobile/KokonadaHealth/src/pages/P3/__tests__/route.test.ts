import { ROUTES } from '../route';
import { PlayingScreen } from '../PlayingPage';

// P3's route (charter §1): `P3.playing`, pushed, the now-playing screen (no strip over it, R-P3-1), no regulated copy.

describe('P3 route', () => {
  it('declares P3.playing, pushed, showsNowPlaying, drawn by PlayingScreen, with no regulated keys', () => {
    expect(ROUTES).toEqual([{ name: 'P3.playing', group: 'pushed', component: PlayingScreen, showsNowPlaying: true, regulatedKeys: [] }]);
  });
});
