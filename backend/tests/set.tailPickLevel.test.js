'use strict';
process.env.NODE_ENV = 'test';

// BE-417 (steer plan, amendment 1): the songs after a press when no song has audio features. A song's side (-1 softer, 0 the
// set's own mood, +1 livelier) comes from the search that brought it; the pick is by side, never by an energy number.

const { pickTail, missingSides } = require('../app/services/set/tailPick');
const { neighbourOf, MOOD_DESCRIPTORS } = require('../app/services/moodDescriptors');
const P = require('../app/services/set/params');
const { many, poolOf, song } = require('./helpers/tailFixtures');

const N = 12;
const base = [...Array(N).keys()];
const planned = many('b', N);
const level = (tracks, over) => poolOf([...planned, ...tracks], over);
const steps = (n) => () => n * P.STEER_STEP;
const pick = (pool, over = {}) => pickTail({ pool, size: pool.tracks.length, order: base, from: 3, shiftAt: steps(0), ...over });
const sides = (pool, order, from = 3) => order.slice(from).map((i) => pool.tracks[i].side);
const both = level([...many('s', 10, { side: -1 }), ...many('l', 10, { side: 1 })]);

test('one press moves two of every three songs, starting with the first; the songs before it stay', () => {
  const r = pick(both, { shiftAt: steps(-1), dir: -1 });
  expect(r.changed).toBe(true);
  expect(r.order.slice(0, 3)).toEqual([0, 1, 2]);
  expect(sides(both, r.order)).toEqual([-1, -1, 0, -1, -1, 0, -1, -1, 0]);
  expect(r.order).toHaveLength(N);
  expect(new Set(r.order).size).toBe(N);
});

test('two presses move every song; livelier is the mirror', () => {
  expect(new Set(sides(both, pick(both, { shiftAt: steps(-2) }).order))).toEqual(new Set([-1]));
  expect(new Set(sides(both, pick(both, { shiftAt: steps(2) }).order))).toEqual(new Set([1]));
});

test('a focus set, softer: never a livelier song, whatever the line\'s energy says (the line starts at 0.59, focus is 0.35)', () => {
  for (const by of [-1, -2]) expect(sides(both, pick(both, { shiftAt: steps(by) }).order)).not.toContain(1);
  for (const by of [1, 2]) expect(sides(both, pick(both, { shiftAt: steps(by) }).order)).not.toContain(-1);
});

test('softer then livelier is the built order again', () => {
  const soft = pick(both, { shiftAt: steps(-1) }).order;
  expect(pick(both, { order: soft, shiftAt: steps(0) }).order).toEqual(base);
});

test('a side that runs out: the set\'s own songs go on, in their built order, and none twice', () => {
  const few = level(many('s', 2, { side: -1 }));
  const r = pick(few, { shiftAt: steps(-2) });
  expect(r.order).toEqual([0, 1, 2, 12, 13, 3, 4, 5, 6, 7, 8, 9]);
});

test('no song on the asked side: nothing changes, and the order is the same object', () => {
  const none = level(many('l', 5, { side: 1 }));
  const r = pick(none, { shiftAt: steps(-1), dir: -1 });
  expect(r).toEqual({ order: base, changed: false, refused: false });
});

test('a sloped set moves each place one side over from its own', () => {
  const down = poolOf([...many('b', 6), ...many('e', 6, { side: -1 }), ...many('s', 8, { side: -1 }), ...many('l', 8, { side: 1 })]);
  expect(sides(down, pick(down, { shiftAt: steps(-2) }).order)).toEqual([-1, -1, -1, -1, -1, -1, -1, -1, -1]);
  expect(sides(down, pick(down, { shiftAt: steps(2) }).order)).toEqual([1, 1, 1, 0, 0, 0, -1, -1, -1]); // the three songs left of side 0, then the built side
});

