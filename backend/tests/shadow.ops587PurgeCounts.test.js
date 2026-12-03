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
const http = require('http');
const https = require('https');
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
  return EJSON.parse(blocks[id].replace(/<T_r>/g, trText(tr)), { relaxed: false });
}
// The runbook's T_r text (#344 RA-13): YYYY-MM-DDTHH:MM:00Z, the minute and nothing finer.
function trText(tr) { return `${tr.toISOString().slice(0, 16)}:00Z`; }
const TR_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/;
const EXPECTED_IDS = ['E1', 'I1', 'L1', 'L2', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P6a', 'P6b', 'P7a', 'P7b', 'P8', 'U1', 'U2', 'U3', 'X1'];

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
  // No network egress from this test (#344): every HTTP(S) request and fetch throws. The in-memory
  // mongod is reached over the driver's own sockets, which these do not touch; it is started in
  // beforeAll, before this guard, so its first-run binary download is not blocked.
  const refuse = () => { throw new Error('network egress is refused in shadow.ops587PurgeCounts'); };
  for (const mod of [http, https]) for (const fn of ['request', 'get']) jest.spyOn(mod, fn).mockImplementation(refuse);
  if (typeof globalThis.fetch === 'function') jest.spyOn(globalThis, 'fetch').mockImplementation(async () => refuse());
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
    // The substituted text is exactly the format the runbook states.
    expect(fs.readFileSync(RUNBOOK, 'utf8')).toContain('written `YYYY-MM-DDTHH:MM:00Z`');
    expect(trText(tr)).toMatch(TR_FORMAT);
    expect(blocks.P8.replace(/<T_r>/g, trText(tr))).toContain(`"$date": "${trText(tr)}"`);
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
      { id: 'a', provider: '\u00a0' },
      { id: 'b', provider: 'SPOTIFY' },
      { id: 'c', provider: 'youtube_music', uri: ' Spotify:track:x' },
      { id: 'd' },
      { id: 'e', provider: 'youtube_music', canonicalKey: '\u00a0spotify:x' },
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

  it('the network guard refuses HTTP(S) and fetch inside a test', async () => {
    expect(() => https.get('https://example.test/')).toThrow(/network egress is refused/);
    expect(() => http.request('http://example.test/')).toThrow(/network egress is refused/);
    if (typeof globalThis.fetch === 'function') await expect(globalThis.fetch('https://example.test/')).rejects.toThrow(/network egress is refused/);
  });

  it('every json fence is a labelled block, each ID once, and the IDs are the expected set (#344 RA-11)', () => {
    const text = fs.readFileSync(RUNBOOK, 'utf8');
    const ids = [...text.matchAll(/```json ([A-Z][A-Za-z0-9]*)\r?\n/g)].map((m) => m[1]);
    const fences = text.split(/\r?\n/).filter((l) => /^```\s*json/i.test(l)).length;
    expect(fences).toBe(ids.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...EXPECTED_IDS].sort());
    expect(Object.keys(runbookFilters()).sort()).toEqual([...EXPECTED_IDS].sort());
  });

  it('P6, P6a, P6b, P7b and U3 each read 1 on their own seed (#344 RA-12)', async () => {
    const blocks = runbookFilters();
    const count = (id) => MusicProfile.collection.countDocuments(filter(blocks, id));
    const uid = new mongoose.Types.ObjectId();
    await MusicProfile.collection.insertOne({ userId: uid, library: [], topGenres: ['indie'], knownArtistIds: [] });
    expect({ P6: await count('P6'), P6a: await count('P6a'), P6b: await count('P6b') }).toEqual({ P6: 1, P6a: 1, P6b: 0 });
    await MusicProfile.collection.updateOne({ userId: uid }, { $set: { library: [{ id: 'y', provider: 'youtube_music', uri: 'youtube:v' }] } });
    expect({ P6: await count('P6'), P6a: await count('P6a'), P6b: await count('P6b'), P7b: await count('P7b') }).toEqual({ P6: 1, P6a: 0, P6b: 1, P7b: 0 });
    await MusicProfile.collection.updateOne({ userId: uid }, { $set: { instrumentalness: 0.3 } });
    expect(await count('P7b')).toBe(1);

    const user = await spotifyLinkedUser();
    expect(await User.collection.countDocuments(filter(blocks, 'U3'))).toBe(0);
    user.setToken('youtubeMusicToken', { accessToken: 'yt', refreshToken: 'yr', expiresAt: Date.now() + 3600e3 });
    await user.save();
    expect(await User.collection.countDocuments(filter(blocks, 'U3'))).toBe(1);
  });

  it('X1 mirrors P5 over track.*', async () => {
    const blocks = runbookFilters();
    const uid = new mongoose.Types.ObjectId();
    await UnclassifiedTrack.collection.insertMany([
      { userId: uid, track: { id: 'a', provider: '\u00a0' } },
      { userId: uid, track: { id: 'b', provider: 'youtube_music', recordingKey: 'SPOTIFY:x' } },
      { userId: uid, track: { id: 'y', provider: 'youtube_music', uri: 'youtube:v' } },
    ]);
    expect(await UnclassifiedTrack.collection.countDocuments(filter(blocks, 'X1'))).toBe(2);
  });

  // own:ops587-plan-c7: the run stopped at A0 on 2026-12-03 because production's MONGO_DB_NAME is
  // `test`. The amended C-7 names PROD_DB = `test` and rests on the boot guard: a production process
  // with MONGO_DB_NAME set boots only when its connection's name equals it.
  it('C-7 names PROD_DB = `test` and ties it to production through the boot guard and the deploy log', () => {
    const text = fs.readFileSync(RUNBOOK, 'utf8');
    const lines = text.split(/\r?\n/);
    const c7 = lines.find((l) => l.startsWith('| C-7 |'));
    expect(c7).toBeDefined();
    expect(c7).toContain('`PROD_DB` is `test`. ');
    expect(c7).toContain('assertDbName');
    expect(c7).toContain('`MongoDB connected [db=test]`');
    expect(c7).toContain('Stop if `MONGO_DB_NAME` is not `test`, if that log line is missing or names another database');
    // #346 RA-1: the cluster tie compares Railway's MONGO_URI host with the MCP's host (C-8).
    expect(c7).toMatch(/if the host in `MONGO_URI` differs from the MCP's host/);
    expect(text).not.toContain('If `PROD_DB` is `test` or empty, stop.');
    const step3 = lines.find((l) => l.startsWith('3. **Variables** tab'));
    expect(step3).toContain('`MongoDB connected`');
    expect(step3).toContain('the host in `MONGO_URI`');
    expect(step3).toContain('Never paste the URI.');

    const { assertDbName } = require('../app/config/db');
    const saved = { NODE_ENV: process.env.NODE_ENV, MONGO_DB_NAME: process.env.MONGO_DB_NAME };
    try {
      process.env.NODE_ENV = 'production';
      process.env.MONGO_DB_NAME = 'test';
      expect(() => assertDbName('test')).not.toThrow();
      expect(() => assertDbName('kokonada')).toThrow(/does not match/);
      delete process.env.MONGO_DB_NAME;
      expect(() => assertDbName('test')).toThrow(/default 'test' database/);
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  });
});
