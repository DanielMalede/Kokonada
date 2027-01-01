/**
 * @format
 */

// Polyfill global.crypto.getRandomValues BEFORE anything else — the encrypted MMKV
// backend (src/platform/mmkvBackend.ts) needs a CSPRNG to mint its 256-bit key at
// first launch. Must be the first import so the global is set up before app bootstrap.
import 'react-native-get-random-values';
import { AppRegistry, DevSettings } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// The debug app only: a dev-menu item swaps the root for the field preview, and another for the parity walk (the
// screens beside the prototype, scripts/lab/parity/); three more are for probes of the music. Metro folds this branch
// away with --dev false, so no release bundle holds any of them (scripts/jest/__tests__/devPreviewExcluded,
// parityWalkExcluded and playlistProbeExcluded.test.ts).
let Root = App;
if (__DEV__) {
  Root = require('./src/design/v2/preview/devRoot.tsx').withFieldPreview(App, DevSettings);
  Root = require('./scripts/lab/parity/devRoot.tsx').withParityWalk(Root, DevSettings);
  // MB-661, MB-857: playlist on or off for the next sets; lose the Spotify link.
  require('./src/app/playlistProbe.ts').PROBE_ENTRIES.forEach(([title, press]) => DevSettings.addMenuItem(title, press));
}

AppRegistry.registerComponent(appName, () => Root);
