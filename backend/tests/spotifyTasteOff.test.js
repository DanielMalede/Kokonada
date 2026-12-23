'use strict';

// OPS-587 (DEC-194 item 137, "turn the taste model off now"): the server builds no taste profile
// from Spotify data. Spotify Developer Policy §III.13 forbids analysing Spotify Content to build a
// profile of a user; §III.14 forbids putting it into a model.
//
// Real MongoDB and the real buildProfile. The Spotify Web API module is a fake whose EVERY export
// counts its calls, so "the build asks Spotify nothing" is measured, not assumed.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

jest.mock('../app/services/spotify', () => {
  const real = jest.requireActual('../app/services/spotify');
  const fake = {};
  for (const name of Object.keys(real)) {
    fake[name] = typeof real[name] === 'function'
      ? jest.fn(async () => { throw new Error(`spotify.${name} must not be called by the profile build`); })
      : real[name];
  }
  fake.getAuthUrl = jest.fn(real.getAuthUrl);
  return fake;
});
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: false })) }));
jest.mock('../app/services/discovery/corpusIngest', () => ({ ingestLibrary: jest.fn(async () => ({})) }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const spotify = require('../app/services/spotify');
const { buildProfile } = require('../app/services/musicProfileService');
const { countSpotifyDerivedProfiles, spotifyDerivedProfileSelector } = require('../app/services/musicProfileView');
const { personalizeWhitelist } = require('../app/services/playlistMixer');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_taste_off' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), MusicProfile.deleteMany({})]);
  jest.clearAllMocks();
  for (const m of ['log', 'info', 'warn']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function spotifyLinkedUser() {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Date.now()}-${Math.random()}`, email: 't@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id);
}

const SPOTIFY_READS = [
  'getTopTracks', 'getTopArtists', 'getRecentlyPlayed', 'paginateLikedSongs',
  'paginatePlaylistTracks', 'getArtistsGenres', 'batchAudioFeatures',
];

describe('buildProfile for a Spotify-linked user (OPS-587 e)', () => {
  it('makes 0 calls to the Spotify top, recently-played, saved, playlist and artist endpoints', async () => {
    const user = await spotifyLinkedUser();
    await buildProfile(String(user._id), user);
    for (const name of SPOTIFY_READS) expect({ name, calls: spotify[name].mock.calls.length }).toEqual({ name, calls: 0 });
  });

  it('stores no Spotify-derived profile field: no Spotify row, genre, artist or artist id', async () => {
    const user = await spotifyLinkedUser();
    await buildProfile(String(user._id), user);
    const profile = await MusicProfile.findOne({ userId: user._id }).lean();
    // A profile row still exists (generation treats a missing row as "still building" forever).
    expect(profile).not.toBeNull();
    expect(profile.library).toEqual([]);
    expect(profile.topGenres).toEqual([]);
    expect(profile.topArtists).toEqual([]);
    expect(profile.genreSet).toEqual([]);
    expect(profile.knownArtistIds).toEqual([]);
    expect(await MusicProfile.countDocuments(spotifyDerivedProfileSelector())).toBe(0);
  });

  it('a rebuild overwrites a stored Spotify-derived footprint instead of keeping it', async () => {
    const user = await spotifyLinkedUser();
    await MusicProfile.create({
      userId: user._id, topGenres: ['indie'], topArtists: ['A'], genreSet: ['indie'], knownArtistIds: ['art1'],
      library: [{ id: 't1', provider: 'spotify', uri: 'spotify:track:t1', artist: 'A', genres: ['indie'], artistIds: ['art1'] }],
    });
    await buildProfile(String(user._id), user);
    const profile = await MusicProfile.findOne({ userId: user._id }).lean();
    expect(profile).toMatchObject({ library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
  });
});

describe('the requested Spotify scopes (OPS-587 d)', () => {
  const scopes = () => decodeURIComponent(new URL(spotify.getAuthUrl('s')).searchParams.get('scope')).split(' ');
  it('no longer asks for user-top-read or user-read-recently-played', () => {
    expect(scopes()).not.toContain('user-top-read');
    expect(scopes()).not.toContain('user-read-recently-played');
  });
  it('keeps user-library-read for the Like path (GET /me/library/contains)', () => {
    expect(scopes()).toContain('user-library-read');
    expect(scopes()).toContain('user-library-modify');
  });
});

describe('personalizeWhitelist with an empty taste (the owner\'s ruling: an empty taste filters nothing)', () => {
  const cands = [
    { id: 'a', genres: ['rock'], artistIds: ['x'] },
    { id: 'b', genres: [], artistIds: [] },
    null,
    { id: 'c' },
  ];

  it('passes every candidate when the profile has no genres and no known artists', () => {
    expect(personalizeWhitelist(cands, { genreSet: [], knownArtistIds: [] }).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(personalizeWhitelist(cands, {}).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(personalizeWhitelist(cands).map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('still filters on taste when one exists (a non-empty genreSet keeps its rule)', () => {
    expect(personalizeWhitelist(cands, { genreSet: ['jazz'] }).map((t) => t.id)).toEqual([]);
    expect(personalizeWhitelist(cands, { genreSet: ['ROCK'] }).map((t) => t.id)).toEqual(['a']);
    expect(personalizeWhitelist(cands, { knownArtistIds: ['x'] }).map((t) => t.id)).toEqual(['a']);
  });
});

describe('countSpotifyDerivedProfiles — the read-only report before the (b) purge', () => {
  const uid = () => new mongoose.Types.ObjectId();

  async function seed() {
    await MusicProfile.create([
      // 1: a Spotify library row
      { userId: uid(), topGenres: ['indie'], genreSet: ['indie'], library: [{ id: 's1', provider: 'spotify', uri: 'spotify:track:s1', genres: ['indie'] }] },
      // 2: only Spotify artist ids left (no row)
      { userId: uid(), knownArtistIds: ['art1'], library: [] },
      // 3: a mislabelled row whose uri is spotify:
      { userId: uid(), library: [{ id: 'm1', provider: 'youtube_music', uri: 'spotify:track:m1' }] },
      // 4: YouTube only — not Spotify-derived
      { userId: uid(), topGenres: ['pop'], library: [{ id: 'v1', provider: 'youtube_music', uri: null, genres: ['pop'] }] },
      // 5: empty
      { userId: uid() },
    ]);
  }

  it('counts the profiles carrying a Spotify-derived field and nothing else', async () => {
    await seed();
    const report = await countSpotifyDerivedProfiles(MusicProfile);
    expect(report).toEqual({ total: 5, spotifyDerived: 3, withSpotifyRows: 2, withKnownArtistIds: 1 });
  });

  // AR322-4 / CA322-3: the in-memory view drops a row whose recordingKey alone is spotify:, and a row
  // with no provider tag; the count must find a profile holding either, or it reads 0 too early. The
  // schema keeps neither shape (no recordingKey path; provider required), so they are written raw,
  // the way a legacy build left them.
  it('counts a row identified only by a spotify: recordingKey, and a row with no provider tag', async () => {
    await MusicProfile.collection.insertMany([
      { userId: uid(), library: [{ id: 'r1', provider: 'youtube_music', uri: null, recordingKey: 'spotify:r1' }] },
      { userId: uid(), library: [{ id: 'u1', genres: ['legacy'] }] },
      { userId: uid(), library: [{ id: 'u2', provider: '', genres: ['legacy'] }] },
      { userId: uid(), library: [{ id: 'v1', provider: 'youtube_music', uri: null, recordingKey: 'youtube:v1' }] },
    ]);
    const report = await countSpotifyDerivedProfiles(MusicProfile);
    expect(report).toEqual({ total: 4, spotifyDerived: 3, withSpotifyRows: 3, withKnownArtistIds: 0 });
  });

  it('only reads: the stored profiles are byte-identical afterwards', async () => {
    await seed();
    const before = JSON.stringify(await MusicProfile.find({}).sort({ _id: 1 }).lean());
    await countSpotifyDerivedProfiles(MusicProfile);
    expect(JSON.stringify(await MusicProfile.find({}).sort({ _id: 1 }).lean())).toBe(before);
  });

  it('calls only countDocuments on the model it is handed (no write method is reachable)', async () => {
    const calls = [];
    const model = new Proxy({}, {
      get: (_t, prop) => () => { calls.push(prop); return prop === 'countDocuments' ? Promise.resolve(0) : Promise.reject(new Error(`${String(prop)} called`)); },
    });
    await countSpotifyDerivedProfiles(model);
    expect(new Set(calls)).toEqual(new Set(['countDocuments']));
  });
});
