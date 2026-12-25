'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';
process.env.LLM_API_KEY = 'test-key-not-real';

// BE-815 end to end: a real set from set_start through the real handler, prompt, Spotify adapter and selection on a real Mongo,
// to the songs the phone gets and the pool a press reads. axios is the only fake: the model's answer and Spotify's pages.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('axios');
const axios = require('axios');
const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { idOf } = require('./helpers/tailFixtures');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const spotify = require('../app/services/spotify');
const vectorIndex = require('../app/services/vector/vectorIndex');
const tailReserve = require('../app/services/set/tailReserve');
const handler = require('../app/sockets/biometricHandler');
const User = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');

jest.setTimeout(120000);
let stop;
let asked;
let prompts;
let empty;
let written;
beforeAll(async () => {
  stop = await startMongo('kokonada_slope_build');
  vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() });
});
afterAll(async () => { vectorIndex.use(null); await stop(); });
beforeEach(() => {
  live._resetMemory();
  spotify._resetProcessState();
  tailReserve.install();
  S.phones();
  written = [];
  axios.put.mockImplementation(async (url, body) => { written.push(body.uris); return { data: {} }; });
  asked = []; prompts = []; empty = new Set();
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  axios.post.mockImplementation(async (url, body) => {
    prompts.push(JSON.stringify(body.messages ?? ''));
    return { data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.4, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['warm'], tempo_category: 'active' }) } }], usage: {} } };
  });
  axios.get.mockImplementation(async (url, { params = {} } = {}) => {
    const path = url.replace('https://api.spotify.com/v1', '');
    const pl = /\/playlists\/([^/]+)\/items/.exec(path)?.[1];
    if (pl) {
      asked.push(`read ${pl}`);
      const words = pl.replace(/_/g, '');
      return { data: { items: Array.from({ length: 60 }, (_, i) => ({ item: { id: idOf(`${words}${i + 10}`), uri: `spotify:track:${idOf(`${words}${i + 10}`)}`, type: 'track', name: `Song ${words} ${i}`, artists: [{ id: `${words}a${i}`, name: `${words} artist ${i}` }] } })) } };
    }
    if (path === '/search' && params.type === 'playlist') {
      asked.push(`search ${params.q}`);
      return { data: { playlists: { items: empty.has(params.q) ? [] : [{ id: params.q.replace(/ /g, '_'), owner: { id: 'x' } }] } } };
    }
    if (path === '/artists') return { data: { artists: [] } };
    return { data: { tracks: { items: [] } } };
  });
});
afterEach(async () => { await S.drain(); await tailReserve._drain(); handler._resetDebounceState(); jest.restoreAllMocks(); delete process.env.VECTOR_DISCOVERY; });

const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 10)); } };
let n = 0;
async function build({ dir, setLenMin = 40, hrBias = 0 }) {
  const { userId } = await makeUser();
  const user = await User.findById(userId);
  user.setToken('spotifyToken', { accessToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3_600_000 });
  user.set({ musicProvider: 'spotify', spotifySessionPlaylistId: 'pl', spotifyScopes: 'playlist-modify-private' });
  await user.save();
  await MusicProfile.create({ userId, library: [], topGenres: [], lastAnalyzed: new Date() });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++n, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.35, y: 0.25 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, hrBias, plan: { ...p.plan, dir, setLenMin } }), 900);
  const emitted = [];
  const socket = { id: `slope-${n}`, data: { user: { _id: userId }, wire: 3 }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  await handler.startSetGeneration(socket, { setId: s.setId, reqId: n });
  await until(() => emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
  const ready = emitted.find(([ev]) => ev === 'playlist_ready')?.[1];
  expect(ready).toBeTruthy();
  await until(async () => (await live.get(engine.keyOf.pendingPool(userId, s.setId))) !== null);
  await new Promise((r) => setTimeout(r, 50));
  return { userId, setId: s.setId, ready, pool: await live.get(engine.keyOf.pendingPool(userId, s.setId)) };
}
const heard = (ready, words, count) => ready.tracks.slice(0, count).map((t) => (t.title.startsWith(`Song ${words}`) ? 'E' : 'S')).join('');

test('a 40-minute set that goes softer: the phone gets the start\'s mood first and the end\'s mood inside its 12 songs', async () => {
  const { ready } = await build({ dir: 'down' });
  expect(heard(ready, 'ambientchill', 12)).toBe('SSSSSESEEEEE');
  expect(ready.tracks).toHaveLength(50);
  expect(asked).toEqual(['search deep focus', 'read deep_focus', 'search ambient chill', 'read ambient_chill']);
  expect(JSON.stringify(ready)).not.toMatch(/"(?:side|level|slope)"/);
  expect(prompts.join()).not.toMatch(/ambient chill|slope/);
});

test('the order is final before anything reads it: the phone, the pool a press reads and Spotify\'s playlist hold the same one', async () => {
  const { ready, pool } = await build({ dir: 'down' });
  const uris = ready.tracks.map((t) => t.uri);
  expect(pool.tracks.map((t) => t.uri)).toEqual(uris);
  expect(written).toEqual([uris]);
  expect(pool.tracks.slice(0, 12).map((t) => t.side)).toEqual([0, 0, 0, 0, 0, -1, 0, -1, -1, -1, -1, -1]);
});

test('going softer, one "softer" in the last third has nothing softer to bring: changed:false, and no song moves', async () => {
  const { userId, setId } = await build({ dir: 'down' });
  await S.play(userId, setId);
  await tailReserve._drain();
  for (let i = 1; i <= 8; i += 1) await S.boundary(userId, setId, i);
  const before = (await S.state(userId, setId)).order;
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: false });
  expect((await S.state(userId, setId)).order).toEqual(before);
});

