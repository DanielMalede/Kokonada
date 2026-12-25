'use strict';

// "כמה גיוון" in vector discovery (docs/contracts OPEN-32). The pick of 30 from up to 180 candidates is the lever:
// with a variety, the candidates carry the audio features the band already reads, so the MMR similarity sees more
// than "same artist" and a sliver of genre. With no variety (the v2 path) nothing changes by a byte.

const vectorIndex = require('../app/services/vector/vectorIndex');
const mockCatalog = new Map();
jest.mock('../app/repositories/trackCatalogRepo', () => ({
  getMany: async (keys) => new Map(keys.filter((k) => mockCatalog.has(k)).map((k) => [k, mockCatalog.get(k)])),
}));
const mockFeatures = new Map();
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn() }));
const audioFeatureRepo = require('../app/repositories/audioFeatureRepo');
const svc = require('../app/services/discovery/discoveryVectorService');
const mmr = require('../app/services/selection/mmr');
const { VOCAB } = require('../app/contracts/wire');
const { withinBand } = require('../app/services/selection/biosonicBand');
const { featuresOf } = require('../app/services/features/featureProvider');

const STEPS = [...VOCAB.variety];
const N = 120;

// A fixed corpus: 120 tracks by 12 artists; feature clusters line up with the artists, scores fall slowly.
function build() {
  mockCatalog.clear();
  mockFeatures.clear();
  const hits = [];
  for (let i = 0; i < N; i++) {
    const artist = i % 12;
    const rk = `r${i}`;
    hits.push({ recordingKey: rk, canonicalKey: `c${i}`, score: 0.999 - i * 0.003 });
    mockCatalog.set(rk, { recordingKey: rk, canonicalKey: `c${i}`, uri: `spotify:track:${rk}`, title: `T${i}`, artist: `Artist ${artist}`, genres: [] });
    mockFeatures.set(rk, { recordingKey: rk, bpm: 70 + (i % 7) * 12, energy: 0.2 + (i % 5) * 0.15, valence: 0.3 + (i % 3) * 0.2, acousticness: 0.5, danceability: 0.5, source: 'api', confidence: 1 });
  }
  return hits;
}
const call = (extra = {}) => svc.find({ targetFeatures: { bpm: 100, energy: 0.5, valence: 0.5 }, excludeCanonicalKeys: new Set(), k: 30, minCosine: 0.3, budgetMs: 500, ...extra });

beforeEach(() => {
  const hits = build();
  vectorIndex.use({ queryNear: async () => hits.map((h) => ({ ...h })) });
  audioFeatureRepo.getMany.mockReset();
  audioFeatureRepo.getMany.mockImplementation(async (keys) => new Map(keys.filter((k) => mockFeatures.has(k)).map((k) => [k, mockFeatures.get(k)])));
  jest.spyOn(console, 'log').mockImplementation(() => {});
  delete process.env.DISCOVERY_BAND_AWARE;
});
afterEach(() => { vectorIndex.use(null); jest.restoreAllMocks(); delete process.env.DISCOVERY_BAND_AWARE; });

// What find() returned before this change, computed independently of the code under test: MMR at 0.7 over the
// score-ordered candidates with no features attached.
function today() {
  const cands = [];
  for (let i = 0; i < N; i++) {
    const m = mockCatalog.get(`r${i}`);
    cands.push({ track: { id: m.recordingKey, recordingKey: m.recordingKey, canonicalKey: m.canonicalKey, uri: m.uri, title: m.title, artist: m.artist, genres: [], isDiscovery: true }, total: 0.999 - i * 0.003 });
  }
  return mmr.select(cands, { k: 30, lambda: 0.7 }).map((s) => s.track);
}

describe('find({ variety })', () => {
  test('null variety is byte-identical to today', async () => {
    const expected = today();
    const omitted = await call();
    const nulled = await call({ variety: null });
    expect(JSON.stringify(omitted)).toBe(JSON.stringify(expected));
    expect(JSON.stringify(nulled)).toBe(JSON.stringify(expected));
    expect(audioFeatureRepo.getMany).not.toHaveBeenCalled(); // no extra read on the v2 path
    for (const t of nulled) expect(t).not.toHaveProperty('features');
  });

  test('a variety reads the features once and never leaks them into the tracks it returns', async () => {
    const out = await call({ variety: 'very_varied' });
    expect(audioFeatureRepo.getMany).toHaveBeenCalledTimes(1);
    expect(out).toHaveLength(30);
    for (const t of out) {
      expect(Object.keys(t).sort()).toEqual(['artist', 'canonicalKey', 'genres', 'id', 'isDiscovery', 'recordingKey', 'title', 'uri']);
    }
  });

  test('a failed feature read still serves: the same list the step gives with no features', async () => {
    audioFeatureRepo.getMany.mockRejectedValue(new Error('mongo down'));
    const failed = await call({ variety: 'middle' }); // lambda 0.7: with no features this is exactly today's pick
    expect(failed).toHaveLength(30);
    expect(JSON.stringify(failed)).toBe(JSON.stringify(today()));
    expect((await call({ variety: 'very_varied' }))).toHaveLength(30);
  });

  test('different steps pick differently, and the same step is deterministic', async () => {
    const a = (await call({ variety: 'very_close' })).map((t) => t.recordingKey);
    const b = (await call({ variety: 'very_varied' })).map((t) => t.recordingKey);
    expect(a).not.toEqual(b);
    expect((await call({ variety: 'very_varied' })).map((t) => t.recordingKey)).toEqual(b);
  });

  test('an unknown variety serves like null and never throws into the generation', async () => {
    const out = await call({ variety: 'wild' });
    expect(JSON.stringify(out)).toBe(JSON.stringify(today()));
  });

  test('no step serves a track below minCosine or outside the band', async () => {
    process.env.DISCOVERY_BAND_AWARE = 'true';
    const targets = { bpmCenter: 100, bpmWidth: 20, activityDriven: false, energyFloor: 0.3, energyCeiling: 0.8 };
    const floor = 0.5; // hits below 0.5 are the last third of the list
    const scoreOf = (rk) => 0.999 - Number(rk.slice(1)) * 0.003;
    for (const variety of STEPS) {
      const out = await call({ variety, targets, minCosine: floor });
      expect(out.length).toBeGreaterThan(0);
      for (const t of out) {
        expect([variety, t.recordingKey, scoreOf(t.recordingKey) >= floor]).toEqual([variety, t.recordingKey, true]);
        expect([variety, t.recordingKey, withinBand({ features: featuresOf(mockFeatures.get(t.recordingKey)) }, targets)]).toEqual([variety, t.recordingKey, true]);
      }
    }
  });

  test('the lambda each step uses is the one P-33 names', async () => {
    // docs/contracts/parameters.md P-33, written out: never read from the table under test
    const P33 = { very_close: 0.95, close: 0.85, middle: 0.7, varied: 0.5, very_varied: 0.3 };
    expect(STEPS).toEqual(Object.keys(P33));
    const spy = jest.spyOn(mmr, 'select');
    for (const variety of STEPS) {
      spy.mockClear();
      await call({ variety });
      expect([variety, spy.mock.calls[0][1].lambda]).toEqual([variety, P33[variety]]);
    }
    spy.mockClear();
    await call();
    expect(spy.mock.calls[0][1].lambda).toBe(0.7);
  });
});
