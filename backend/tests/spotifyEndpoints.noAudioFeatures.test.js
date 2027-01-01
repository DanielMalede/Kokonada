'use strict';

// BE-831: /audio-features is dead for new apps (Spotify, Nov 2024) and we must not call it. batchAudioFeatures was the one function that
// did, with no caller. This pins that no code under backend/app names the path. The one allowed place is the ReccoBeats adapter, a
// different provider whose path is `/v1/audio-features` on its own host.
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '../app');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return walk(p);
  return /\.(c|m)?js$/.test(e.name) ? [p] : [];
});
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

test('no code in backend/app names the Spotify /audio-features path', () => {
  const hits = [];
  for (const file of walk(APP)) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const m of code.matchAll(/[^\s'"`]*\/audio-features[^\s'"`]*/g)) {
      hits.push({ file: path.relative(APP, file).split(path.sep).join('/'), text: m[0] });
    }
  }
  expect(hits.filter((h) => !(h.file === 'services/features/reccoBeatsAdapter.js' && /\/v1\/audio-features$/.test(h.text)))).toEqual([]);
});

test('the Spotify adapter no longer has batchAudioFeatures', () => {
  const src = stripComments(fs.readFileSync(path.join(APP, 'services/spotify.js'), 'utf8'));
  expect(src).not.toMatch(/\bbatchAudioFeatures\b/);
});
