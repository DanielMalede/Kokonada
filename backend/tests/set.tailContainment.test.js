'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417 (compliance conditions 2c): the pool and its label stay where they belong. The label comes from the words of our own search, never
// from the track; it is in the set's own live-store key and nowhere else, and it goes with the set and with Spotify.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const momentRepo = require('../app/repositories/momentRepo');
const tailPool = require('../app/services/set/tailPool');
const { neighbourOf } = require('../app/services/moodDescriptors');
const User = require('../app/models/User');

jest.setTimeout(120000);
const APP = path.join(__dirname, '..', 'app');
let stop;
let phones;
beforeAll(async () => { stop = await startMongo('kokonada_tail_containment'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); phones = S.phones(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : e.name.endsWith('.js') ? [p] : [];
});
const code = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const rel = (p) => path.relative(APP, p).split(path.sep).join('/');

test('after a whole set with presses, neither side nor level is in Mongo, on the wire, in a log line, or left in the live store', async () => {
  const lines = [];
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation((...a) => { lines.push(a.join(' ')); });
  const { userId } = await makeUser();
  const setId = await S.playing(userId);
  await S.reserve(userId, setId);
  const ack = await S.press(userId, setId, 'softer');
  await S.boundary(userId, setId, 1);
  const view = await engine.getSetView({ userId, setId });
  await S.drain();
  expect(phones.sent.length).toBeGreaterThan(0);
  expect(JSON.stringify([ack, view, phones.sent])).not.toMatch(/"(?:side|level|noSide|features|canonicalKey|genres)"/);
  expect(JSON.stringify(await S.pool(userId, setId))).toMatch(/"level":0.1/); // it was there to leak
  await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } });
  const db = mongoose.connection.db;
  for (const { name } of await db.listCollections().toArray()) {
    for (const doc of await db.collection(name).find({}).toArray()) expect([name, JSON.stringify(doc)]).toEqual([name, expect.not.stringMatching(/"(?:side|level|noSide)"/)]);
  }
  expect(await live.keys(`set:live:${userId}:`)).toEqual([]);
  expect(lines.join('\n')).not.toMatch(/Song |spotify:track|0\.1\b/);
});

test('no stored model has a field for them', () => {
  for (const p of walk(path.join(APP, 'models'))) if (!rel(p).endsWith('encryptedField.js')) require(p);
  const fields = Object.values(mongoose.models).flatMap((m) => Object.keys(m.schema.paths).map((f) => `${m.modelName}.${f}`));
  expect(fields.length).toBeGreaterThan(50);
  expect(fields.filter((f) => /(^|\.)(noSide|side)$/.test(f))).toEqual([]);
  for (const model of ['AudioFeature', 'MomentTracks', 'LearningRow', 'Moment', 'MomentRow']) expect(fields.filter((f) => f.startsWith(`${model}.`) && /level$/.test(f))).toEqual([]);
});

test('only the set\'s own modules read the pool, and no prompt builder, feature store, ledger or learning module does', () => {
  const readers = walk(APP).filter((p) => /tailPool|livePool|pendingPool|poolKeyOf|neighbourOf|noSide/.test(code(p))).map(rel).sort();
  expect(readers).toEqual([
    'services/moodDescriptors.js', 'services/set/lineOrder.js', 'services/set/setEngine.js', 'services/set/tailPick.js', 'services/set/tailReserve.js',
  ]);
  for (const f of readers) for (const call of code(path.join(APP, f)).match(/console\.\w+\([^\n]*/g) || []) expect(call).not.toMatch(/level|title|artist|uri|setId|uid|userId/);
});

test('the label is the mood of our own search: the same for any track, whatever its title, artist, genres or popularity', () => {
  const { level } = neighbourOf('uplift', -1);
  const loud = { id: 'x'.repeat(22), uri: `spotify:track:${'x'.repeat(22)}`, name: 'LOUD METAL RAGE', artists: [{ name: 'Fury' }], genres: ['metal'], popularity: 99, energy: 0.99 };
  expect(tailPool.poolTrack(loud, { ...loud, level, side: -1 })).toMatchObject({ level: 0.2, side: -1 });
  expect(tailPool.poolTrack(loud)).not.toHaveProperty('level'); // nothing is made up from the track
});

test('a disconnect drops the songs held at once, also when the set itself could not be ended', async () => {
  const { userId } = await makeUser();
  await User.collection.updateOne({ email: (await User.findById(userId)).email }, { $set: { spotifyToken: null } });
  const setId = await S.playing(userId);
  await S.reserve(userId, setId);
  jest.spyOn(momentRepo, 'endMoment').mockRejectedValueOnce(new Error('store down'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await require('../app/services/privacy/spotifyErasure').purgeSpotifyData(userId);
  expect(await S.pool(userId, setId)).toBeNull();
});

test('a later set starts with its own songs only', async () => {
  const { userId } = await makeUser();
  const first = await S.playing(userId);
  await S.reserve(userId, first);
  await engine.end({ userId, payload: { v: 3, setId: first, reason: 'completed' } });
  const second = await S.playing(userId);
  expect((await S.pool(userId, second)).tracks).toHaveLength(12);
});
