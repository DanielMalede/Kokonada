'use strict';

process.env.NODE_ENV = 'test';

// V3 — the proof that "כמה גיוון" is heard, and the calibration of P-33. The REAL find() then the REAL
// selectPlaylist(), with the vector index, the catalogue and the audio features faked at their repository
// boundary (stateful in-memory fakes holding a fixed corpus, never a stub that answers the test's question).
// 20 fixed seeds, 180 candidates, 40 artists, scores 0.95 to 0.999. The same corpus goes through each step.
//
// Metric: the mean pairwise `1 - defaultSimilarity` over the served list, with the features attached (the
// similarity MMR itself uses), plus the number of distinct artists; and an independent one, the mean pairwise
// distance in the normalised feature space, which no selector term optimises. "Closeness to the target" is the
// mean index score of the served tracks.
// If a threshold below fails, the answer is to tune the lambdas in services/selection/variety.js, not this file.

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({
  insertMany: jest.fn(async (d) => d),
  find: jest.fn(() => ({ lean: async () => [] })),
}));
const mockCatalog = new Map();
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  getMany: async (keys) => new Map(keys.filter((k) => mockCatalog.has(k)).map((k) => [k, mockCatalog.get(k)])),
}));
const mockFeatures = new Map();
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn(async (keys) => new Map(keys.filter((k) => mockFeatures.has(k)).map((k) => [k, mockFeatures.get(k)]))),
  upsertMany: jest.fn(),
  missingKeys: jest.fn(),
}));

const vectorIndex = require('../app/services/vector/vectorIndex');
const { VOCAB } = require('../app/contracts/wire');
const { createRng } = require('../sim/rng');
const perf = require('../jest/perfBudget');
const { find } = require('../app/services/discovery/discoveryVectorService');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const { defaultSimilarity } = require('../app/services/selection/mmr');
const { featuresOf } = require('../app/services/features/featureProvider');

jest.setTimeout(240000);

const STEPS = [...VOCAB.variety];
const SEEDS = Array.from({ length: 20 }, (_, i) => 1000 + i * 37);
const CANDIDATES = 180;
const ARTISTS = 40;
const K_DISCOVERY = 30;
const FIRST = 6; // what a 20-minute set hears: no server code trims the list to the set length
const GAIN_MIN = 0.05; // the plan's starting threshold, never lowered to pass
const NOW = Date.parse('2026-12-23T12:00:00Z');
const T0 = { bpm: 110, energy: 0.55, valence: 0.5, acousticness: 0.4, danceability: 0.6 };

// One corpus per seed. Features scatter around the target; the index score falls with the distance from it, so
// the closest tracks are also the most similar to one another: variety has something real to pay for.
function corpus(seed, n = CANDIDATES) {
  const rng = createRng(seed);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const f = {
      bpm: Math.max(50, Math.min(200, T0.bpm + rng.gaussian() * 28)),
      energy: Math.max(0, Math.min(1, T0.energy + rng.gaussian() * 0.2)),
      valence: Math.max(0, Math.min(1, T0.valence + rng.gaussian() * 0.2)),
      acousticness: Math.max(0, Math.min(1, T0.acousticness + rng.gaussian() * 0.2)),
      danceability: Math.max(0, Math.min(1, T0.danceability + rng.gaussian() * 0.15)),
    };
    const dist = Math.hypot((f.bpm - T0.bpm) / 60, f.energy - T0.energy, f.valence - T0.valence, f.acousticness - T0.acousticness, f.danceability - T0.danceability);
    rows.push({ i, f, dist, artist: rng.int(ARTISTS) });
  }
  const order = [...rows].sort((a, b) => a.dist - b.dist);
  order.forEach((r, rank) => { r.score = 0.999 - 0.049 * (rank / (n - 1)); });
  return rows;
}

function load(rows) {
  mockCatalog.clear();
  mockFeatures.clear();
  for (const r of rows) {
    const rk = `r${r.i}`;
    mockCatalog.set(rk, { recordingKey: rk, canonicalKey: `c${r.i}`, uri: `spotify:track:s${r.i}`, title: `T${r.i}`, artist: `Artist ${r.artist}`, genres: [] });
    mockFeatures.set(rk, { recordingKey: rk, ...r.f, source: 'api', confidence: 1 });
  }
  const hits = rows.map((r) => ({ recordingKey: `r${r.i}`, canonicalKey: `c${r.i}`, score: r.score }));
  // getMany: the pipeline reads each track's embedding from the same index; none is stored here, so similarity stays on features.
  vectorIndex.use({ queryNear: async () => hits.map((h) => ({ ...h })), getMany: async () => new Map() });
  return new Map(rows.map((r) => [`r${r.i}`, r]));
}

