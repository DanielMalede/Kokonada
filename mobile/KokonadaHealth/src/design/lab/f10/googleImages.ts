// The pre-approved Google sign-in images (the six files of assets/brand/google; F-4 for B1 lets the lab reach them), as
// Metro's assets, which carry their intrinsic size on the device. Jest's asset stub has none, so a lab test that renders
// H14 mocks this module with sources of the files' own size (__fixtures__/googleImages.ts).

import type { GoogleSignInImages } from '../../v2/components';

export const GOOGLE_IMAGES: GoogleSignInImages = {
  light: require('../../../../assets/brand/google/google_signin_pill_light.png'),
  dark: require('../../../../assets/brand/google/google_signin_pill_dark.png'),
};
