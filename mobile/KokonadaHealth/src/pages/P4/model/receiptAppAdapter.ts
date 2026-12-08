// The app's receipt source (P4 charter §2 C-P4-2, fork P4-D A): the conductor's queue (its per-track receipt codes),
// the set's aims (setAimsStore, memory only), the playing track and its cover (nowPlayingStore), and the Spotify
// link-back (spotifyLinkBack.ts). Only the composition root (P1's AppRoot) calls this; the page itself reads the
// port it is given. One source per app: dispose() it on teardown.

import { orchestrator } from '../../../experience/playback/playbackServices';
import { nowPlayingStore } from '../../../experience/playback/nowPlayingStore';
import { setAimsStore } from '../../../experience/playback/setAimsStore';
import {
  foregroundSpotify,
  isSpotifyInstalled,
  openSpotifyStoreListing,
  openSpotifyWebPage,
} from '../../../experience/player/spotifyLinkBack';
import { createReceiptSourceAdapter } from './receiptSource.ts';

export function createReceiptAppSource() {
  return createReceiptSourceAdapter({
    queue: { getQueueTracks: () => orchestrator.getQueueTracks() },
    nowPlaying: nowPlayingStore,
    setAims: setAimsStore,
    spotify: {
      isInstalled: isSpotifyInstalled,
      openItem: foregroundSpotify,
      openItemWeb: openSpotifyWebPage,
      openStoreListing: openSpotifyStoreListing,
    },
  });
}
