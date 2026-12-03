'use strict';

// OPS-587 (b), #344 RA-1: the purge plan's counts are the evidence that the stored Spotify-derived
// fields are gone, so the filters the owner approves must mean what the plan says. This test reads
// every labelled filter block (```json <ID>) straight from the runbook — the text the owner approves
// at its blob SHA — and runs it with countDocuments on a real mongod (mongodb-memory-server), against
// the real MusicProfile model and the real buildProfile. A filter edited in the runbook is re-tested
// here; nothing is copied.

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
  return fake;
});
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: false })) }));
jest.mock('../app/services/discovery/corpusIngest', () => ({ ingestLibrary: jest.fn(async () => ({})) }));

const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const UnclassifiedTrack = require('../app/models/UnclassifiedTrack');
const { buildProfile } = require('../app/services/musicProfileService');
const { spotifyDerivedProfileSelector } = require('../app/services/musicProfileView');
const { isSpotifyDerivedLibraryRow } = require('../app/utils/spotifyContent');

const { EJSON } = mongoose.mongo.BSON;
const RUNBOOK = path.join(__dirname, '..', '..', 'docs', 'runbooks', 'OPS-587-spotify-taste-purge.md');

// Every ```json <ID> block of the runbook, by ID. <T_r> is the one placeholder.
function runbookFilters(text = fs.readFileSync(RUNBOOK, 'utf8')) {
  const out = {};
  for (const m of text.matchAll(/```json ([A-Z][A-Za-z0-9]*)\r?\n([\s\S]*?)```/g)) out[m[1]] = m[2];
  return out;
}
function filter(blocks, id, tr = new Date()) {
  if (!(id in blocks)) throw new Error(`the runbook has no filter block ${id}`);
  return EJSON.parse(blocks[id].replace(/<T_r>/g, tr.toISOString()), { relaxed: false });
}

const PROFILE_IDS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P6a', 'P6b', 'P7a', 'P7b', 'E1', 'L1', 'L2'];
async function counts(blocks, tr) {
  const out = {};
  for (const id of PROFILE_IDS) out[id] = await MusicProfile.collection.countDocuments(filter(blocks, id, tr));
  out.P8 = await MusicProfile.collection.countDocuments(filter(blocks, 'P8', tr));
  out.X1 = await UnclassifiedTrack.collection.countDocuments(filter(blocks, 'X1', tr));
  return out;
}
const ZEROES = { P2: 0, P3: 0, P4: 0, P5: 0, P6: 0, P6a: 0, P6b: 0, P7a: 0, P7b: 0 };

