// MB-661: the probe's switch, two entries for React Native's own developer menu. index.js adds them under __DEV__ only, so no
// release bundle holds this file (scripts/jest/__tests__/playlistProbeExcluded.test.ts). The app itself shows nothing of it.
import { labSetAsPlaylist } from './flags';

export const PLAYLIST_ENTRIES: ReadonlyArray<readonly [title: string, press: () => void]> = ([['on', true], ['off', false]] as const).map(([word, on]) => [
  `Kokonada: playlist ${word}`,
  () => {
    labSetAsPlaylist(on);
    if (__DEV__) console.log(`[koko-set] playlist=${word} (from the next set)`);
  },
]);
