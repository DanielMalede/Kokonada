'use strict';
// BE-835: the pieces that carry a person's styles and excluded styles, one by one (the whole build is in set.styleChoice.test.js).
const { STYLE_GENRES, textNamesStyle, genresNameStyle, stripStyleWords, styleWordsOf } = require('../app/services/discovery/styleWords');
const { applyMoodFallback, neighbourOf } = require('../app/services/moodDescriptors');
const { applyHardFilters } = require('../app/services/selection/hardFilters');
const { shapeQuery } = require('../app/services/discovery/varietyPlan');

describe('styleWords', () => {
  test('a style is met by a whole word inside Spotify\'s own genre words, never by a part of one', () => {
    expect(textNamesStyle('heavy metal', ['metal'])).toBe(true);
    expect(textNamesStyle('israeli rock', ['rock'])).toBe(true);
    expect(textNamesStyle('synthpop', ['pop'])).toBe(false);
    expect(textNamesStyle('k-pop', ['pop'])).toBe(true);
    expect(textNamesStyle('hip hop', ['hiphop'])).toBe(true);
    expect(textNamesStyle('jazz', ['rock', 'metal'])).toBe(false);
    expect(textNamesStyle('ambient', ['bogus'])).toBe(false);
  });
  test('a song with no genres is of no known style', () => {
    expect(genresNameStyle([], ['rock'])).toBe(false);
    expect(genresNameStyle(undefined, ['rock'])).toBe(false);
    expect(genresNameStyle(['dream pop', 'hard rock'], ['rock'])).toBe(true);
  });
  test('the words of a style are taken out of a search phrase, and only whole words', () => {
    expect(stripStyleWords('ambient chill', ['amb'])).toBe('chill');
    expect(stripStyleWords('rock rock hits', ['rock'])).toBe('hits');
    expect(stripStyleWords('synthpop dreams', ['pop'])).toBe('synthpop dreams');
    expect(stripStyleWords('ambient', ['amb'])).toBe('');
    expect(styleWordsOf(['isr', 'bogus', 'isr', 'rock'])).toEqual(['israeli', 'rock']);
  });
});

describe('applyMoodFallback (the model gave nothing)', () => {
  const taps = [{ x: 0.9, y: 0.9 }];
  test('no style: what it always was', () => {
    const a = applyMoodFallback({}, taps, '', {});
    const b = applyMoodFallback({}, taps, '', {}, { styles: [], excludeStyles: [] });
    expect(b).toEqual(a);
    expect(b.exclude_styles).toBeUndefined();
  });
  test('chosen styles lead the seeds and begin the playlist searches, in turn; excluded ones are in neither', () => {
    const out = applyMoodFallback({}, taps, '', {}, { styles: ['isr', 'rock'], excludeStyles: ['metal'] });
    expect(out.seed_genres.slice(0, 2)).toEqual(['israeli', 'rock']);
    expect(out.playlist_queries.length).toBeGreaterThan(1);
    out.playlist_queries.forEach((q, i) => expect(q.startsWith(i % 2 === 0 ? 'israeli ' : 'rock ')).toBe(true));
    expect(JSON.stringify([out.seed_genres, out.playlist_queries, out.mood_keywords])).not.toMatch(/metal/);
    expect(out.exclude_styles).toEqual(['metal']);
  });
  test('an excluded style that a mood names is taken out of its seeds and searches', () => {
    const out = applyMoodFallback({}, [{ x: 0.35, y: 0.25 }], '', {}, { excludeStyles: ['amb', 'jazz'] });
    expect(JSON.stringify([out.seed_genres, out.playlist_queries])).not.toMatch(/ambient|jazz/);
    expect(out.exclude_styles).toEqual(['amb', 'jazz']);
  });
});

describe('neighbourOf (the other end of a set)', () => {
  test('excluded styles are out of its words, and the first chosen style leads', () => {
    expect(neighbourOf('focus', -1, { excludeStyles: ['amb'] }).query).not.toMatch(/ambient/);
    expect(neighbourOf('focus', -1, { styles: ['isr'] }).query).toMatch(/^israeli /);
    expect(neighbourOf('focus', -1, { styles: ['amb'], excludeStyles: ['amb'] }).query).not.toMatch(/ambient/);
  });
});

describe('shapeQuery', () => {
  const query = { seed_genres: ['jazz'], mood_keywords: ['warm'], playlist_queries: ['warm evening'] };
  test('locked styles lead the seeds at every step but the middle, even where seeds already fill the step', () => {
    for (const variety of ['very_close', 'close', 'varied', 'very_varied']) {
      const out = shapeQuery(query, { variety, styles: ['isr', 'rock'], styleWords: STYLE_GENRES });
      expect(out.seed_genres[0]).toBe('israeli');
    }
    expect(shapeQuery(query, { variety: 'middle', styles: ['isr'] })).toEqual(query);
  });
  test('an excluded style is in no seed, even one the model wrote', () => {
    const out = shapeQuery({ ...query, seed_genres: ['heavy metal', 'jazz'] }, { variety: 'varied', excludeStyles: ['metal'], styleWords: STYLE_GENRES });
    expect(out.seed_genres.join()).not.toMatch(/metal/);
  });
});

describe('applyHardFilters', () => {
  const songs = [
    { canonicalKey: 'a', genres: ['heavy metal'] }, { canonicalKey: 'b', genres: ['israeli rock'] },
    { canonicalKey: 'c', genres: [] }, { canonicalKey: 'd', genres: ['pop punk'] },
  ];
  test('an excluded style drops the songs whose genres name it, and keeps a song whose style is unknown', () => {
    expect(applyHardFilters(songs, { excludeStyles: ['metal'] }).map((t) => t.canonicalKey)).toEqual(['b', 'c', 'd']);
  });
  test('the old exact-token exclusion stays exact: "pop punk" does not drop "pop", and a style key does', () => {
    expect(applyHardFilters(songs, { excludeGenres: ['pop'] }).map((t) => t.canonicalKey)).toEqual(['a', 'b', 'c', 'd']);
    expect(applyHardFilters(songs, { excludeStyles: ['pop'] }).map((t) => t.canonicalKey)).toEqual(['a', 'b', 'c']);
  });
});
