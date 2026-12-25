'use strict';

// "כמה גיוון" (docs/contracts P-33, README OPEN-32): one number per step, the MMR lambda. Lower means more varied.
// `middle` is today's fixed 0.7, and so is "no variety" (a request_playlist has no plan).

const { VOCAB } = require('../app/contracts/wire');
const { lambdaFor, DEFAULT_LAMBDA, LAMBDA_BY_STEP } = require('../app/services/selection/variety');
const mmr = require('../app/services/selection/mmr');

describe('lambdaFor', () => {
  test('lambda falls strictly from very_close to very_varied', () => {
    const lambdas = VOCAB.variety.map(lambdaFor);
    for (let i = 1; i < lambdas.length; i++) expect(lambdas[i]).toBeLessThan(lambdas[i - 1]);
    for (const l of lambdas) { expect(l).toBeGreaterThan(0); expect(l).toBeLessThan(1); }
    expect(Object.keys(LAMBDA_BY_STEP)).toEqual([...VOCAB.variety]);
  });

  test('null is 0.7, and so is middle', () => {
    expect(DEFAULT_LAMBDA).toBe(0.7);
    expect(lambdaFor(null)).toBe(0.7);
    expect(lambdaFor(undefined)).toBe(0.7);
    expect(lambdaFor('middle')).toBe(0.7);
  });

  test('an unknown value throws, never coerced to a step', () => {
    for (const bad of ['wild', 'Middle', '', 3, true, {}, ['middle']]) {
      expect(() => lambdaFor(bad)).toThrow(/variety/);
    }
  });

  test('a lower lambda never picks fewer distinct artists on the same candidates', () => {
    // Five artists, each with three tracks of a near-identical score: the high-score track of each artist sits ahead.
    const scored = [];
    for (let a = 0; a < 5; a++) {
      for (let t = 0; t < 3; t++) scored.push({ track: { id: `${a}-${t}`, artist: `artist${a}` }, total: 0.99 - a * 0.002 - t * 0.0005 });
    }
    const distinct = VOCAB.variety.map((v) => new Set(mmr.select(scored, { k: 5, lambda: lambdaFor(v) }).map((s) => s.track.artist)).size);
    for (let i = 1; i < distinct.length; i++) expect(distinct[i]).toBeGreaterThanOrEqual(distinct[i - 1]);
    expect(distinct[4]).toBe(5);
  });
});

// The low steps cost the most: a small lambda weakens the early exit of the greedy loop, and the loop used to ask the
// similarity for every (candidate, pick) pair again at every round (about 45 000 calls for a window of 100 and 30 picks,
// about 300 ms of CPU with five audio dimensions). The maximum over the picks is kept per candidate and only the newest
// pick is added to it: the answer is the same, the calls are not.
describe('mmr.select keeps each candidate\'s best similarity instead of recomputing it', () => {
  const { createRng } = require('../sim/rng');

  // The loop as it was before: the reference the new one must equal byte for byte.
  function reference(scored, { k = 50, lambda = 0.7, similarity = mmr.defaultSimilarity } = {}) {
    const remaining = [...scored].sort((a, b) => b.total - a.total);
    const picked = [];
    const windowSize = Math.max(k * 2, 100);
    while (picked.length < k && remaining.length) {
      let bestIdx = 0;
      let bestValue = -Infinity;
      const limit = Math.min(remaining.length, windowSize);
      for (let i = 0; i < limit; i++) {
        const cand = remaining[i];
        if (lambda * cand.total <= bestValue) break;
        let maxSim = 0;
        for (const p of picked) {
          const sim = similarity(cand.track, p.track);
          if (sim > maxSim) maxSim = sim;
          if (maxSim >= 1) break;
        }
        const value = lambda * cand.total - (1 - lambda) * maxSim;
        if (value > bestValue) { bestValue = value; bestIdx = i; }
      }
      picked.push(remaining.splice(bestIdx, 1)[0]);
    }
    return picked;
  }

  function pool(seed, n) {
    const rng = createRng(seed);
    return Array.from({ length: n }, (_, i) => ({
      track: {
        id: `t${i}`, artist: `a${rng.int(Math.max(4, n >> 2))}`, genres: rng.bernoulli(0.5) ? [`g${rng.int(5)}`] : [],
        features: { bpm: 60 + rng.int(120), energy: rng.next(), valence: rng.next(), acousticness: rng.next(), danceability: rng.next() },
      },
      total: 0.95 + rng.next() * 0.049,
    }));
  }

  test('the same picks, in the same order, as the loop it replaces, for every step and several pools', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const n of [7, 40, 180]) {
        const scored = pool(seed, n);
        for (const lambda of [...VOCAB.variety.map(lambdaFor), 1, 0]) {
          for (const k of [5, 30]) {
            expect(mmr.select(scored, { k, lambda }).map((s) => s.track.id)).toEqual(reference(scored, { k, lambda }).map((s) => s.track.id));
          }
        }
      }
    }
  });

  test('a custom similarity above 1, and one that stops the scan, are read the same', () => {
    const scored = pool(9, 60);
    const odd = (a, b) => (a.artist === b.artist ? 3 : (a.id.length + b.id.length) % 7 / 10);
    expect(mmr.select(scored, { k: 20, lambda: 0.4, similarity: odd }).map((s) => s.track.id))
      .toEqual(reference(scored, { k: 20, lambda: 0.4, similarity: odd }).map((s) => s.track.id));
  });

  test('every (candidate, pick) pair is asked at most once', () => {
    const scored = pool(7, 180);
    const seen = new Map();
    const counting = (a, b) => { const key = `${a.id}|${b.id}`; seen.set(key, (seen.get(key) || 0) + 1); return mmr.defaultSimilarity(a, b); };
    mmr.select(scored, { k: 30, lambda: lambdaFor('very_varied'), similarity: counting });
    expect(Math.max(...seen.values())).toBe(1);
    expect(seen.size).toBeLessThanOrEqual(100 * 30); // window x picks, not window x picks x picks / 2
  });
});

