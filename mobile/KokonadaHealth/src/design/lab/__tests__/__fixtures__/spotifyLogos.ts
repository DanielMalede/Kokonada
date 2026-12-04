// The two Spotify Full Logo files as Jest can hold them: sources of each file's own intrinsic size (3432 × 940, checked
// against the files by f10BatchScenes.test.tsx), since Jest's asset stub carries no size and AttributionSlot refuses a
// source that is not the manifest's.
export const spotifyLogosFixture = () => ({
  SPOTIFY_LOGOS: {
    dark: { uri: 'Spotify_Full_Logo_RGB_White.png', width: 3432, height: 940 },
    light: { uri: 'Spotify_Full_Logo_RGB_Black.png', width: 3432, height: 940 },
  },
});
