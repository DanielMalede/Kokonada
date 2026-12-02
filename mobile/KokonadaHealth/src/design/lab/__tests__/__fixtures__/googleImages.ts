// The Google sign-in images as Jest can hold them: sources of each file's own intrinsic size (the 1x PNGs are 180 × 40,
// checked against the files by f10Scenes.test.tsx), since Jest's asset stub carries no size and the component refuses a
// source without one.
export const googleImagesFixture = () => ({
  GOOGLE_IMAGES: {
    light: { uri: 'google_signin_pill_light.png', width: 180, height: 40 },
    dark: { uri: 'google_signin_pill_dark.png', width: 180, height: 40 },
  },
});
