'use strict';

// Songs for the tail suites (BE-417): Spotify-shaped ids of 22 characters, and a pool as the engine holds it.
const pad = (s) => s.padEnd(22, '0').slice(0, 22);
const idOf = (name) => pad(String(name).replace(/[^A-Za-z0-9]/g, ''));
const song = (name, over = {}) => ({
  id: idOf(name), uri: `spotify:track:${idOf(name)}`, title: `Song ${name}`, artist: `Artist ${name}`, art: null, canonicalKey: `at:artist ${name}|song ${name}`,
  genres: [], isDiscovery: true, affinity: 0, side: 0, ...(over.side ? { level: over.side < 0 ? 0.1 : 0.6 } : {}), ...over,
});
const many = (prefix, n, over = {}) => Array.from({ length: n }, (_, i) => song(`${prefix}${i}`, typeof over === 'function' ? over(i) : over));
const poolOf = (tracks, over = {}) => ({
  mode: 'level', moodKey: 'focus', activity: null, buildAt: 0, variety: 'middle', line: { start: 0.59, end: 0.59, shape: 'auto' }, allowGenres: [], excludeGenres: [], tracks, ...over,
});

module.exports = { song, many, poolOf, idOf };
