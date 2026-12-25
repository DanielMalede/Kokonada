'use strict';

// BE-560 — Spotify Developer Terms V.8 / Appendix A §5: what we hold from a user's Spotify account is deleted within
// five days of a disconnection or a revocation. MomentTracks (up to 50 Spotify track IDs per moment since BE-571; a row
// written before it also holds title, artist and length; History serves them) were never part of the purge, so they
// survived up to 29 days. Real MongoDB, the real
// controller, the real purge and the real revocation service. Only Spotify's token endpoint (axios) and Redis (a
// key set) are faked. The Moment itself and its rows are Kokonada's own record and stay.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  const fake = {
    __keys: keys,
    scan: async () => ['0', []],
    del: async () => 0,
    get: async () => null,
  };
  return { getRedis: () => fake, __fake: fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const { spotifyDisconnect } = require('../app/controllers/integrationsController');
const { purgeSpotifyData, sweepOwedSpotifyErasures } = require('../app/services/privacy/spotifyErasure');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(180000);

const DAY = 24 * 3600 * 1000;
const TITLE = 'Song Title Z';
const ARTIST = 'Artist Name Z';

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_moment_spotify_erasure_it' });
  await MomentTracks.init();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User, Moment, MomentRow, MomentTracks].map((M) => M.deleteMany({})));
  axios.post.mockReset();
  axios.post.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'), {
    response: { status: 400, data: { error: 'invalid_grant', error_description: 'Refresh token revoked' } },
  }));
});
afterEach(() => jest.restoreAllMocks());

const quiet = () => { for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {}); };

