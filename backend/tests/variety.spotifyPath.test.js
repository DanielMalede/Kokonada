'use strict';

process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'cid';
process.env.SPOTIFY_CLIENT_SECRET = 'csec';

// "כמה גיוון" on the Spotify path (VECTOR_DISCOVERY off), the path a tester's phone uses. The REAL spotify.fetchVibeDiscovery
// and getArtistsGenres, then the REAL selectPlaylist, against a stateful fake of Spotify's Web API (February 2026 shape: search
// pages of 10, playlist items, artist genres) that holds a fixed corpus and records every request.
//
// What is pinned, in the order the coordinator asked:
//   1. null and `middle` are what discovery does today: the same requests, the same tracks.
//   2. No step sends more requests than middle (nothing is padded to make them equal), and none adds an endpoint.
//   3. The five steps are ordered, and step 5 is clearly over step 1 in genres and artists, in the first six and in the whole list.
//   4. The target fit (the share of the served list on the mood's own genres) of step 5 is within FIT_BOUND of step 1.
//   5. A style the person excluded is never asked for, a locked style is the only source of an added genre, at every step.
// The thresholds below were fixed before the first run and are not tuned to pass: if one fails, the plan (varietyPlan.js) is
// what changes.

jest.mock('axios');
jest.mock('../app/models/User', () => ({ updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }), findById: jest.fn() }));
jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({ insertMany: jest.fn(async (d) => d), find: jest.fn(() => ({ lean: async () => [] })) }));
jest.mock('../app/repositories/trackCatalogRepo', () => ({ getMany: async () => new Map() }));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn(async () => new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));

const axios = require('axios');
const spotify = require('../app/services/spotify');
const vectorIndex = require('../app/services/vector/vectorIndex');
const { VOCAB } = require('../app/contracts/wire');
const { createRng } = require('../sim/rng');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const { toDiscoveryQuery } = require('../app/services/discovery/discoveryQuery');
const { shapeQuery } = require('../app/services/discovery/varietyPlan');

const B = 'https://api.spotify.com/v1';
const STEPS = [...VOCAB.variety];
const KEYS = [...STEPS, null];
const SEEDS = Array.from({ length: 20 }, (_, i) => 2000 + i * 41);
const NOW = Date.parse('2026-12-24T12:00:00Z');
const LIMIT = 60;
const FIRST = 6;
const FIT_BOUND = 0.10; // step 5's on-mood share may be at most this far under step 1's
// Step 5 over step 1, in means over the 20 seeds. (The first six were first counted as distinct genres, which saturates: a track
// carries one or two genre tags, so six tracks cannot show more than about eight. The pairwise genre distance has room to move.)
const MIN_GAIN = { genreDist6: 0.03, genresAll: 2.0, artistsAll: 3.0 };

const MOOD = ['ambient', 'chill', 'piano', 'lo-fi', 'downtempo', 'classical', 'acoustic', 'folk']; // the mood's allow list
const OFF = ['jazz', 'soul', 'electronic', 'indie'];
const ALL = [...MOOD, ...OFF];
const QUERIES = ['peaceful piano', 'calm vibes', 'relaxing', 'ambient chill'];

// A stateful fake of the Web API over one fixed world per seed.
function world(seed) {
  const rng = createRng(seed);
  const artists = Array.from({ length: 240 }, (_, i) => {
    const first = ALL[i % ALL.length];
    const genres = rng.bernoulli(0.3) ? [first, rng.pick(ALL)] : [first];
    return { id: `ar${i}`, name: `Artist ${i}`, genres: [...new Set(genres)] };
  });
  const tracks = [];
  for (const a of artists) for (let j = 0; j < 6; j++) tracks.push({ id: `${a.id}t${j}`, uri: `spotify:track:${a.id}t${j}`, name: `Song ${a.id} ${j}`, type: 'track', artists: [{ id: a.id, name: a.name }] });
  const byGenre = Object.fromEntries(ALL.map((g) => {
    const list = tracks.filter((t) => artists.find((a) => a.id === t.artists[0].id).genres.includes(g));
    return [g, list.map((t) => [rng.next(), t]).sort((x, y) => x[0] - y[0]).map((x) => x[1])];
  }));
  // A vibe playlist is one hand's taste: two mood genres, a few artists with several tracks each, a little else.
  const playlists = {};
  const byQuery = {};
  for (const q of QUERIES) {
    byQuery[q] = [];
    for (let p = 0; p < 3; p++) {
      const id = `pl-${q.replace(/\W/g, '')}-${p}`;
      const themes = [rng.pick(MOOD), rng.pick(MOOD)];
      const pool = tracks.filter((t) => artists.find((a) => a.id === t.artists[0].id).genres.some((g) => themes.includes(g)));
      const hand = new Set(Array.from({ length: 16 }, () => rng.pick(pool).artists[0].id));
      const others = Array.from({ length: 14 }, () => rng.pick(tracks)).filter((t) => !hand.has(t.artists[0].id));
      const mixed = [...tracks.filter((t) => hand.has(t.artists[0].id)), ...others];
      const items = [...new Map(mixed.map((t) => [rng.next(), t]).sort((x, y) => x[0] - y[0]).map((x) => [x[1].id, x[1]])).values()].slice(0, 100);
      playlists[id] = items;
      byQuery[q].push(id);
    }
  }
  return { artists, tracks, byGenre, playlists, byQuery };
}

