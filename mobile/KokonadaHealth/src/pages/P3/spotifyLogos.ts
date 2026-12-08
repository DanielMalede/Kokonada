// The two Spotify Full Logo files AttributionSlot's manifest pins (compliance X5; manifest.ts holds their SHA-256 and
// geometry): white on the dark face, black on the light one, as Metro assets that carry their intrinsic size on a
// device. Jest's asset stub has no size, so a test that renders the slot mocks this module with sources of the files'
// own size.

import type { AttributionLogos } from '../../design/v2/components/index.ts';

export const SPOTIFY_LOGOS: AttributionLogos = {
  dark: require('../../../assets/brand/spotify/Spotify_Full_Logo_RGB_White.png'),
  light: require('../../../assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png'),
};
