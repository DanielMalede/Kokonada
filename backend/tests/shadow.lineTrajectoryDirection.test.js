// backend/tests/shadow.lineTrajectoryDirection.test.js — RA-21, RED suspected at 3ba9326 for context null (proposed by resilience-auditor)
'use strict';
process.env.NODE_ENV = 'test';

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
function fixture(n, bpm) {
  const library = [];
  const features = new Map();
  for (let i = 0; i < n; i += 1) {
    library.push({ id: `t${i}`, provider: 'spotify', name: `Song ${i}`, artist: `Artist${i}`, genres: ['pop'], affinity: 5, uri: `spotify:track:t${i}` });
    features.set(`spotify:t${i}`, { bpm, energy: i / (n - 1), valence: 0.5 });
  }
  return { library, features };
}
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe.each([[null], ['resting'], ['walking'], ['workout']])('context %p', (activity) => {
  test.each([[0.8, 0.2], [0.2, 0.8]])('a line from %p to %p plays in its own direction', async (start, end) => {
    const targets = await buildTargets({ moodKey: null, live: { activity }, now: NOW, energyLine: { start, end } });
    const lib = fixture(120, targets.bpmCenter);
    featureRepo.getMany.mockResolvedValue(lib.features);
    const { tracks } = await selectPlaylist({
      userId: 'u1', musicProfile: { library: lib.library, lastAnalyzed: new Date('2026-07-01') }, moodKey: null, provider: 'spotify',
      aiParams: { exclude_genres: [], allow_genres: ['pop'] }, targets, k: 20, now: NOW,
    });
    const e = tracks.map((t) => lib.features.get(`spotify:${t.id}`).energy);
    expect(e.length).toBeGreaterThanOrEqual(9);
    const third = Math.floor(e.length / 3);
    const sign = start > end ? 1 : -1;
    expect(sign * (mean(e.slice(0, third)) - mean(e.slice(-third)))).toBeGreaterThan(0.1);
    expect(sign * (e[0] - e[e.length - 1])).toBeGreaterThan(0);
  });
});
