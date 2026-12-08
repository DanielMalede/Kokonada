import { Linking, Platform } from 'react-native';
import { createSpotifyPlaybackAdapter } from '../spotifyPlaybackAdapter';

// The binding over the app's real playback singletons (playbackServices.ts): the port reads the real stores and its
// item-free store action opens exactly Spotify's Play listing, with no parameter (ruling 111, RA-101).

describe('createSpotifyPlaybackAdapter · bound to playbackServices', () => {
  it('reads the real player status and opens exactly the Play listing', async () => {
    jest.replaceProperty(Platform, 'OS', 'android'); // the product ships on Android (iOS is frozen)
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const { port, dispose } = createSpotifyPlaybackAdapter();
    expect(port.availability()).toBe('disconnected');
    expect(port.nowPlaying()).toBeNull();
    port.openStoreListing();
    await new Promise((r) => setImmediate(r));
    expect(open.mock.calls.map((c) => c[0])).toEqual(['market://details?id=com.spotify.music']);
    dispose();
  });

  it('is noProvider when the account has no Spotify link', () => {
    const { port, dispose } = createSpotifyPlaybackAdapter({ providerLinked: () => false });
    expect(port.availability()).toBe('noProvider');
    dispose();
  });
});
