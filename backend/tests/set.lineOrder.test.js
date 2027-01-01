'use strict';

// BE-815: on the path without audio features the order of a sloped set is laid over the songs its length can hold, not over the
// whole list, so its end is heard. Pure.

const { orderLine } = require('../app/services/set/lineOrder');
const { many } = require('./helpers/tailFixtures');

const list = (start, end) => {
  const s = many('s', start);
  const e = many('e', end, { side: -1, level: 0.1 });
  const out = [];
  for (let i = 0; i < Math.max(start, end); i += 1) { if (s[i]) out.push(s[i]); if (e[i]) out.push(e[i]); }
  return out;
};
const read = (tracks) => tracks.map((t) => (t.side ? 'E' : 'S')).join('');
const run = (start, end, setLenMin) => orderLine(list(start, end), { side: -1, setLenMin });

test.each([
  [20, 'SSSEEE'],
  [40, 'SSSSSESEEEEE'],
  [60, 'SSSSSSSESESEEEEEEE'],
])('%i minutes: the first third is the start\'s mood, the middle one alternates, the last one is the end\'s', (len, heard) => {
  expect(read(run(25, 25, len)).slice(0, heard.length)).toBe(heard);
});

test('after the set\'s length the end\'s mood goes on while it has songs', () => {
  expect(read(run(25, 25, 20))).toBe(`SSSEEE${'E'.repeat(22)}${'S'.repeat(22)}`);
});

test('40 minutes with 20 songs of the start and 30 of the end: the 12 heard first, then the end\'s while they last, then the start\'s', () => {
  expect(read(run(20, 30, 40))).toBe(`SSSSSESEEEEE${'E'.repeat(24)}${'S'.repeat(14)}`);
});

test('no song is lost, added or repeated, and each mood keeps its own order', () => {
  const tracks = list(25, 25);
  const out = orderLine(tracks, { side: -1, setLenMin: 40 });
  expect(new Set(out)).toEqual(new Set(tracks));
  expect(out).toHaveLength(50);
  for (const side of [0, -1]) expect(out.filter((t) => t.side === side)).toEqual(tracks.filter((t) => t.side === side));
});

test.each([
  [5, 4, 'SSSSESEEE'],
  [2, 1, 'SSE'],
  [1, 1, 'SE'],
])('fewer songs than the length holds (%i and %i, 40 minutes): the line is laid over the songs there are', (s, e, heard) => {
  expect(read(run(s, e, 40))).toBe(heard);
});

test('too few songs of the end: they are kept for the last songs of the set', () => {
  expect(read(run(25, 2, 40)).slice(0, 12)).toBe('SSSSSSSSSSEE');
});

test('too few songs of the start: they open the set', () => {
  expect(read(run(2, 25, 40)).slice(0, 12)).toBe('SSEEEEEEEEEE');
});

test('songs of one mood only: the order they came in', () => {
  for (const tracks of [list(12, 0), list(0, 12), []]) expect(orderLine(tracks, { side: -1, setLenMin: 40 })).toEqual(tracks);
});