test.each([[20, 'SSSEEE'], [60, 'SSSSSSSESESEEEEEEE']])('%i minutes, going livelier: the end is heard inside the set', async (setLenMin, line) => {
  const { ready } = await build({ dir: 'up', setLenMin });
  expect(heard(ready, 'goodvibes', line.length)).toBe(line);
});

test.each(['stay', 'auto'])('%s: today\'s requests, and no song has a side', async (dir) => {
  const { pool } = await build({ dir });
  expect(asked).toEqual(['search deep focus', 'search instrumental study', 'search concentration', 'search focus flow', 'read deep_focus']);
  expect(pool.tracks.every((t) => t.side === 0)).toBe(true);
});

test('the end\'s playlist is not found: a level set, whole, in its own order', async () => {
  empty.add('ambient chill');
  const { ready, pool } = await build({ dir: 'down' });
  expect(ready.tracks).toHaveLength(50);
  expect(pool.tracks.every((t) => t.side === 0)).toBe(true);
});

test('a line that a heart rate moved asks Spotify the same and orders the songs the same', async () => {
  const a = await build({ dir: 'down' });
  const first = asked; asked = [];
  const b = await build({ dir: 'down', hrBias: -0.12 });
  expect(asked).toEqual(first);
  expect(b.ready.tracks.map((t) => t.id)).toEqual(a.ready.tracks.map((t) => t.id));
});

test('with vector discovery on, no slope is asked of Spotify', async () => {
  process.env.VECTOR_DISCOVERY = 'true';
  await build({ dir: 'down' }).catch(() => {});
  expect(asked.filter((r) => /ambient chill/.test(r))).toEqual([]);
});

test('the pool knows the end\'s songs, so the reserve asks only for the other side, and softer then has songs at once', async () => {
  const { userId, setId, pool } = await build({ dir: 'down' });
  const ends = pool.tracks.filter((t) => t.side === -1);
  expect(ends.length).toBeGreaterThan(15);
  expect(ends.every((t) => t.level === 0.1)).toBe(true);
  asked = [];
  await S.play(userId, setId);
  await tailReserve._drain();
  expect(asked).toEqual(['search good vibes', 'read good_vibes']);
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: true });
});

test('neither side nor level nor the slope is stored: every collection after the build and the start', async () => {
  const { userId, setId } = await build({ dir: 'down' });
  await S.play(userId, setId);
  await tailReserve._drain();
  await new Promise((r) => setTimeout(r, 200));
  const db = mongoose.connection.db;
  for (const { name } of await db.listCollections().toArray()) for (const doc of await db.collection(name).find({}).toArray()) expect([name, JSON.stringify(doc)]).toEqual([name, expect.not.stringMatching(/"(?:side|level|slope)"/)]);
});