let seq = 0;
async function seedUser({ linked = true, markedDaysAgo = null } = {}) {
  seq += 1;
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-be560-${seq}`, email: `be560-${seq}@example.test`,
    musicProvider: linked ? 'spotify' : null, spotifyScopes: linked ? 'streaming' : '',
  });
  if (linked) user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: `rt-${seq}`, expiresAt: Date.now() + 3600e3 });
  await user.save();
  if (markedDaysAgo !== null) {
    await User.updateOne({ _id: user._id }, { $set: { spotifyRevocationSuspectedAt: new Date(Date.now() - markedDaysAgo * DAY) } });
  }
  return user._id;
}

// A set moment with one user row and a Spotify track list, as History serves them. The first moment of each user has a
// track list of today's shape (IDs only, owner ruling 2026-12-22, round 2); the others hold a row written before it,
// with a title, an artist and a length, which the schema now refuses and which may still sit in a database: the purge
// must erase both, and its line must carry none of them.
async function momentWithTracks(userId) {
  const moment = await Moment.create({ userId, kind: 'note', clientId: `c-${++seq}`, status: 'ended', taps: [{ x: 0.3, y: 0.3 }] });
  await MomentRow.create({ userId, momentId: moment._id, src: 'user', kind: 'steer', d: 1, atTrack: 1, at: new Date() });
  if (!(await MomentTracks.exists({ userId }))) {
    await MomentTracks.create({ userId, momentId: moment._id, provider: 'spotify', tracks: [{ id: 'trk1' }] });
  } else {
    const createdAt = new Date();
    await MomentTracks.collection.insertOne({
      userId, momentId: moment._id, provider: 'spotify', tracks: [{ id: 'trk1', title: TITLE, artist: ARTIST, durMs: 1000 }],
      createdAt, expiresAt: new Date(createdAt.getTime() + 29 * DAY),
    });
  }
  return moment._id;
}

async function state(userId) {
  return {
    tracks: await MomentTracks.countDocuments({ userId }),
    moments: await Moment.countDocuments({ userId }),
    rows: await MomentRow.countDocuments({ userId }),
  };
}

const authUser = (userId) => User.findById(userId).select('-spotifyToken -youtubeMusicToken -wearableToken');
const makeRes = () => ({ statusCode: 200, status: jest.fn(function s(c) { this.statusCode = c; return this; }), json: jest.fn(function j() { return this; }) });

describe('BE-560 — a Disconnect Spotify erases the user\'s MomentTracks (Developer Terms V.8, five days)', () => {
  it('the in-app Disconnect leaves no Spotify MomentTracks row; the moment and its rows stay', async () => {
    const userId = await seedUser();
    await momentWithTracks(userId);
    await momentWithTracks(userId);
    expect(await state(userId)).toEqual({ tracks: 2, moments: 2, rows: 2 }); // the control is not vacuous
    quiet();

    const res = makeRes();
    const next = jest.fn();
    await spotifyDisconnect({ user: await authUser(userId) }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ message: 'Spotify disconnected' });
    expect(await state(userId)).toEqual({ tracks: 0, moments: 2, rows: 2 });
  });

  it('is scoped to the user and to Spotify: another user\'s tracks and a non-Spotify provider row are untouched', async () => {
    const userId = await seedUser();
    const other = await seedUser();
    await momentWithTracks(userId);
    await momentWithTracks(other);
    // The schema allows only 'spotify' today; a row of another provider (a later one) must still not be touched.
    const foreignMoment = await Moment.create({ userId, kind: 'note', clientId: 'c-foreign', status: 'ended', taps: [{ x: 0.1, y: 0.1 }] });
    await MomentTracks.collection.insertOne({
      userId, momentId: foreignMoment._id, provider: 'youtube_music', tracks: [{ id: 'yt1', title: 'T', artist: 'A' }],
      createdAt: new Date(), expiresAt: new Date(Date.now() + DAY),
    });
    quiet();

    await purgeSpotifyData(userId);

    expect(await MomentTracks.countDocuments({ userId, provider: 'spotify' })).toBe(0);
    expect(await MomentTracks.countDocuments({ userId, provider: 'youtube_music' })).toBe(1);
    expect(await MomentTracks.countDocuments({ userId: other })).toBe(1);
  });

  it('the purge line carries the count and no title, artist, id or user reference', async () => {
    const userId = await seedUser();
    await momentWithTracks(userId);
    await momentWithTracks(userId);
    const lines = [];
    for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation((...a) => lines.push(a.join(' ')));

    await purgeSpotifyData(userId);

    const erasure = lines.filter((l) => l.includes('[spotifyErasure]'));
    expect(erasure).toEqual([expect.stringMatching(/^\[spotifyErasure\] .* momentTracks=2 /)]);
    const all = lines.join('\n');
    for (const secret of [TITLE, ARTIST, 'trk1', String(userId)]) expect(all).not.toContain(secret);
  });

  it('a failing MomentTracks delete fails the purge loudly and leaves the erasure owed', async () => {
    const userId = await seedUser({ linked: false });
    await User.updateOne({ _id: userId }, { $set: { spotifyErasurePendingAt: new Date() } });
    await momentWithTracks(userId);
    quiet();
    jest.spyOn(MomentTracks, 'deleteMany').mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'MongoServerError' }));

    await expect(purgeSpotifyData(userId)).rejects.toThrow(/momentTracks:MongoServerError/);

    expect((await User.findById(userId)).spotifyErasurePendingAt).toBeInstanceOf(Date);
    expect((await state(userId)).tracks).toBe(1);
  });
});

describe('BE-560 — a confirmed revocation erases the user\'s MomentTracks', () => {
  it('a marker 3 days old that still gets invalid_grant is confirmed: the tracks go, the moment stays', async () => {
    const userId = await seedUser({ markedDaysAgo: 3 });
    await momentWithTracks(userId);
    quiet();

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ confirmed: 1, purgeFailures: 0 });
    expect(await state(userId)).toEqual({ tracks: 0, moments: 1, rows: 1 });
  });
});

describe('BE-560 — the daily sweep finds a user who owes only MomentTracks', () => {
  it('an unlinked user with no record and no other Spotify data is found by their tracks alone and erased', async () => {
    const userId = await seedUser({ linked: false });
    await momentWithTracks(userId);
    quiet();

    const res = await sweepOwedSpotifyErasures();

    expect(res).toEqual({ count: 1, failed: 0 });
    expect(await state(userId)).toEqual({ tracks: 0, moments: 1, rows: 1 });
  });

  it('a user still linked to Spotify keeps their tracks: the sweep does not touch a live link', async () => {
    const userId = await seedUser({ linked: true });
    await momentWithTracks(userId);
    quiet();

    const res = await sweepOwedSpotifyErasures();

    expect(res).toEqual({ count: 0, failed: 0 });
    expect((await state(userId)).tracks).toBe(1);
  });

  it('an unlinked user holding only a non-Spotify provider row is not swept', async () => {
    const userId = await seedUser({ linked: false });
    const m = await Moment.create({ userId, kind: 'note', clientId: 'c-yt', status: 'ended', taps: [{ x: 0.1, y: 0.1 }] });
    await MomentTracks.collection.insertOne({
      userId, momentId: m._id, provider: 'youtube_music', tracks: [{ id: 'yt1' }], createdAt: new Date(), expiresAt: new Date(Date.now() + DAY),
    });
    quiet();

    const res = await sweepOwedSpotifyErasures();

    expect(res).toEqual({ count: 0, failed: 0 });
    expect(await MomentTracks.countDocuments({ userId })).toBe(1);
  });
});

// BE-570 (security-auditor on #379 at 69b5039): purgeSpotifyData took its userId unchecked into seven writes, so an
// id shaped like a query (`{ $ne: null }`) reached every user's rows. It now refuses anything that is not one
// account's id, before any step runs, and writes nothing.
describe('BE-570 — purgeSpotifyData refuses an id that is not one account\'s', () => {
  const PlaylistSession = require('../app/models/PlaylistSession');
  const ServeEvent = require('../app/models/ServeEvent');
  const MusicProfile = require('../app/models/MusicProfile');
  const UnclassifiedTrack = require('../app/models/UnclassifiedTrack');

  async function seedOther() {
    const other = await seedUser({ linked: false });
    await User.updateOne({ _id: other }, { $set: { spotifyErasurePendingAt: new Date() } });
    await momentWithTracks(other);
    const now = new Date();
    await PlaylistSession.collection.insertOne({ userId: other, musicProvider: 'spotify', trackIds: ['spotify:track:x'], createdAt: now });
    await ServeEvent.collection.insertOne({ userId: other, trackKey: 'spotify:track:x', servedAt: now });
    await MusicProfile.collection.insertOne({ userId: other, library: [{ provider: 'spotify', id: 'x' }], createdAt: now });
    await UnclassifiedTrack.collection.insertOne({ userId: other, track: { provider: 'spotify', id: 'x' }, createdAt: now });
    return other;
  }
  async function snapshot(other) {
    return {
      sessions: await PlaylistSession.countDocuments({ userId: other, 'trackIds.0': { $exists: true } }),
      serves: await ServeEvent.countDocuments({ userId: other }),
      profiles: await MusicProfile.countDocuments({ userId: other }),
      unclassified: await UnclassifiedTrack.countDocuments({ userId: other }),
      tracks: await MomentTracks.countDocuments({ userId: other }),
      owed: !!(await User.findById(other).lean()).spotifyErasurePendingAt,
    };
  }

  it.each([
    ['an operator object', { $ne: null }],
    ['undefined', undefined],
    ['null', null],
    ['an empty string', ''],
    ['a string that is not an id', 'user-123'],
  ])('%s throws and writes nothing; another user\'s rows in all five collections and his owed erasure survive', async (_name, bad) => {
    const other = await seedOther();
    const before = await snapshot(other);
    expect(before).toEqual({ sessions: 1, serves: 1, profiles: 1, unclassified: 1, tracks: 1, owed: true });
    quiet();
    const err = await purgeSpotifyData(bad).then(() => null, (e) => e);
    expect(await snapshot(other)).toEqual(before);
    expect(err && err.message).toMatch(/not a user id/);
  });

  it('a 24-hex string and an ObjectId both erase that user\'s own rows', async () => {
    const a = await seedUser({ linked: false });
    const b = await seedUser({ linked: false });
    await momentWithTracks(a);
    await momentWithTracks(b);
    quiet();
    await purgeSpotifyData(String(a));
    await purgeSpotifyData(new mongoose.Types.ObjectId(String(b)));
    expect(await MomentTracks.countDocuments({ userId: { $in: [a, b] } })).toBe(0);
  });
});
