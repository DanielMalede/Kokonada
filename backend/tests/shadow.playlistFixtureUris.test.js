'use strict';

const fixture = require('./fixtures/playlistReady.v2.json');
const { isSpotifyTrackUri } = require('../app/utils/spotifyUri');

describe('RA-24 · the committed v2 fixture is a payload the Spotify sink would send', () => {
  it('every track carries a playable Spotify track uri', () => {
    expect(fixture.tracks.length).toBeGreaterThan(0);
    expect(fixture.tracks.filter((t) => !isSpotifyTrackUri(t.uri)).map((t) => t.uri)).toEqual([]);
  });
});
