// The Android runtime libraries Gradle links into the app that no npm lock names: what android/app/build.gradle and
// the autolinked packages' android/build.gradle declare. Gradle resolves the transitive closure at build time and the
// machine that writes this file has no Gradle, so this is a CHECKED list: licences.test.ts reads every coordinate the
// shipped build files declare and fails when one is missing here or its literal version differs.
//
// `text` is where the licence text comes from: 'apache' is scripts/licenses/texts/Apache-2.0.txt, the standard
// text; 'react-native' is the LICENSE of the react-native package (React Native and Hermes are one MIT licence of
// Meta); null is a licence whose text is not in the repository, shown as its name alone (never guessed).
// `version: null` is one that Gradle takes from the React Native Gradle plugin or the build's ext block.
// The copyright line of an Android library is left empty: the Maven artifacts are not in the repository to read it from.

const A = (name, version) => ({ name, version, license: 'Apache-2.0', text: 'apache' });

export const ANDROID_LIBRARIES = [
  { name: 'com.facebook.react:react-android', version: '@react-native', license: 'MIT', text: 'react-native' },
  { name: 'com.facebook.react:hermes-android', version: '@react-native', license: 'MIT', text: 'react-native' },
  A('androidx.work:work-runtime-ktx', '2.10.1'),
  A('androidx.biometric:biometric', '1.1.0'),
  A('androidx.appcompat:appcompat', null),
  A('androidx.core:core-ktx', null),
  A('androidx.fragment:fragment', null),
  A('androidx.fragment:fragment-ktx', null),
  A('androidx.legacy:legacy-support-v4', '1.0.0'),
  A('androidx.lifecycle:lifecycle-viewmodel', '2.3.1'),
  A('androidx.lifecycle:lifecycle-viewmodel-ktx', '2.5.1'),
  A('androidx.datastore:datastore-preferences', '1.1.1'),
  A('androidx.transition:transition-ktx', '1.7.0'),
  A('androidx.coordinatorlayout:coordinatorlayout', '1.2.0'),
  A('androidx.swiperefreshlayout:swiperefreshlayout', '1.1.0'),
  A('androidx.health.connect:connect-client', '1.1.0-alpha11'),
  A('com.google.android.material:material', '1.13.0'),
  A('com.google.code.gson:gson', '2.10.1'),
  A('com.polidea.rxandroidble2:rxandroidble', '1.17.2'),
  A('io.reactivex.rxjava2:rxjava', '2.2.17'),
  A('org.jetbrains.kotlin:kotlin-stdlib', null),
  A('org.jetbrains.kotlinx:kotlinx-coroutines-android', '1.7.3'),
  A('com.spotify.android:auth', '2.1.0'),
  // Not open source: a licence this repository holds no text of. The list says so rather than name one.
  { name: 'com.google.android.gms:play-services-auth', version: null, license: 'Google Play services terms (proprietary)', text: null },
  { name: 'spotify-app-remote (libs/spotify-app-remote-release-0.8.0.aar)', version: '0.8.0', license: 'Spotify Developer Terms (proprietary)', text: null },
];

/** Coordinates a shipped build file may declare that are not listed one by one: React Native's own artifact names. */
export const ANDROID_ALIASES = {
  'com.facebook.react:react-native': 'com.facebook.react:react-android',
};

/** Declared by a build file but not an artifact (a Gradle project, a file tree): nothing to list. */
export const ANDROID_NOT_ARTIFACTS = new Set(['jscFlavor']);