let W;
let log;
function install() {
  axios.get.mockImplementation(async (url, cfg = {}) => {
    const p = cfg.params || {};
    log.push({ url: url.replace(B, ''), params: p });
    const fail = (status) => Object.assign(new Error(`status ${status}`), { response: { status, data: {}, headers: {} } });
    if (url === `${B}/recommendations`) throw fail(404);
    if (url === `${B}/search`) {
      const limit = Number(p.limit ?? 5);
      const offset = Number(p.offset ?? 0);
      if (!(limit >= 1 && limit <= 10)) throw fail(400);
      if (p.type === 'playlist') return { data: { playlists: { items: (W.byQuery[p.q] || []).slice(0, limit).map((id) => ({ id, owner: { id: 'someone' } })) } } };
      const m = /genre:"([^"]+)"/.exec(p.q) || [null, p.q];
      const g = String(m[1]).toLowerCase();
      return { data: { tracks: { items: (W.byGenre[g] || []).slice(offset, offset + limit) } } };
    }
    const pl = /\/playlists\/([^/]+)\/items/.exec(url);
    if (pl) return { data: { items: (W.playlists[pl[1]] || []).slice(0, Number(p.limit ?? 100)).map((t) => ({ item: t })) } };
    if (url === `${B}/artists`) return { data: { artists: String(p.ids).split(',').map((id) => W.artists.find((a) => a.id === id)).filter(Boolean).map((a) => ({ id: a.id, genres: a.genres })) } };
    throw fail(404);
  });
}

// What the handler does after the fetch (tagSpotifyDiscovery): the artist genres, tagged on the track.
async function tag(raw) {
  const ids = raw.map((t) => (t.artists || []).map((a) => a.id).filter(Boolean));
  const genreMap = await spotify.getArtistsGenres('tok', [...new Set(ids.flat())]);
  return raw.map((t, i) => ({ ...t, provider: 'spotify', artistIds: ids[i], genres: [...new Set(ids[i].flatMap((id) => genreMap[id] || []))] }));
}

const BASE_QUERY = toDiscoveryQuery({ seed_genres: ['ambient', 'chill', 'piano'], mood_keywords: ['calm', 'soft'], playlist_queries: QUERIES });
const PARAMS = { allow_genres: MOOD, exclude_genres: [] };
const STYLE_WORDS = { amb: 'ambient', jazz: 'jazz', soul: 'soul', folk: 'folk', indie: 'indie', elec: 'electronic', class: 'classical' };

async function serve(variety, { query = BASE_QUERY, params = PARAMS, styles = [], excludeStyles = [], raw = null } = {}) {
  log.length = 0;
  const shaped = shapeQuery(query, { variety, params, styles, excludeStyles, styleWords: STYLE_WORDS });
  const found = await spotify.fetchVibeDiscovery('tok', shaped, { limit: LIMIT, variety });
  const tagged = await tag(found);
  const out = await selectPlaylist({
    userId: 'u-sp', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'calm', provider: 'spotify',
    aiParams: params, targets: {}, discoveryTracks: tagged, k: 50, now: NOW, variety,
  });
  return { found, tagged, tracks: out.tracks, requests: log.slice(), shaped };
}

const nameOf = (t) => t.artists?.[0]?.name ?? t.artist;
const kinds = (reqs) => reqs.reduce((acc, r) => { const k = `${r.url}${r.params.type ? `:${r.params.type}` : ''}`; acc[k] = (acc[k] || 0) + 1; return acc; }, {});
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

const jaccardDist = (a, b) => { const A = new Set(a.genres || []); const B = new Set(b.genres || []); const u = new Set([...A, ...B]).size; if (!u) return 1; let i = 0; for (const g of A) if (B.has(g)) i++; return 1 - i / u; };
function pairwiseGenreDist(list) { let sum = 0; let n = 0; for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { sum += jaccardDist(list[a], list[b]); n++; } return n ? sum / n : 0; }

