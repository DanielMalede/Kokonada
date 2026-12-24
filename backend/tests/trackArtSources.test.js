'use strict';

// BE-717: the cover URL is read from answers the server already fetches, and no further request is made for it.
// A stateful fake of GET /search answers with or without album.images; the requests are counted.

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID     = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

jest.mock('axios');
jest.mock('../app/models/User', () => ({
  updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  findById: jest.fn(),
}));

const axios   = require('axios');
const spotify = require('../app/services/spotify');
const { translateToSpotify } = require('../app/services/crossPlatform');

const B = 'https://api.spotify.com/v1';
const TOKEN = 'tok-never-logged';
const ID = 'a1ZZZZZZZZZZZZZZZZZZZZ';

const IMAGES = [
  { url: 'https://i.scdn.co/image/big640', width: 640, height: 640 },
  { url: 'https://i.scdn.co/image/mid300', width: 300, height: 300 },
  { url: 'https://i.scdn.co/image/sml64', width: 64, height: 64 },
];

function fakeSearch(hitExtra = {}) {
  const requests = [];
  axios.get.mockImplementation(async (url, cfg = {}) => {
    requests.push({ url, params: cfg.params });
    if (url === `${B}/search`) {
      return { data: { tracks: { items: [{ id: ID, uri: `spotify:track:${ID}`, name: 'Song', artists: [{ name: 'Band' }], ...hitExtra }] } } };
    }
    throw new Error(`unexpected request ${url}`);
  });
  return requests;
}

beforeEach(() => {
  jest.clearAllMocks();
  spotify._resetArtistGenresCache?.();
});

describe('searchTrackUri carries the cover of the answer it already has', () => {
  it('returns the 300 px image of album.images as `art`', async () => {
    fakeSearch({ album: { images: IMAGES } });
    const hit = await spotify.searchTrackUri(TOKEN, { title: 'Song', artist: 'Band' });
    expect(hit).toEqual({ id: ID, uri: `spotify:track:${ID}`, name: 'Song', artist: 'Band', art: 'https://i.scdn.co/image/mid300' });
  });

  it('an answer with no album, or with no usable image, carries no `art` key', async () => {
    fakeSearch({});
    expect(await spotify.searchTrackUri(TOKEN, { title: 'Song', artist: 'Band' })).not.toHaveProperty('art');
    fakeSearch({ album: { images: [{ url: 'https://evil.example/c.jpg', width: 640 }] } });
    expect(await spotify.searchTrackUri(TOKEN, { title: 'Song', artist: 'Band' })).not.toHaveProperty('art');
  });

  it('makes exactly the same requests with a cover in the answer as without one (no extra Spotify call)', async () => {
    const without = fakeSearch({});
    await spotify.searchTrackUri(TOKEN, { title: 'Song', artist: 'Band' });
    const withArt = fakeSearch({ album: { images: IMAGES } });
    await spotify.searchTrackUri(TOKEN, { title: 'Song', artist: 'Band' });
    expect(withArt).toHaveLength(without.length);
    expect(withArt.map((r) => r.url)).toEqual(without.map((r) => r.url));
    expect(withArt.every((r) => r.url === `${B}/search`)).toBe(true); // never an /albums, /tracks or an image fetch
  });
});

describe('translateToSpotify keeps the cover its search hit carried', () => {
  it('a translated track carries `art`, and costs one search request', async () => {
    const requests = fakeSearch({ album: { images: IMAGES } });
    const out = await translateToSpotify([{ name: 'Song', artist: 'Band', provider: 'other' }], TOKEN, { concurrency: 1 });
    expect(out.tracks).toHaveLength(1);
    expect(out.tracks[0].art).toBe('https://i.scdn.co/image/mid300');
    expect(requests).toHaveLength(1);
  });

  it('a hit with no cover leaves the track without an `art` key', async () => {
    fakeSearch({});
    const out = await translateToSpotify([{ name: 'Song', artist: 'Band', provider: 'other' }], TOKEN, { concurrency: 1 });
    expect(out.tracks[0]).not.toHaveProperty('art');
  });
});
