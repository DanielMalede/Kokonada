'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R12, History. GET /api/sessions serves no Spotify track details
// (the track list and its count) for an account marked as a suspected revocation: its Spotify rows read
// tracks:[] and trackCount:0, as a row past the provider-content window does. The mark is read from
// req.user (predicate M: the auth middleware keeps the plain field and strips only the token blobs).
// This only HIDES: the rows stay stored for the re-check, and are erased at the confirm or used again
// once the mark clears. Rows of another provider are unchanged.
//
// Real MongoDB, the real listSessions controller; req.user loaded the way the auth middleware loads it.

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const PlaylistSession = require('../app/models/PlaylistSession');
const { listSessions } = require('../app/controllers/sessionsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_marked_sessions_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  delete process.env.PROVIDER_CONTENT_RETENTION_DAYS;
  await Promise.all([User.deleteMany({}), PlaylistSession.deleteMany({})]);
});

async function account({ marked }) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'h@example.test', musicProvider: 'spotify',
    spotifyRevocationSuspectedAt: marked ? new Date('2026-12-08T10:00:00Z') : null,
  });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id).select('-spotifyToken -youtubeMusicToken -wearableToken');
}

async function session(userId, musicProvider) {
  const doc = await PlaylistSession.create({
    userId,
    emotionTaps: [{ x: 0.1, y: 0.1 }],
    moodKey: 'calm',
    musicProvider,
    trackIds: ['trk1', 'trk2', 'trk3'],
    trackKeys: ['isrc:A', 'isrc:B', 'isrc:C'],
    trackSummary: [{ id: 'trk1', title: 'Song A', artist: 'Artist A' }],
  });
  return String(doc._id);
}

async function history(reqUser) {
  const res = { body: null, json(b) { this.body = b; return this; }, status() { return this; } };
  const next = jest.fn();
  await listSessions({ user: reqUser, query: {} }, res, next);
  expect(next).not.toHaveBeenCalled();
  return new Map(res.body.items.map((i) => [i.id, i]));
}

it('a marked account: its Spotify rows serve no track details, and stay stored', async () => {
  const user = await account({ marked: true });
  const id = await session(user._id, 'spotify');

  const item = (await history(user)).get(id);

  expect(item.tracks).toEqual([]);
  expect(item.trackCount).toBe(0);
  expect(item.provider).toBe('spotify');
  const stored = await PlaylistSession.findById(id).lean();
  expect(stored.trackIds).toHaveLength(3);
  expect(stored.trackSummary).toHaveLength(1);
});

it('a marked account: a YouTube row is unchanged', async () => {
  const user = await account({ marked: true });
  const id = await session(user._id, 'youtube');
  const item = (await history(user)).get(id);
  expect(item.trackCount).toBe(3);
  expect(item.tracks).toEqual([{ id: 'trk1', title: 'Song A', artist: 'Artist A' }]);
});

it('an unmarked account is unchanged', async () => {
  const user = await account({ marked: false });
  const id = await session(user._id, 'spotify');
  const item = (await history(user)).get(id);
  expect(item.trackCount).toBe(3);
  expect(item.tracks).toEqual([{ id: 'trk1', title: 'Song A', artist: 'Artist A' }]);
});

it('once the mark clears, the details are served again', async () => {
  const user = await account({ marked: true });
  const id = await session(user._id, 'spotify');
  await User.updateOne({ _id: user._id }, { $set: { spotifyRevocationSuspectedAt: null } });
  const reloaded = await User.findById(user._id).select('-spotifyToken -youtubeMusicToken -wearableToken');
  expect((await history(reloaded)).get(id).trackCount).toBe(3);
});