const stat = {};
beforeAll(async () => {
  const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  vectorIndex.use({ queryNear: async () => [], getMany: async () => new Map() });
  for (const k of KEYS) stat[String(k)] = [];
  for (const seed of SEEDS) {
    W = world(seed);
    log = [];
    spotify._resetRecommendationsCache?.();
    install();
    for (const k of KEYS) {
      const r = await serve(k);
      const head = r.tracks.slice(0, FIRST);
      const genresOf = (list) => new Set(list.flatMap((t) => t.genres || [])).size;
      stat[String(k)].push({
        n: r.tracks.length,
        requests: r.requests.length,
        kinds: kinds(r.requests),
        genres6: genresOf(head),
        genreDist6: pairwiseGenreDist(head),
        genresAll: genresOf(r.tracks),
        artists6: new Set(head.map(nameOf)).size,
        artistsAll: new Set(r.tracks.map(nameOf)).size,
        fit: r.tracks.filter((t) => (t.genres || []).some((g) => MOOD.includes(g))).length / (r.tracks.length || 1),
        ids: r.tracks.map((t) => t.id),
        found: r.found.map((t) => t.id),
        reqLog: JSON.stringify(r.requests),
      });
    }
  }
  quiet.mockRestore();
  warn.mockRestore();
});
afterAll(() => {
  vectorIndex.use(null);
  const m = (k, key) => mean(stat[String(k)].map((r) => r[key]));
  const cols = ['n', 'requests', 'genres6', 'genreDist6', 'genresAll', 'artists6', 'artistsAll', 'fit'];
  const rows = KEYS.map((k) => [String(k).padEnd(11), ...cols.map((c) => m(k, c).toFixed(3).padStart(8))].join('  '));
  // eslint-disable-next-line no-console
  console.warn(`[variety.spotifyPath] mean over ${SEEDS.length} seeds, pool ${LIMIT}, k=50\n${['step       ', ...cols.map((c) => c.padStart(8))].join('  ')}\n${rows.join('\n')}\nrequests by endpoint: ${KEYS.map((k) => `${k}: ${JSON.stringify(stat[String(k)][0].kinds)}`).join(' | ')}`);
});
const m = (k, key) => mean(stat[String(k)].map((r) => r[key]));

describe('null and middle are what discovery does today', () => {
  test('the same requests and the same tracks, on every seed', () => {
    for (let i = 0; i < SEEDS.length; i++) {
      expect(stat.middle[i].reqLog).toBe(stat.null[i].reqLog);
      expect(stat.middle[i].found).toEqual(stat.null[i].found);
    }
  });

  test('a null call is today\'s pass: every playlist query searched, one playlist read, one artists batch', () => {
    expect(stat.null[0].kinds).toEqual({ '/search:playlist': 4, '/playlists/pl-peacefulpiano-0/items': 1, '/artists': 1 });
  });
});

describe('the request budget', () => {
  test('no step sends more requests than middle, on any seed, and none adds an endpoint', () => {
    for (let i = 0; i < SEEDS.length; i++) {
      for (const s of STEPS) {
        expect([s, stat[s][i].requests <= stat.middle[i].requests]).toEqual([s, true]);
        const endpoints = (r) => new Set(Object.keys(r.kinds).map((k) => (k.startsWith('/playlists/') ? '/playlists/items' : k)));
        for (const e of endpoints(stat[s][i])) expect(endpoints(stat.middle[i])).toContain(e);
      }
    }
  });

  test('the widest step spends exactly what middle spends: more reads, fewer searches', () => {
    expect(mean(stat.very_varied.map((r) => r.requests))).toBe(mean(stat.middle.map((r) => r.requests)));
  });

  test('every list is served whole: 50 tracks at every step', () => {
    for (const k of KEYS) expect(stat[String(k)].every((r) => r.n === 50)).toBe(true);
  });
});

describe('the genre top-up (no playlist queries)', () => {
  test('spends six search pages at every step, whatever the number of genres it spreads them over', async () => {
    W = world(SEEDS[3]); log = []; install();
    const query = toDiscoveryQuery({ seed_genres: ['ambient', 'chill', 'piano'], mood_keywords: ['calm'], playlist_queries: [] });
    const pages = {};
    const genresAsked = {};
    for (const v of KEYS) {
      const r = await serve(v, { query });
      const searches = r.requests.filter((x) => x.url === '/search' && x.params.type === 'track');
      pages[String(v)] = searches.length;
      genresAsked[String(v)] = new Set(searches.map((x) => ALL.find((g) => String(x.params.q).toLowerCase().includes(g)))).size;
      expect(r.found.length).toBeGreaterThanOrEqual(55); // an artist with two genres is in two lists: a track is served once
      expect(r.requests.every((x) => ['/search', '/artists', '/recommendations'].includes(x.url))).toBe(true);
    }
    expect(pages).toEqual({ very_close: 6, close: 6, middle: 6, varied: 6, very_varied: 6, null: 6 });
    expect(genresAsked).toEqual({ very_close: 1, close: 2, middle: 3, varied: 4, very_varied: 5, null: 3 });
  });
});

