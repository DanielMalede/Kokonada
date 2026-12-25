'use strict';

// BE-880: GET /recommendations is dead for new apps (Spotify, Nov 2024) and we must not call it. getRecommendations used to ask it first
// (one request per process to learn the 404, then a flag); it is now the genre search alone. This pins that no code under backend/app
// names the path, and that the flag and its test hook are gone.
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '../app');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return walk(p);
  return /\.(c|m)?js$/.test(e.name) ? [p] : [];
});
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

test('no code in backend/app names the Spotify /recommendations path', () => {
  const hits = [];
  for (const file of walk(APP)) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const m of code.matchAll(/[^\s'"`]*\/recommendations[^\s'"`]*/g)) hits.push({ file: path.relative(APP, file).split(path.sep).join('/'), text: m[0] });
  }
  expect(hits).toEqual([]);
});

test('the Spotify adapter has no recommendations flag or reset hook any more', () => {
  const src = stripComments(fs.readFileSync(path.join(APP, 'services/spotify.js'), 'utf8'));
  expect(src).not.toMatch(/_recommendationsUnavailable|_resetRecommendationsCache/);
  expect(require('../app/services/spotify')._resetRecommendationsCache).toBeUndefined();
});

test('the genre top-up asks /search and nothing else (no request of a dead endpoint, even the first)', async () => {
  jest.resetModules();
  jest.doMock('axios');
  jest.doMock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
  const axios = require('axios');
  axios.get.mockResolvedValue({ data: { tracks: { items: [{ id: 'a' }] } } });
  const spotify = require('../app/services/spotify');
  await spotify.getRecommendations('tok', { seed_genres: ['pop', 'rock'], limit: 4 });
  expect(axios.get.mock.calls.length).toBeGreaterThan(0);
  for (const [url] of axios.get.mock.calls) expect(url).toMatch(/\/search$/);
});
