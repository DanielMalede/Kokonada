// Packages that sit in a shipped package's `dependencies` but only run at build time: they are never in the Hermes
// bundle or the APK, so they carry no notice obligation. The licences list follows the production tree and does not
// walk into these (nor into anything only they pull in). Every rule has its reason; a rule that matches nothing in the
// lock fails the licences test, so this list cannot rot.
//
// A rule with `from` applies only to what that package asks for (react-native-bootsplash's whole `dependencies` is its
// build-time CLI: the library itself needs none at runtime).
//
// Over-listing is the safe direction for a notice: a package missing here is listed, never dropped.
export const BUILD_ONLY = [
  { match: /^@babel\/(?!runtime$)/, reason: 'the Babel compiler and its plugins: they run in Metro and Jest; only @babel/runtime (helpers) ships' },
  { match: /^@expo\//, reason: 'react-native-bootsplash\'s config plugin and asset generator: they run at build time' },
  { match: /^(@img\/.*|sharp)$/, reason: 'the image generator of the bootsplash CLI: it runs at build time' },
  { match: /^prettier$/, reason: 'the bootsplash CLI formats the files it writes: it runs at build time' },
  { from: /^react-native-bootsplash$/, match: /.*/, reason: 'react-native-bootsplash asks for its CLI only (commander, fast-glob, node-html-parser, xml-formatter, picocolors, detect-indent): build time' },
  { match: /^@types\//, reason: 'type declarations: erased by the compiler, no code ships' },
  { match: /^@react-native\/(codegen|community-cli-plugin|gradle-plugin)$/, reason: 'React Native\'s build tools (codegen, the CLI plugin, the Gradle plugin)' },
  { match: /^(hermes-compiler|metro-source-map|flow-parser|react-devtools-core|react-refresh|tinyglobby|ws|yargs)$/, reason: 'React Native\'s compiler, source maps, dev tools and dev server: not in a release bundle' },
];
