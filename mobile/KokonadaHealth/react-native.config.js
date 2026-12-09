const path = require('path');

// Local-library autolinking: treat modules/spotify-remote as an installed native
// dependency without publishing it to npm or copying it into node_modules.
module.exports = {
  // Fonts: the v2 faces in assets/fonts (Heebo, Bellefair). They are linked into the APK on test/v2-full only,
  // Android only, under the compliance ruling of 2026-12-09 (CMP-117 re-verify), by the Gradle copy step
  // copyKokonadaFonts in android/app/build.gradle, never by `npx react-native-asset` (it edits the Xcode project and
  // Info.plist; iOS is frozen). main still needs a fresh CMP-117 G5/G12 with P14 in navigation. Each font carries its
  // family's SIL OFL text beside it, OFL-<Family>.txt (src/design/__tests__/fontLicence.test.ts); see
  // assets/fonts/README.md and scripts/fonts/assertApkFonts.mjs.
  assets: ['./assets/fonts'],
  dependencies: {
    '@kokonada/spotify-remote': {
      root: path.join(__dirname, 'modules/spotify-remote'),
    },
  },
};
