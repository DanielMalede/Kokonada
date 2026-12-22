const path = require('path');

// Local-library autolinking: treat modules/spotify-remote as an installed native
// dependency without publishing it to npm or copying it into node_modules.
module.exports = {
  // Fonts: the faces in assets/fonts (Heebo, Bellefair) are not linked by `npx react-native-asset` (it would edit the Xcode
  // project; iOS is frozen). android/app/build.gradle stages them into the APK at build time and MainApplication registers the
  // two families (assets/fonts/README.md, src/design/__tests__/androidFonts.test.ts). Each font carries its family's SIL OFL
  // text beside it, OFL-<Family>.txt (src/design/__tests__/fontLicence.test.ts); the licences page is CMP-117.
  assets: ['./assets/fonts'],
  dependencies: {
    '@kokonada/spotify-remote': {
      root: path.join(__dirname, 'modules/spotify-remote'),
    },
  },
};
