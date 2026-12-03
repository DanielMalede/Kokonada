// The two Spotify Full Logo files AttributionSlot's manifest pins (UI-451: P3-21's attribution bounds on the strip and the
// slot), as Metro's assets, which carry their intrinsic size on the device: white on the dark face, black on the light one.
// F-4 lets the lab reach exactly these two files (scripts/lab/importGraph.mjs). Jest's asset stub has no size, so a lab test
// that renders AttributionSlot mocks this module with sources of the files' own size (__fixtures__/spotifyLogos.ts).

import type { AttributionLogos } from '../../v2/components';

export const SPOTIFY_LOGOS: AttributionLogos = {
  dark: require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_White.png'),
  light: require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png'),
};
