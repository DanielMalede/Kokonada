// shadow.storeListingNoItem (B2 P3 charter §3 C-P3-1, RA-101; fork P3-H A; CMP-008, DEC-193, ruling 111):
// P2's notInstalled notice and P3's no-set EmptyState offer GET SPOTIFY FREE with no item on screen. The
// item-bound openSpotifyStoreListing opens nothing without a linkable item (and stays pinned so by
// spotifyLinkBack.test.ts); C-P3-1 adds one item-free export. The resilience brief's proposed test (G1 B2 P3,
// round 1, §5), plus the fallback and the no-throw case.
export {};

import { Linking, Platform } from 'react-native';

jest.mock('../../playback/playbackServices', () => ({ player: { connect: jest.fn().mockResolvedValue(true) } }));

import * as linkBack from '../spotifyLinkBack';

const PLAY_APP = 'market://details?id=com.spotify.music';
const PLAY_WEB = 'https://play.google.com/store/apps/details?id=com.spotify.music';
const ORIGINAL_OS = Platform.OS;
let openURL: jest.SpyInstance;
beforeEach(() => { (Platform as any).OS = 'android'; openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never); });
afterEach(() => { (Platform as any).OS = ORIGINAL_OS; openURL.mockRestore(); });

describe('shadow · RA-101 · GET SPOTIFY FREE works with no item, and no link carries a parameter of ours', () => {
  it('with no item on screen: exactly the Play listing, once', async () => {
    await linkBack.openSpotifyStoreListingAlone();
    expect(openURL.mock.calls).toEqual([[PLAY_APP]]);
  });

  it('the Play app refuses: the Play web listing, with no parameter', async () => {
    openURL.mockRejectedValueOnce(new Error('no handler'));
    await linkBack.openSpotifyStoreListingAlone();
    expect(openURL.mock.calls).toEqual([[PLAY_APP], [PLAY_WEB]]);
  });

  it('both refuse: it never throws into the UI', async () => {
    openURL.mockRejectedValue(new Error('no handler'));
    await expect(linkBack.openSpotifyStoreListingAlone()).resolves.toBeUndefined();
  });

  it('the item-bound listing still opens nothing without an item (unchanged)', async () => {
    await linkBack.openSpotifyStoreListing(null);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('ruling 111: every URL a link-back action opens is one of the exact allowed strings', async () => {
    const id = '11dFghVXANMlKmJXsNCbNl';
    const uri = `spotify:track:${id}`;
    await linkBack.openSpotifyWebPage(uri);
    await linkBack.openSpotifyStoreListing(uri);
    await linkBack.foregroundSpotify(uri);
    await linkBack.openSpotifyStoreListingAlone();
    const allowed = new Set([`https://open.spotify.com/track/${id}`, PLAY_APP, PLAY_WEB, uri]);
    expect(openURL.mock.calls.length).toBeGreaterThan(0);
    for (const [url] of openURL.mock.calls) expect(allowed.has(String(url))).toBe(true);
  });
});