// A track Spotify's own answer shapes (`name`, `artists: [{ id, name }]`, no `artist` string) is what the Spotify path hands the
// selector. defaultSimilarity reads `artist`, so for those tracks the "same artist" term never fires; a set (a non-null step)
// reads the artist from the list. null keeps defaultSimilarity, byte for byte.
describe('same artist on a track in Spotify\'s own shape', () => {
  const raw = (id, artist) => ({ id, name: `Song ${id}`, artists: [{ id: `a-${artist}`, name: artist }], genres: [] });

  test('defaultSimilarity does not see it (today), the list reader does', () => {
    const a = raw('1', 'Nils');
    const b = raw('2', 'Nils');
    expect(mmr.defaultSimilarity(a, b)).toBe(0);
    expect(mmr.similarityByArtistList(a, b)).toBe(1);
    expect(mmr.similarityByArtistList(a, raw('3', 'Other'))).toBe(0);
  });

  test('a track that already has an `artist` string reads it the same in both', () => {
    const a = { id: '1', artist: 'Nils', genres: ['pop'] };
    const b = { id: '2', artist: 'nils ', genres: ['pop'] };
    expect(mmr.similarityByArtistList(a, b)).toBe(mmr.defaultSimilarity(a, b));
    expect(mmr.similarityByArtistList(a, { id: '3', artist: 'Other', genres: ['pop'] })).toBe(mmr.defaultSimilarity(a, { id: '3', artist: 'Other', genres: ['pop'] }));
  });

  test('a track with no artist at all is never "the same artist" as another', () => {
    expect(mmr.similarityByArtistList({ id: '1', genres: [] }, { id: '2', genres: [] })).toBe(0);
    expect(mmr.similarityByArtistList({ id: '1', artists: [] }, { id: '2', artists: [{}] })).toBe(0);
  });

  test('picked with it, an artist\'s second track comes after the other artists', () => {
    const scored = [raw('1', 'Nils'), raw('2', 'Nils'), raw('3', 'Eli'), raw('4', 'Noa')].map((t) => ({ track: t, total: 0.5 }));
    const order = (similarity) => mmr.select(scored, { k: 4, lambda: 0.5, similarity }).map((s) => s.track.id);
    expect(order(mmr.similarityByArtistList)).toEqual(['1', '3', '4', '2']);
    expect(order(mmr.defaultSimilarity)).toEqual(['1', '2', '3', '4']); // today: the artist term is dead for these tracks
  });
});