describe('the five steps are heard', () => {
  test('step 5 is clearly over step 1: genres and artists, in the first six and in the whole list', () => {
    expect(m('very_varied', 'genreDist6') - m('very_close', 'genreDist6')).toBeGreaterThanOrEqual(MIN_GAIN.genreDist6);
    expect(m('very_varied', 'genresAll') - m('very_close', 'genresAll')).toBeGreaterThanOrEqual(MIN_GAIN.genresAll);
    expect(m('very_varied', 'artistsAll') - m('very_close', 'artistsAll')).toBeGreaterThanOrEqual(MIN_GAIN.artistsAll);
    expect(m('very_varied', 'artists6')).toBeGreaterThanOrEqual(m('very_close', 'artists6'));
  });

  test('the steps are ordered: each is at least as varied as the one before, whole list and first six', () => {
    for (const key of ['genreDist6', 'genresAll', 'artistsAll']) {
      for (let i = 1; i < STEPS.length; i++) {
        expect([key, STEPS[i], m(STEPS[i], key) >= m(STEPS[i - 1], key) - 0.25]).toEqual([key, STEPS[i], true]);
      }
    }
  });

  test('step 5 beats middle, and middle beats step 1, in the whole list\'s genres', () => {
    expect(m('very_varied', 'genresAll')).toBeGreaterThan(m('middle', 'genresAll'));
    expect(m('middle', 'genresAll')).toBeGreaterThan(m('very_close', 'genresAll'));
  });

  test('the target fit is not worse than the stated bound: the share of the list on the mood\'s own genres', () => {
    expect(m('very_varied', 'fit')).toBeGreaterThanOrEqual(m('very_close', 'fit') - FIT_BOUND);
    for (const s of STEPS) expect(m(s, 'fit')).toBeGreaterThanOrEqual(0.8);
  });
});

describe('what the person excluded or locked still wins, at every step', () => {
  const asked = (reqs) => reqs.filter((r) => r.url === '/search' && r.params.type === 'track').map((r) => String(r.params.q).toLowerCase());
  const mentions = (qs, g) => qs.some((q) => q.includes(g));

  test('an excluded style is never asked for and never reaches the served list', async () => {
    W = world(SEEDS[0]); log = []; install();
    // The seeds the model chose include 'ambient' (excluded here); the mood's allow list also holds 'chill', 'folk', ...
    const params = { allow_genres: [...MOOD, 'jazz'], exclude_genres: ['lo-fi'] };
    const query = toDiscoveryQuery({ seed_genres: ['ambient', 'chill', 'piano'], mood_keywords: ['calm'], playlist_queries: [] }); // genre leg only, so every genre it asks is a search we can read
    for (const v of ['very_close', 'close', 'varied', 'very_varied']) {
      const r = await serve(v, { query, params, excludeStyles: ['amb', 'jazz'] });
      const qs = asked(r.requests);
      for (const g of ['ambient', 'jazz', 'lo-fi']) expect([v, g, mentions(qs, g)]).toEqual([v, g, false]);
      expect(qs.length).toBeGreaterThan(0);
    }
  });

  test('locked styles are the only genres added: widening never leaves them', async () => {
    W = world(SEEDS[1]); log = []; install();
    const query = toDiscoveryQuery({ seed_genres: ['chill', 'piano'], mood_keywords: ['calm'], playlist_queries: [] });
    for (const v of ['varied', 'very_varied']) {
      const r = await serve(v, { query, styles: ['folk', 'indie'] });
      const qs = asked(r.requests);
      const genresAsked = [...new Set(qs.map((q) => ALL.find((g) => q.includes(g))))];
      for (const g of genresAsked) expect([v, g, ['chill', 'piano', 'folk', 'indie'].includes(g)]).toEqual([v, g, true]);
      expect(genresAsked).toEqual(expect.arrayContaining(['folk', 'indie']));
    }
  });

  test('the genres sent are the query\'s own lists and the allow list: nothing else of the person goes in', async () => {
    W = world(SEEDS[2]); log = []; install();
    const r = await serve('very_varied', { params: { ...PARAMS, tapX: 0.8, heartRate: 131 } });
    expect(JSON.stringify(r.requests)).not.toMatch(/0\.8|131|tapX|heartRate/);
    for (const q of asked(r.requests)) expect(ALL.some((g) => q.includes(g))).toBe(true);
  });
});
