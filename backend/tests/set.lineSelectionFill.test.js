'use strict';

process.env.NODE_ENV = 'test';

// RA-14 (#379 at 9b1639b): BE-584 gives a set's selection the line's energy window instead of the mood band. The
// band is un-relaxable (biosonicBand.filterBand widens only at a literal zero), so a narrower window could thin a
// set's playlist. Here the REAL selection pipeline (selectPlaylist) and the REAL targets builder run over fixture
// libraries whose every track has measured features: at line starts 0.2, 0.5 and 0.8, flat and falling, the line's
// playlist holds as many tracks as the plain band's, up to k. Faked: the serve ledger, the feature store and the
// vector index (data sources), never the code under test.

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/services/ledger/serveLedger', () => ({
  recordServes: jest.fn(),
  hardExcluded: jest.fn().mockResolvedValue(new Set()),
  moodExcluded: jest.fn().mockResolvedValue(new Set()),
  getExposure: jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn().mockResolvedValue({ upserted: 0 }),
  queryNear: jest.fn().mockResolvedValue([]),
  use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn(),
  missingKeys: jest.fn(),
}));

const featureRepo = require('../app/repositories/audioFeatureRepo');
const { selectPlaylist } = require('../app/services/selection/pipeline');
const { buildTargets } = require('../app/services/generation/targetsBuilder');

const NOW = Date.UTC(2026, 11, 17, 9);
const K = 50;

// n tracks, each its own artist, energies spread evenly over [0, 1] (or bunched in the middle), the tempo at the
// band's centre so only energy decides.
function fixture(n, { bpm, shape = 'even' }) {
  const library = [];
  const features = new Map();
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const energy = shape === 'even' ? u : 0.5 + (u - 0.5) * 0.6; // 'middle': [0.2, 0.8]
    library.push({ id: `t${i}`, provider: 'spotify', name: `Song ${i}`, artist: `Artist${i}`, genres: ['pop'], affinity: 5, uri: `spotify:track:t${i}` });
    features.set(`spotify:t${i}`, { bpm, energy, valence: 0.5 });
  }
  return { library, features };
}

async function served({ library, features, targets }) {
  featureRepo.getMany.mockResolvedValue(features);
  const { tracks, telemetry } = await selectPlaylist({
    userId: 'u1', musicProfile: { library, lastAnalyzed: new Date('2026-07-01') }, moodKey: null, provider: 'spotify',
    aiParams: { exclude_genres: [], allow_genres: ['pop'] }, targets, k: K, now: NOW,
  });
  expect(telemetry.featured).toBe(library.length);
  return tracks.length;
}

describe.each([
  ['walking', 'even', 80],
  ['walking', 'even', 120],
  ['resting', 'even', 80],
  ['workout', 'even', 80],
  ['walking', 'middle', 120],
])('context %s, energies %s, %d tracks', (activity, shape, n) => {
  test.each([
    [0.2, 0.2], [0.5, 0.5], [0.8, 0.8], [0.8, 0.5], [0.5, 0.2],
  ])('a line from %p to %p holds the plain band\'s count, up to k', async (start, end) => {
    const plain = await buildTargets({ moodKey: null, live: { activity }, now: NOW });
    const lib = fixture(n, { bpm: plain.bpmCenter, shape });
    const before = await served({ ...lib, targets: plain });
    const lined = await buildTargets({ moodKey: null, live: { activity }, now: NOW, energyLine: { start, end } });
    const after = await served({ ...lib, targets: lined });
    // RA-24: the plain band serves something here, so the line's count is held to a real floor
    expect(before).toBeGreaterThan(0);
    expect(after).toBeGreaterThanOrEqual(Math.min(K, before));
  });
});
