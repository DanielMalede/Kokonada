'use strict';
process.env.NODE_ENV = 'test';

// BE-417: the songs after a press when the songs have audio features (vector discovery on). The real band, filters, score
// and variety step.

const { pickTail } = require('../app/services/set/tailPick');
const P = require('../app/services/set/params');
const { many, poolOf } = require('./helpers/tailFixtures');

const N = 20;
const base = [...Array(N).keys()];
const features = (energy) => ({ energy, bpm: 100, valence: 0.6, acousticness: 0.4, danceability: 0.5 });
const e = (from, step) => (i) => ({ features: features(Math.round((from + step * i) * 1000) / 1000), genres: ['pop'] });
const pool = (extra, over = {}) => poolOf([...many('b', N, e(0.55, 0.004)), ...extra], { mode: 'measured', moodKey: 'uplift', line: { start: 0.6, end: 0.6, shape: 'flat' }, ...over });
const wide = [...many('s', 15, e(0.38, 0.01)), ...many('l', 15, e(0.68, 0.01))];
const pick = (p, by, over = {}) => pickTail({ pool: p, size: p.tracks.length, order: base, from: 4, shiftAt: () => by * P.STEER_STEP, dir: Math.sign(by), ...over });
const next3 = (p, order) => order.slice(4, 7).reduce((a, i) => a + p.tracks[i].features.energy, 0) / 3;

test('softer lowers the next three songs and livelier raises them', () => {
  const p = pool(wide);
  expect(next3(p, pick(p, -1).order)).toBeLessThan(next3(p, base));
  expect(next3(p, pick(p, 1).order)).toBeGreaterThan(next3(p, base));
  expect(pick(p, -1).order.slice(0, 4)).toEqual([0, 1, 2, 3]);
  expect(new Set(pick(p, -1).order).size).toBe(N);
});

test('no shift is the built order; the same input gives the same output', () => {
  const p = pool(wide);
  expect(pick(p, 0, { order: pick(p, -1).order }).order).toEqual(base);
  expect(pick(p, -2)).toEqual(pick(p, -2));
});

test('an excluded genre is never chosen; a heard song is never chosen again', () => {
  const p = pool([...many('x', 15, (i) => ({ ...e(0.45, 0.005)(i), genres: ['metal'] })), ...many('s', 10, e(0.45, 0.005))], { excludeGenres: ['metal'] });
  const r = pick(p, -1, { heard: [0, 1, 2, 3, N + 15] });
  expect(r.changed).toBe(true);
  expect(r.order.some((i) => p.tracks[i].genres.includes('metal'))).toBe(false);
  expect(r.order).not.toContain(N + 15);
});

test('a song without an energy stays out of the next songs while measured ones are left', () => {
  const p = pool([...many('u', 10, { features: null }), ...many('s', 15, e(0.42, 0.005))]);
  const r = pick(p, -1);
  expect(r.order.slice(4, 4 + P.TAIL_HEAD).every((i) => p.tracks[i].features)).toBe(true);
});

test('nothing better held: the tail stays, and the press is refused as one that can never act', () => {
  const same = pool([], {});
  same.tracks = same.tracks.map((t) => ({ ...t, features: features(0.6) }));
  expect(pick(same, -1)).toEqual({ order: base, changed: false, refused: true });
});
