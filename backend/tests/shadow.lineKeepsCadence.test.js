'use strict';
process.env.NODE_ENV = 'test';

// RA-29 (architect ruling 1, #379 at 948d92e): a sloped line names an easing archetype (RA-21), and a running or
// walking set is cadence-locked. The planner pinned tempo only for the `cadence-locked` archetype, so a sloped line
// let the tempo order drift inside centre ± bpmWidth. Footfall does not drift: buildCurve pins tempo on the
// target's own fact (cadenceLocked), and energy still follows the line. Proposed by resilience-auditor; the
// selectPlaylist case is the architect's, through the real pipeline.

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
const { resolveArchetype, buildCurve } = require('../app/agents/runtime/delivery/trajectoryPlanner');

const NOW = Date.UTC(2026, 11, 17, 9);

describe.each([['running'], ['walking']])('context %s', (activity) => {
  test.each([[0.8, 0.5], [0.5, 0.8], [0.6, 0.6]])('a line from %p to %p leaves the tempo pinned to the step', async (start, end) => {
    const t = await buildTargets({ moodKey: null, live: { activity }, now: NOW, energyLine: { start, end } });
    expect(t.cadenceLocked).toBe(true);
    const c = buildCurve(resolveArchetype(t), t, 12);
    for (const v of c.l2) expect(v).toBeCloseTo(Math.log2(t.bpmCenter), 6);
    expect(Math.sign(c.energy[0] - c.energy[11])).toBe(Math.sign(start - end));
  });

  test('through selectPlaylist, a falling line no longer pulls the tempo order down its arc', async () => {
    // Measured, not fuzzed (2026-12-23, this library): every track has the same energy and the tempo varies around
    // the step, so only the tempo terms order the set. With tempo unpinned (948d92e) a falling line's
    // monotone-wind-down arc sorted the tempo down with it: head − tail mean 4.17 BPM in both contexts; pinned, 0.50.
    // A rising line is no test either way: seam continuity alone sorts this library upward (−4.00 pinned, −4.17 not).
    const targets = await buildTargets({ moodKey: null, live: { activity }, now: NOW, energyLine: { start: 0.8, end: 0.5 } });
    expect(targets.cadenceLocked).toBe(true);
    const library = [];
    const features = new Map();
    const n = 120;
    for (let i = 0; i < n; i += 1) {
      library.push({ id: `t${i}`, provider: 'spotify', name: `Song ${i}`, artist: `Artist${i}`, genres: ['pop'], affinity: 5, uri: `spotify:track:t${i}` });
      features.set(`spotify:t${i}`, { bpm: targets.bpmCenter + (((i * 7) % 37) - 18), energy: 0.65, valence: 0.5 });
    }
    featureRepo.getMany.mockResolvedValue(features);
    const { tracks } = await selectPlaylist({
      userId: 'u1', musicProfile: { library, lastAnalyzed: new Date('2026-07-01') }, moodKey: null, provider: 'spotify',
      aiParams: { exclude_genres: [], allow_genres: ['pop'] }, targets, k: 20, now: NOW,
    });
    expect(tracks.length).toBe(20);
    const bpm = tracks.map((t) => features.get(`spotify:${t.id}`).bpm);
    const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(Math.abs(mean(bpm.slice(0, 6)) - mean(bpm.slice(-6)))).toBeLessThan(2);
  });
});
