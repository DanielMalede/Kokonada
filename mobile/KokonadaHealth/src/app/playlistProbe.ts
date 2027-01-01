// Entries for React Native's own developer menu: how the next sets are played (MB-661), and a Spotify link that goes in the middle
// of a song (MB-857). index.js adds them under __DEV__ only, so no release bundle holds this file
// (scripts/jest/__tests__/playlistProbeExcluded.test.ts). The app itself shows nothing of it.
import { DeviceEventEmitter } from 'react-native';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { labSetAsPlaylist } from './flags';

const playlist = (word: 'on' | 'off') => [`Kokonada: playlist ${word}`, () => {
  labSetAsPlaylist(word === 'on');
  if (__DEV__) console.log(`[koko-set] playlist=${word} (from the next set)`);
}] as const;

/** Nobody can make Spotify itself end a link, so it is ended from here and told in the module's words. Spotify plays on. */
const loseLink = () => { void SpotifyRemote.disconnect().then(() => { DeviceEventEmitter.emit('remoteDisconnected'); }, () => undefined); };

export const PROBE_ENTRIES: ReadonlyArray<readonly [title: string, press: () => void]> = [
  playlist('on'), playlist('off'), ['Kokonada: lose the Spotify link', loseLink],
];