async function serve(variety) {
  const found = await find({ variety, targetFeatures: T0, excludeCanonicalKeys: new Set(), k: K_DISCOVERY, minCosine: 0.3, budgetMs: 2000 });
  const out = await selectPlaylist({
    userId: 'u-golden', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'calm', provider: 'spotify',
    aiParams: {}, targets: {}, discoveryTracks: found, k: 50, now: NOW, variety,
  });
  return out.tracks;
}

const dim = (f) => [f.bpm / 100, f.energy, f.valence, f.acousticness, f.danceability];
function pairwise(list, fn) {
  let sum = 0; let n = 0;
  for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { sum += fn(list[a], list[b]); n++; }
  return n ? sum / n : 0;
}
function metrics(tracks, byKey) {
  const withF = tracks.map((t) => ({ ...t, features: featuresOf(mockFeatures.get(t.recordingKey)) }));
  const simDist = (a, b) => 1 - defaultSimilarity(a, b);
  const featDist = (a, b) => Math.hypot(...dim(a.features).map((v, i) => v - dim(b.features)[i]));
  const head = withF.slice(0, FIRST);
  return {
    n: tracks.length,
    dist: pairwise(withF, simDist),
    featDist: pairwise(withF, featDist),
    artists: new Set(tracks.map((t) => t.artist)).size,
    dist6: pairwise(head, simDist),
    artists6: new Set(head.map((t) => t.artist)).size,
    target: tracks.reduce((s, t) => s + byKey.get(t.recordingKey).score, 0) / (tracks.length || 1),
  };
}

const results = {}; // step -> metrics per seed
const KEYS = [...STEPS, null];
beforeAll(async () => {
  const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
  for (const k of KEYS) results[String(k)] = [];
  for (const seed of SEEDS) {
    const byKey = load(corpus(seed));
    for (const k of KEYS) results[String(k)].push(metrics(await serve(k), byKey));
  }
  quiet.mockRestore(); // only the console: the repository fakes must keep answering
});
afterAll(() => { vectorIndex.use(null); });

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const avg = (step, key) => mean(results[String(step)].map((m) => m[key]));

afterAll(() => {
  const rows = KEYS.map((k) => [String(k).padEnd(11), ...['dist', 'featDist', 'artists', 'dist6', 'artists6', 'target'].map((m) => avg(k, m).toFixed(4))].join('  '));
  // eslint-disable-next-line no-console
  console.warn(`[variety.golden] mean over ${SEEDS.length} seeds, ${CANDIDATES} candidates, ${ARTISTS} artists\n${['step       ', 'dist  ', 'featDist', 'artists', 'dist6  ', 'artists6', 'target '].join('  ')}\n${rows.join('\n')}`);
});

describe('variety is heard, and costs closeness to the target in the right order', () => {
  test('every step serves a full list of the discovery pick', () => {
    for (const k of KEYS) for (const m of results[String(k)]) expect(m.n).toBe(K_DISCOVERY);
  });

  test('step 5 is more varied than step 1 on the same inputs', () => {
    const gains = results.very_varied.map((m, i) => m.dist - results.very_close[i].dist);
    expect(mean(gains)).toBeGreaterThanOrEqual(GAIN_MIN);
    for (const g of gains) expect(g).toBeGreaterThanOrEqual(0);
    const artistGain = results.very_varied.map((m, i) => m.artists - results.very_close[i].artists);
    for (const g of artistGain) expect(g).toBeGreaterThanOrEqual(0);
  });

  test('the mean does not fall from one step to the next', () => {
    for (let i = 1; i < STEPS.length; i++) {
      expect([STEPS[i], avg(STEPS[i], 'dist') >= avg(STEPS[i - 1], 'dist')]).toEqual([STEPS[i], true]);
      expect([STEPS[i], avg(STEPS[i], 'artists') >= avg(STEPS[i - 1], 'artists')]).toEqual([STEPS[i], true]);
    }
  });

  test('step 1 is closer to the target than step 5', () => {
    expect(avg('very_close', 'target')).toBeGreaterThan(avg('very_varied', 'target'));
    for (let i = 1; i < STEPS.length; i++) expect(avg(STEPS[i], 'target')).toBeLessThanOrEqual(avg(STEPS[i - 1], 'target'));
  });

  test('the first six tracks are no less varied at step 5 than at step 1, on every seed', () => {
    results.very_varied.forEach((m, i) => expect(m.dist6).toBeGreaterThanOrEqual(results.very_close[i].dist6));
  });

  test('the feature-space distance, which no selector term optimises, agrees', () => {
    expect(avg('very_varied', 'featDist')).toBeGreaterThan(avg('very_close', 'featDist'));
  });
});

