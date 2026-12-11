'use strict';

const { enabled } = require('./envFlag');

// Spotify Developer Policy III.13 (in force 2027-01-07) bars analysing Spotify Content "for any
// purpose". Reading an artist's Spotify genres to filter discovery tracks against the listener's
// taste may read as that, and `genres` is marked deprecated in Spotify's reference. So the read is
// OFF unless SPOTIFY_ARTIST_GENRES is set. Its own module so the service and the socket handler
// read one switch, and a test that mocks the service still reads the real one.
const ARTIST_GENRES_FLAG = 'SPOTIFY_ARTIST_GENRES';
function artistGenreTaggingEnabled() { return enabled(process.env[ARTIST_GENRES_FLAG]); }

module.exports = { ARTIST_GENRES_FLAG, artistGenreTaggingEnabled };
