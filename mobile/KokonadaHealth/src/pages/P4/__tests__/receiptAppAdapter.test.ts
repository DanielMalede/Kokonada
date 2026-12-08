// The app wiring of P4's receipt source: the real orchestrator's queue, the real nowPlayingStore and setAimsStore
// singletons, and the Spotify link-back functions. The orchestrator module and the link-back module are replaced
// here only because they construct native clients at import; the stores are the real singletons.

const mockTracks: unknown[] = [];
jest.mock('../../../experience/playback/playbackServices', () => ({
  orchestrator: { getQueueTracks: () => mockTracks },
}));
jest.mock('../../../experience/player/spotifyLinkBack', () => ({
  isSpotifyInstalled: jest.fn(async () => true),
  foregroundSpotify: jest.fn(async () => undefined),
  openSpotifyWebPage: jest.fn(async () => undefined),
  openSpotifyStoreListing: jest.fn(async () => undefined),
}));

import { setAimsStore } from '../../../experience/playback/setAimsStore.ts';
import { createReceiptAppSource } from '../model/receiptAppAdapter.ts';

const mockLinks = jest.requireMock('../../../experience/player/spotifyLinkBack') as Record<string, jest.Mock>;

describe('createReceiptAppSource', () => {
  afterEach(() => setAimsStore.getState().clear());

  it('reads the conductor queue and the set aims singleton', () => {
    const source = createReceiptAppSource();
    mockTracks.splice(0, mockTracks.length, { id: 't1', title: 'One', artist: 'A', uri: 'spotify:track:a', receipt: null });
    setAimsStore.getState().replace({ shapedByReadings: false, energyCeiling: 0.5 });
    expect(source.view().set?.tracks.map((t) => t.id)).toEqual(['t1']);
    expect(source.view().set?.aims).toMatchObject({ energyCeiling: 0.5 });
    source.dispose();
  });

  it('binds the probe and the three links to the Spotify link-back functions', async () => {
    const source = createReceiptAppSource();
    await source.probe();
    expect(source.view().spotifyInstalled).toBe(true);
    source.openItem('spotify:track:a');
    source.openItemWeb('spotify:track:a');
    source.openStoreListing('spotify:track:a');
    expect(mockLinks.foregroundSpotify).toHaveBeenCalledWith('spotify:track:a');
    expect(mockLinks.openSpotifyWebPage).toHaveBeenCalledWith('spotify:track:a');
    expect(mockLinks.openSpotifyStoreListing).toHaveBeenCalledWith('spotify:track:a');
    source.dispose();
  });
});