test('a press that lands later leaves the songs before it as they are', () => {
  const r = pick(both, { shiftAt: (i) => (i >= 5 ? -2 * P.STEER_STEP : 0) });
  expect(r.order.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  expect(sides(both, r.order, 5).every((s) => s === -1)).toBe(true);
});

test('a heard song is not chosen again; an excluded genre never comes from the reserve; the artist cap holds there', () => {
  const pool = level([song('s0', { side: -1 }), song('m0', { side: -1, genres: ['Metal'] }), ...many('a', 5, { side: -1, artist: 'One' }), ...many('z', 6, { side: -1 })],
    { excludeGenres: ['metal'], variety: 'very_varied' });
  const r = pick(pool, { shiftAt: steps(-2), heard: [0, 1, 2, 12] });
  const names = r.order.slice(3).map((i) => pool.tracks[i].title);
  expect(names).not.toContain('Song s0');
  expect(names).not.toContain('Song m0');
  expect(names.slice(0, 8).filter((t) => t.startsWith('Song a'))).toHaveLength(2);
});

test('the last song: nothing to change; the same input gives the same output', () => {
  expect(pick(both, { from: N, shiftAt: steps(-1), dir: -1 }).changed).toBe(false);
  expect(pick(both, { shiftAt: steps(-1) })).toEqual(pick(both, { shiftAt: steps(-1) }));
});

test('without its pool a tail can only go back to the built, unheard songs', () => {
  const soft = pick(both, { shiftAt: steps(-2) }).order;
  expect(pickTail({ pool: null, size: 32, order: soft, from: 3, shiftAt: steps(-2), heard: [0, 1, 2] }).order).toEqual(base);
});

describe('the sides a set can be moved to', () => {
  const missing = (moodKey, tracks, settled) => { const p = level(tracks, { moodKey }); return missingSides(p, p.tracks.length, base, settled); };
  test('calm has nothing softer and intense nothing livelier, known from the start; the rest is unknown until the reserve settled', () => {
    expect(missing('calm', [], false)).toEqual([-1]);
    expect(missing('intense', [], false)).toEqual([1]);
    expect(missing('uplift', [], false)).toEqual([]);
    expect(missing(null, [], false)).toEqual([-1, 1]);
    expect(missing('uplift', many('s', 2, { side: -1 }), true)).toEqual([1]);
  });
  test('the neighbour table steps down or up in energy, and never to focus', () => {
    for (const [mood, d] of Object.entries(MOOD_DESCRIPTORS)) {
      for (const side of [-1, 1]) {
        const next = neighbourOf(mood, side);
        if (!next) { expect([mood, side]).toEqual(side < 0 ? ['calm', -1] : ['intense', 1]); continue; }
        expect((next.level - d.energy_floor) * side).toBeGreaterThan(0);
        expect(next.mood).not.toBe('focus');
      }
    }
  });
  test('a chosen style goes before the words; an excluded one does not, and excluded metal changes the energize words', () => {
    expect(neighbourOf('uplift', -1, { styles: ['jazz'] }).query).toBe('jazz chill evening');
    expect(neighbourOf('uplift', -1, { styles: ['jazz', 'folk'], excludeStyles: ['jazz'] }).query).toBe('folk chill evening');
    expect(neighbourOf('energize', 1, { excludeStyles: ['metal'] }).query).toBe('cardio');
    expect(neighbourOf('energize', 1).query).toBe('adrenaline workout');
  });
});

// BE-835: an excluded style is met by a whole word in a reserve song's genres, as in the build; a song with no genres is of no known style.
test('a reserve song whose genres name an excluded style is not brought in; one with no genres is', () => {
  const reserve = [...many('m', 2, { side: -1, genres: ['heavy metal'] }), ...many('n', 2, { side: -1, genres: [] })];
  const pool = { ...level(reserve), excludeStyles: ['metal'] };
  const r = pick(pool, { shiftAt: steps(-2) });
  const brought = r.order.filter((i) => i >= N).map((i) => pool.tracks[i].genres.length);
  expect(brought).toEqual([0, 0]);
});
