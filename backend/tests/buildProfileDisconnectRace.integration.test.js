'use strict';

// HX-2 M7 — a disconnect made while the background profile build is running is NOT undone by it.
//
// spotifyCallback starts buildProfile in the background and answers at once; the build ends in
// MusicProfile.findOneAndUpdate(..., { upsert: true }). A user who connects and then disconnects
// within those seconds had their profile re-created by the upsert AFTER the disconnect deleted it —
// Spotify-derived data held with no link, which V.8 forbids. The build must leave exactly the state
// the disconnect leaves: no MusicProfile.
//
// OPS-587 (DEC-194 item 137): the build no longer reads Spotify at all, so it builds an empty taste
// for a Spotify-only account — but the disconnect still deletes the profile row, and the upsert
// must still not bring it back. The window is now the build's own run up to its pre-write link
// check, which a test holds open at that check's User read.
//
// Real MongoDB, the real buildProfile and the real disconnect controller. Only the outside world is
// faked: the Spotify Web API (every read throws, and none may be called) and the fire-and-forget
// corpus/feature side channels.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

jest.mock('../app/services/spotify', () => {
  const reads = ['getTopTracks', 'getTopArtists', 'paginateLikedSongs', 'getRecentlyPlayed', 'paginatePlaylistTracks', 'getArtistsGenres'];
  return Object.fromEntries(reads.map((name) => [name, jest.fn(async () => { throw new Error(`spotify.${name} must not be called`); })]));
});
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: false })) }));
jest.mock('../app/services/discovery/corpusIngest', () => ({ ingestLibrary: jest.fn(async () => ({})) }));
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  // `get`: a disconnect first reads the user's set index (RA-1, #379); no set plays here.
  return { getRedis: () => ({ scan: async () => ['0', []], del: async () => 0, get: async () => null, __keys: keys }) };
});

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const spotify = require('../app/services/spotify');
const { buildProfile } = require('../app/services/musicProfileService');
const { spotifyDisconnect } = require('../app/controllers/integrationsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_build_race_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), MusicProfile.deleteMany({})]);
  for (const m of ['log', 'info', 'warn']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

// A user who has just connected: the callback has saved the token and hands the FULL doc to the build.
async function justConnected() {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Date.now()}`, email: 'r@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id);
}

const disconnect = async (userId) => {
  const next = jest.fn();
  const reqUser = await User.findById(userId).select('-spotifyToken -youtubeMusicToken -wearableToken');
  await spotifyDisconnect({ user: reqUser }, { json: jest.fn(), status: jest.fn().mockReturnThis() }, next);
  expect(next).not.toHaveBeenCalled();
};

// Holds the build at its pre-write link check: the first User.findById(...).select('spotifyToken')
// waits for `gate` before it runs, and `reached` settles when the build gets there.
function holdLinkCheck() {
  const gate = deferred();
  const reached = deferred();
  const realFindById = User.findById.bind(User);
  jest.spyOn(User, 'findById').mockImplementation((...args) => {
    const query = realFindById(...args);
    const realSelect = query.select.bind(query);
    query.select = (fields) => {
      const selected = realSelect(fields);
      if (fields !== 'spotifyToken' || reached.done) return selected;
      reached.done = true;
      reached.resolve();
      const realLean = selected.lean.bind(selected);
      selected.lean = () => gate.promise.then(() => realLean());
      return selected;
    };
    return query;
  });
  return { gate, reached: reached.promise };
}

describe('buildProfile vs a disconnect (M7)', () => {
  it('control: with no disconnect the build writes a profile row, with no Spotify-derived taste and no Spotify call', async () => {
    const user = await justConnected();

    await buildProfile(String(user._id), user);

    const profile = await MusicProfile.findOne({ userId: user._id }).lean();
    expect(profile).toMatchObject({ library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
    for (const fn of Object.values(spotify)) expect(fn).not.toHaveBeenCalled();
  });

  it('a disconnect while the build runs (before its link check) leaves NO MusicProfile when the build finishes', async () => {
    const user = await justConnected();
    const held = holdLinkCheck();

    const build = buildProfile(String(user._id), user);
    await held.reached;
    await disconnect(user._id);
    held.gate.resolve();
    await build;

    expect(await MusicProfile.countDocuments({ userId: user._id })).toBe(0);
  });

  it('a disconnect that lands between the build\'s check and its write still leaves NO MusicProfile', async () => {
    const user = await justConnected();
    const write = deferred();
    const writeReached = deferred();
    const realWrite = MusicProfile.findOneAndUpdate.bind(MusicProfile);
    jest.spyOn(MusicProfile, 'findOneAndUpdate').mockImplementationOnce(async (...args) => {
      writeReached.resolve();
      await write.promise;
      return realWrite(...args);
    });

    const build = buildProfile(String(user._id), user);
    await writeReached.promise;   // the build has decided to write, and is about to
    await disconnect(user._id);   // …and the disconnect completes first
    write.resolve();
    await build;

    expect(await MusicProfile.countDocuments({ userId: user._id })).toBe(0);
  });

  it('the disconnect is not undone for the user: token still gone and nothing owed afterwards', async () => {
    const user = await justConnected();
    const held = holdLinkCheck();

    const build = buildProfile(String(user._id), user);
    await held.reached;
    await disconnect(user._id);
    held.gate.resolve();
    await build;

    const after = await User.findById(user._id);
    expect(after.spotifyToken).toBeNull();
    expect(after.spotifyErasurePendingAt).toBeNull();
  });
});
