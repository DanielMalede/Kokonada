'use strict';

// BE-897: the genre fit of the score with the person's chosen styles. Not a filter, no request, and no change at all when nothing is chosen.
const { scoreTrack } = require('../app/services/selection/score');
const { withoutChosenGenres } = require('../app/services/selection/chosenStyles');
const { defaultSimilarity } = require('../app/services/selection/mmr');

const ALLOW = ['ambient', 'jazz'];
const song = (genres) => ({ id: 'x', canonicalKey: 'k', genres, artist: 'A', isDiscovery: true });
const fit = (genres, chosenStyles, version) => scoreTrack(song(genres), { allowGenres: ALLOW, chosenStyles, version }).terms.moodGenreFit;

describe.each(['v1', 'v2'])('genre fit, scoring %s', (version) => {
  test('a song whose genres name a chosen style has the full fit, above one that only fits the mood list', () => {
    expect(fit(['israeli rock'], ['rock'], version)).toBe(1);
    expect(fit(['ambient'], ['rock'], version)).toBeLessThan(fit(['israeli rock'], ['rock'], version));
    expect(fit(['ambient'], ['rock'], version)).toBeLessThanOrEqual(0.6);
  });
  test('a song with no genres stays neutral, and a miss stays a miss', () => {
    expect(fit([], ['rock'], version)).toBe(0.5);
    expect(fit(['death polka'], ['rock'], version)).toBe(0.3);
  });
  test('whole words: "synthpop" is not "pop"', () => {
    expect(fit(['synthpop'], ['pop'], version)).toBeLessThan(1);
    expect(fit(['k-pop'], ['pop'], version)).toBe(1);
  });
  test('nothing chosen: every term and the total are the same as before, for every kind of song', () => {
    for (const g of [['israeli rock'], ['ambient'], ['jazz'], [], ['death polka'], ['deep house']]) {
      const before = scoreTrack(song(g), { allowGenres: ALLOW, version });
      expect(scoreTrack(song(g), { allowGenres: ALLOW, chosenStyles: [], version })).toEqual(before);
      expect(scoreTrack(song(g), { allowGenres: ALLOW, chosenStyles: undefined, version })).toEqual(before);
    }
  });
  test('the total of a chosen-style song is above that of a mood-list song, all else equal', () => {
    const a = scoreTrack(song(['israeli rock']), { allowGenres: ALLOW, chosenStyles: ['rock'], version }).total;
    const b = scoreTrack(song(['ambient']), { allowGenres: ALLOW, chosenStyles: ['rock'], version }).total;
    expect(a).toBeGreaterThan(b);
  });
});

describe('the diversity pick and the chosen style', () => {
  test('two songs of the chosen style are not "the same genre" for each other, other genres still are', () => {
    const a = { artist: 'A', genres: ['israeli rock'] };
    const b = { artist: 'B', genres: ['israeli rock'] };
    const c = { artist: 'C', genres: ['ambient'] };
    const d = { artist: 'D', genres: ['ambient'] };
    expect(defaultSimilarity(a, b)).toBeGreaterThan(0);
    const sim = withoutChosenGenres(defaultSimilarity, ['rock']);
    expect(sim(a, b)).toBe(0);
    expect(sim(c, d)).toBe(defaultSimilarity(c, d));
    expect(sim({ artist: 'A', genres: ['israeli rock'] }, { artist: 'A', genres: ['x'] })).toBe(1); // the same artist still is
  });
  test('nothing chosen: the base function itself', () => {
    expect(withoutChosenGenres(defaultSimilarity, [])).toBe(defaultSimilarity);
    expect(withoutChosenGenres(defaultSimilarity, undefined)).toBe(defaultSimilarity);
  });
});
