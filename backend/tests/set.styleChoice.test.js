'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';
process.env.LLM_API_KEY = 'test-key-not-real';

// BE-835: the styles a person chose, and the ones they excluded, reach the music on every path of a build. A real set from set_start
// through the real handler, prompt, Spotify adapter and selection on a real Mongo; axios is the only fake (the model's answer, Spotify's pages
// and the genres of the artists). Each choice is built at each of the five variety steps and compared with the same step built with no style.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('axios');
const axios = require('axios');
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

jest.setTimeout(240000);
let stop;
let asked;
beforeAll(async () => {
  stop = await startMongo('kokonada_style_choice');
  vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() });
});
afterAll(async () => { vectorIndex.use(null); await stop(); });

// The artists of a playlist cycle through three genres, so a song's style is known (and can be excluded) for every one of them.
const GENRES = [['ambient'], ['jazz'], ['israeli rock']];
beforeEach(() => {
  live._resetMemory();
  spotify._resetProcessState();
  tailReserve.install();
  S.phones();
  axios.post.mockReset(); axios.get.mockReset(); axios.put.mockReset(); // the automock keeps its calls between tests: the fence check below reads every call
  axios.put.mockImplementation(async () => ({ data: {} }));
  asked = [];
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  axios.post.mockImplementation(async () => ({ data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.4, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['warm'], tempo_category: 'active' }) } }], usage: {} } }));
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
      return { data: { playlists: { items: [{ id: params.q.replace(/ /g, '_'), owner: { id: 'x' } }] } } };
    }
    if (path === '/search') { asked.push(`genre ${params.q}`); return { data: { tracks: { items: [] } } }; }
    if (path === '/artists') return { data: { artists: String(params.ids).split(',').map((id) => ({ id, genres: GENRES[Number(/(\d+)$/.exec(id)?.[1] ?? 0) % 3] })) } };
    return { data: { tracks: { items: [] } } };
  });
});
afterEach(async () => { await S.drain(); await tailReserve._drain(); handler._resetDebounceState(); jest.restoreAllMocks(); delete process.env.VECTOR_DISCOVERY; });

const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 10)); } };
let n = 0;
async function build({ variety = 'middle', dir = 'stay', styles = [], excludeStyles = [] }) {
  asked = [];
  const { userId } = await makeUser();
  const user = await User.findById(userId);
  user.setToken('spotifyToken', { accessToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3_600_000 });
  user.set({ musicProvider: 'spotify', spotifySessionPlaylistId: 'pl', spotifyScopes: 'playlist-modify-private' });
  await user.save();
  await MusicProfile.create({ userId, library: [], topGenres: [], lastAnalyzed: new Date() });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++n, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.35, y: 0.25 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect(s.ok).toBe(true);
  await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, plan: { ...p.plan, dir, variety, styles, excludeStyles } }), 900);
  const emitted = [];
  const socket = { id: `style-${n}`, data: { user: { _id: userId }, wire: 3 }, on: () => {}, emit: (ev, p) => emitted.push([ev, p]) };
  await handler.startSetGeneration(socket, { setId: s.setId, reqId: n });
  await until(() => emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
  const ready = emitted.find(([ev]) => ev === 'playlist_ready')?.[1];
  expect(ready).toBeTruthy();
  let pool = null;
  for (let i = 0; i < 400 && !pool; i += 1) { pool = await live.get(engine.keyOf.pendingPool(userId, s.setId)); if (!pool) await new Promise((r) => setTimeout(r, 10)); }
  await new Promise((r) => setTimeout(r, 50));
  return { ready, requests: [...asked], pool };
}

const STEPS = ['very_close', 'close', 'middle', 'varied', 'very_varied'];
const words = (r, kind) => r.requests.filter((x) => x.startsWith(`${kind} `)).map((x) => x.slice(kind.length + 1));

describe.each(STEPS)('at %s', (variety) => {
  test('no style: the same asks as ever (the control the other rows are compared with)', async () => {
    const r = await build({ variety });
    expect(words(r, 'search').join(' ')).not.toMatch(/israeli|jazz|folk/);
    expect(r.requests.length).toBeGreaterThan(0);
  });

  test('"only Hebrew rock" (israeli + rock): every playlist search begins with a chosen style, in no more requests than with no style', async () => {
    const none = await build({ variety });
    const r = await build({ variety, styles: ['isr', 'rock'] });
    const searches = words(r, 'search');
    expect(searches.length).toBeGreaterThan(0);
    for (const q of searches) expect(q).toMatch(/^(israeli|rock) /);
    expect(r.requests.length).toBeLessThanOrEqual(none.requests.length);
    expect(words(r, 'search').length).toBe(words(none, 'search').length);
  });

  test('two styles (jazz, folk): both are asked for in turn', async () => {
    const r = await build({ variety, styles: ['jazz', 'folk'] });
    const searches = words(r, 'search');
    for (const q of searches) expect(q).toMatch(/^(jazz|folk) /);
    if (searches.length > 1) expect(new Set(searches.map((q) => q.split(' ')[0])).size).toBe(2);
  });

  test('BE-897: a chosen style (rock) counts in the score: the head of the built set holds clearly more of its songs than the same build with none', async () => {
    const rockIn = (r) => r.pool.tracks.slice(0, 12).filter((t) => t.genres.join(' ').includes('rock')).length;
    const none = await build({ variety });
    const r = await build({ variety, styles: ['rock'] });
    expect(r.pool.tracks.some((t) => t.genres.length > 0)).toBe(true);
    expect(rockIn(r)).toBeGreaterThanOrEqual(rockIn(none) + 3);
  });

  test('an excluded style (ambient) is in no ask, and no song of that style is in the set or in the pool', async () => {
    const none = await build({ variety });
    const r = await build({ variety, excludeStyles: ['amb'] });
    expect(r.requests.join('\n')).not.toMatch(/ambient/);
    expect(r.requests.length).toBeLessThanOrEqual(none.requests.length);
    expect(r.pool.tracks.length).toBeGreaterThan(0);
    for (const t of r.pool.tracks) expect(t.genres.join(' ')).not.toMatch(/ambient/);
    expect(r.pool.tracks.some((t) => t.genres.length > 0)).toBe(true); // the songs' styles were known, so the filter had something to read
  });
});

test('a set that goes softer, with ambient excluded: the end\'s search is not "ambient chill", and holds no ambient song', async () => {
  const r = await build({ variety: 'middle', dir: 'down', excludeStyles: ['amb'] });
  expect(words(r, 'search')).toEqual(expect.arrayContaining(['deep focus', 'chill']));
  expect(r.requests.join('\n')).not.toMatch(/ambient/);
  for (const t of r.pool.tracks) expect(t.genres.join(' ')).not.toMatch(/ambient/);
});

test('a set that goes livelier, with a style chosen: the end\'s search begins with the first chosen style, and the start\'s too', async () => {
  const r = await build({ variety: 'middle', dir: 'up', styles: ['isr'] });
  expect(words(r, 'search')).toEqual(expect.arrayContaining(['israeli deep focus', 'israeli good vibes']));
});

test('the heart-free fence holds: Spotify is sent words, never the style keys or the exclusion list', async () => {
  const r = await build({ variety: 'varied', styles: ['isr'], excludeStyles: ['metal'] });
  expect(JSON.stringify(axios.get.mock.calls)).not.toMatch(/exclude_styles|excludeStyles/);
  expect(r.requests.length).toBeGreaterThan(0);
});