describe('the selection budget', () => {
  test('very_varied over 500 candidates stays inside the budget', async () => {
    load(corpus(4242, 500));
    const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
    // The same corpus with no variety, measured alongside: the cost of the step is read against today's, not alone.
    const base = await perf.measure(() => serve(null), { label: 'selection.variety.none.500', samples: 5, warmup: 2 });
    const m = await perf.measure(() => serve('very_varied'), { label: 'selection.variety.very_varied.500', samples: 5, warmup: 2 });
    quiet.mockRestore(); // only the console: the repository fakes must keep answering
    // eslint-disable-next-line no-console
    console.warn(perf.recordLine(base, perf.COLLAPSE_BUDGET_MS));
    perf.expectWithinBudget(m, { budgetMs: perf.COLLAPSE_BUDGET_MS, strictMs: perf.SLO_MS });
  });
});

// The tester build's server runs without Atlas vector search (VECTOR_DISCOVERY off): candidates come from Spotify's
// playlists and genre search, at most DISCOVERY_FETCH_LIMIT (60) of them, tagged with artist and genres only. No audio
// feature reaches the selector from this path, so the similarity MMR sees is "same artist" and 0.3 x genre overlap.
// This block MEASURES what the five steps do there, with the same metric as above (nothing is attached: the featureless
// branch of defaultSimilarity). It is the evidence behind the report, and it pins that the steps never make the list
// less varied.
describe('the Spotify path (no audio features): what the five steps do', () => {
  const GENRES = ['pop', 'indie pop', 'rock', 'alt rock', 'folk', 'jazz', 'soul', 'r&b', 'hip hop', 'electronic', 'house', 'ambient', 'classical', 'latin'];
  const POOL = 60;
  const spotifyPool = (seed) => {
    const rng = createRng(seed);
    const artists = Array.from({ length: 24 }, (_, a) => ({
      name: `Spotify Artist ${a}`,
      genres: rng.bernoulli(0.2) ? [] : Array.from(new Set(Array.from({ length: 1 + rng.int(3) }, () => rng.pick(GENRES)))),
    }));
    return Array.from({ length: POOL }, (_, i) => {
      const a = artists[rng.int(artists.length)];
      return { id: `sp${i}`, provider: 'spotify', uri: `spotify:track:sp${i}`, title: `S${i}`, artist: a.name, genres: [...a.genres], isDiscovery: true };
    });
  };
  const stat = {};
  beforeAll(async () => {
    mockFeatures.clear();
    const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
    for (const k of KEYS) stat[String(k)] = [];
    for (const seed of SEEDS) {
      const pool = spotifyPool(seed);
      for (const k of KEYS) {
        const out = await selectPlaylist({
          userId: 'u-golden', musicProfile: { library: [], lastAnalyzed: new Date(NOW) }, moodKey: 'calm', provider: 'spotify',
          aiParams: {}, targets: {}, discoveryTracks: pool.map((t) => ({ ...t })), k: 50, now: NOW, variety: k,
        });
        const t = out.tracks;
        const head = t.slice(0, FIRST);
        const dist = (a, b) => 1 - defaultSimilarity(a, b);
        stat[String(k)].push({
          n: t.length,
          dist: pairwise(t, dist),
          artists: new Set(t.map((x) => x.artist)).size,
          dist6: pairwise(head, dist),
          artists6: new Set(head.map((x) => x.artist)).size,
          genres6: new Set(head.flatMap((x) => x.genres)).size,
        });
      }
    }
    quiet.mockRestore(); // only the console: the repository fakes must keep answering
  });
  const m = (k, key) => mean(stat[String(k)].map((r) => r[key]));
  afterAll(() => {
    const rows = KEYS.map((k) => [String(k).padEnd(11), ...['n', 'dist', 'artists', 'dist6', 'artists6', 'genres6'].map((x) => m(k, x).toFixed(4))].join('  '));
    // eslint-disable-next-line no-console
    console.warn(`[variety.golden] SPOTIFY PATH mean over ${SEEDS.length} seeds, ${POOL} candidates, k=50\n${['step       ', 'n     ', 'dist  ', 'artists', 'dist6  ', 'artists6', 'genres6'].join('  ')}\n${rows.join('\n')}`);
  });

  test('the five steps never make the served list or its first six less varied', () => {
    for (let i = 1; i < STEPS.length; i++) {
      expect([STEPS[i], m(STEPS[i], 'dist6') >= m(STEPS[i - 1], 'dist6') - 1e-9]).toEqual([STEPS[i], true]);
    }
  });
});