// The runbook's T_r rule: the minute floor minus 2 minutes.
function trOf(now) { return new Date(Math.floor(now.getTime() / 60000) * 60000 - 2 * 60000); }

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_ops587_purge_counts' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), MusicProfile.deleteMany({}), UnclassifiedTrack.deleteMany({})]);
  for (const m of ['log', 'info', 'warn']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function spotifyLinkedUser() {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Date.now()}-${Math.random()}`, email: 't@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id);
}

// A profile as an older build stored it: Spotify rows, the footprint, artist ids, the baselines.
function legacySpotifyProfile(userId) {
  return {
    userId,
    topGenres: ['indie'], topArtists: ['A'], genreSet: ['indie'], knownArtistIds: ['art1'],
    tempoBaseline: 118, energy: 0.6, valence: 0.5, acousticness: 0.2, danceability: 0.7,
    library: [{ id: 't1', provider: 'spotify', uri: 'spotify:track:t1', artist: 'A', genres: ['indie'], artistIds: ['art1'] }],
    lastAnalyzed: new Date('2026-11-01T00:00:00Z'),
  };
}

describe('the OPS-587 purge plan counts, read from the runbook (#344 RA-1)', () => {
  it('P2–P7 read 0 and P8 reads 1 while a legacy top-level field survives; E1 reads 0', async () => {
    const blocks = runbookFilters();
    const tr = trOf(new Date());
    const user = await spotifyLinkedUser();
    await MusicProfile.create(legacySpotifyProfile(user._id));
    await buildProfile(String(user._id), user);
    // A field no current code writes and no selector tests survives the rebuild's $set.
    await MusicProfile.collection.updateOne({ userId: user._id }, { $set: { spotifyTopTracks: ['spotify:track:t1'] } });

    const c = await counts(blocks, tr);
    expect(c).toMatchObject({ ...ZEROES, P1: 1, P8: 1, E1: 0 });
  });

  it('a clean rebuild reads E1 = 1 = P1, and the legacy profile it replaced read E1 = 0', async () => {
    const blocks = runbookFilters();
    const user = await spotifyLinkedUser();
    await MusicProfile.create(legacySpotifyProfile(user._id));
    const tr = trOf(new Date());

    const before = await counts(blocks, tr);
    expect(before).toMatchObject({ P1: 1, P2: 1, P3: 1, P4: 1, P5: 1, P6: 0, P7a: 1, P7b: 0, E1: 0, P8: 0 });
    expect(before.L1).toBe(before.L2);

    await buildProfile(String(user._id), user);
    const after = await counts(blocks, tr);
    expect(after).toMatchObject({ ...ZEROES, P1: 1, P8: 1, E1: 1, X1: 0 });
    expect(after.L1).toBe(after.L2);
  });

  it('P8 negative control: a profile analysed before T_r reads P8 = 0', async () => {
    const blocks = runbookFilters();
    const user = await spotifyLinkedUser();
    await buildProfile(String(user._id), user);
    const tr = trOf(new Date(Date.now() + 10 * 60000)); // the next tap, 10 minutes after this rebuild
    const c = await counts(blocks, tr);
    expect(c).toMatchObject({ P1: 1, P8: 0, E1: 1, L1: 1, L2: 1 });
  });

  it('L1 = L2 proves the tool reads {"$date": …} as a date: a tool that passes it as a plain object reads L1 = 0', async () => {
    const blocks = runbookFilters();
    const user = await spotifyLinkedUser();
    await buildProfile(String(user._id), user);
    const asPlainJson = JSON.parse(blocks.L1);
    expect(await MusicProfile.collection.countDocuments(asPlainJson)).toBe(0);
    expect(await MusicProfile.collection.countDocuments(filter(blocks, 'L2'))).toBe(1);
    // A lastAnalyzed stored as a string is not a date: L2 then differs from P1, a STOP.
    await MusicProfile.collection.updateOne({ userId: user._id }, { $set: { lastAnalyzed: new Date().toISOString() } });
    const c = await counts(blocks, new Date());
    expect(c).toMatchObject({ P1: 1, L1: 0, L2: 0, E1: 0 });
  });

  it('P2 is the shipped selector, and P5 counts at least every row the JS predicate drops (NBSP, case, untagged)', async () => {
    const blocks = runbookFilters();
    expect(filter(blocks, 'P2')).toEqual(EJSON.parse(EJSON.stringify(spotifyDerivedProfileSelector(), { relaxed: false }), { relaxed: false }));
    const rows = [
      { id: 'a', provider: ' ' },
      { id: 'b', provider: 'SPOTIFY' },
      { id: 'c', provider: 'youtube_music', uri: ' Spotify:track:x' },
      { id: 'd' },
      { id: 'e', provider: 'youtube_music', canonicalKey: ' spotify:x' },
    ];
    for (const row of rows) {
      expect({ row: row.id, js: isSpotifyDerivedLibraryRow(row) }).toEqual({ row: row.id, js: true });
      await MusicProfile.collection.deleteMany({});
      await MusicProfile.collection.insertOne({ userId: new mongoose.Types.ObjectId(), library: [row] });
      expect({ row: row.id, P5: await MusicProfile.collection.countDocuments(filter(blocks, 'P5')) }).toEqual({ row: row.id, P5: 1 });
    }
    await MusicProfile.collection.deleteMany({});
    await MusicProfile.collection.insertOne({ userId: new mongoose.Types.ObjectId(), library: [{ id: 'y', provider: 'youtube_music', uri: 'youtube:v' }] });
    expect(await MusicProfile.collection.countDocuments(filter(blocks, 'P5'))).toBe(0);
  });

  it('U2 counts a Spotify-linked user by the token blob the status route reads, and 0 once the token is cleared', async () => {
    const blocks = runbookFilters();
    for (const id of Object.keys(blocks)) expect(() => filter(blocks, id)).not.toThrow();
    const user = await spotifyLinkedUser();
    expect(await User.collection.countDocuments(filter(blocks, 'U1'))).toBe(1);
    expect(await User.collection.countDocuments(filter(blocks, 'U2'))).toBe(1);
    expect(await User.collection.countDocuments(filter(blocks, 'U3'))).toBe(0);
    await User.collection.updateOne({ _id: user._id }, { $set: { spotifyToken: null } });
    expect(await User.collection.countDocuments(filter(blocks, 'U2'))).toBe(0);
  });

  it('X1 mirrors P5 over track.*', async () => {
    const blocks = runbookFilters();
    const uid = new mongoose.Types.ObjectId();
    await UnclassifiedTrack.collection.insertMany([
      { userId: uid, track: { id: 'a', provider: ' ' } },
      { userId: uid, track: { id: 'b', provider: 'youtube_music', recordingKey: 'SPOTIFY:x' } },
      { userId: uid, track: { id: 'y', provider: 'youtube_music', uri: 'youtube:v' } },
    ]);
    expect(await UnclassifiedTrack.collection.countDocuments(filter(blocks, 'X1'))).toBe(2);
  });
});
