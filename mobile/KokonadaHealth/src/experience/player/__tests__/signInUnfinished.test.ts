// MB-891: the person presses, Spotify's sign-in opens and is left unfinished. The port must answer that the sign-in is still needed, not that the link
// failed: the store's own line for it ('play.wake.signIn') is said for that answer only. The real adapter and the real player over the stateful
// native fake.
export {};

import { SpotifyRemote } from '@kokonada/spotify-remote';
import { installSpotifyFake, type SpotifyFake } from '../../../testing/spotify';
import { spotifyPlayer, type RemoteLike } from '../../../app/spotifyPlayer';
import { spotifyRemoteAdapter } from '../spotifyRemoteAdapter';

const remote: RemoteLike = {
  playUri: (uri) => SpotifyRemote.playUri(uri),
  pause: () => SpotifyRemote.pause(),
  resume: () => SpotifyRemote.resume(),
  onPlayerStateChanged: (cb) => SpotifyRemote.onPlayerStateChanged(cb),
  connect: ({ interactive }) => spotifyRemoteAdapter.connect('', { interactive }),
  isConnected: () => SpotifyRemote.isConnected(),
  isInstalled: () => SpotifyRemote.isSpotifyInstalled(),
};

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: true, account: 'not_logged_in', authorize: 'cancel' }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

it('a signed-out Spotify: a silent connect opens nothing and says the sign-in is needed', async () => {
  const player = spotifyPlayer(remote);
  await expect(player.connect!({ interactive: false })).resolves.toBe('needs_sign_in');
  expect(fake.calls('authorize')).toBe(0);
  player.dispose!();
});

it('the pressed sign-in left unfinished still says the sign-in is needed, not that Spotify did not answer', async () => {
  const player = spotifyPlayer(remote);
  await expect(player.connect!({ interactive: true })).resolves.toBe('needs_sign_in');
  expect(fake.calls('authorize')).toBe(1); // MB-898: one press, one sign-in screen
  player.dispose!();
});
