// MB-891 with the real player, the real adapter and the stateful native fake (resilience B): a start Spotify refused, then the person leaves. The link
// is closed once (after the wait MB-889 keeps for a song that might start late), the store knows why the start was refused, and nothing opens Spotify again or shows its sign-in.
export {};

import { SpotifyRemote } from '@kokonada/spotify-remote';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { spotifyPlayer, LATE_START_MS, type RemoteLike } from '../../../../app/spotifyPlayer';
import { spotifyRemoteAdapter } from '../../../../experience/player/spotifyRemoteAdapter';
import { installSpotifyFake, type SpotifyFake } from '../../../../testing/spotify';

const remote = (): RemoteLike => ({
  playUri: (uri) => SpotifyRemote.playUri(uri),
  pause: () => SpotifyRemote.pause(),
  resume: () => SpotifyRemote.resume(),
  getPlayerState: () => SpotifyRemote.getPlayerState(),
  onPlayerStateChanged: (cb) => SpotifyRemote.onPlayerStateChanged(cb),
  connect: ({ interactive }) => spotifyRemoteAdapter.connect('', { interactive }),
  unlink: () => SpotifyRemote.disconnect(),
  isConnected: () => SpotifyRemote.isConnected(),
  isInstalled: () => SpotifyRemote.isSpotifyInstalled(),
});

let fake: SpotifyFake;
afterEach(() => { jest.useRealTimers(); spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

it.each([
  ['Spotify on the phone is signed out', 'not_logged_in', 'ok', true],
  ['Spotify did not answer the link', 'authorized', 'fail', false],
] as const)('shadow · %s: leaving closes the link once and nothing opens Spotify again', async (_name, account, connect, signIn) => {
  fake = installSpotifyFake({ installed: true, account, connect });
  const player = spotifyPlayer(remote());
  const h = await harness({ player });
  h.s().tapPlate({ x: 0.3, y: -0.4 });
  await h.s().makeSet();
  await flush(6);
  expect(h.s().set.phase).toBe('failed');
  expect(h.s().spotifySignIn === h.s().set.setId).toBe(signIn);
  const asked = fake.calls('connect');
  expect(asked).toBe(1); // the start's own link, and none at the failure (RA-B39)
  jest.useFakeTimers();
  h.s().backToBoard();
  await act(() => jest.advanceTimersByTimeAsync(LATE_START_MS * 2));
  expect(h.s().set.phase).toBe('idle');
  expect(fake.calls('disconnect')).toBe(1);
  expect(fake.calls('connect')).toBe(asked);
  expect(fake.calls('authorize')).toBe(0);
  player.dispose!();
});
