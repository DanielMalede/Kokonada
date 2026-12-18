'use strict';

// R-06 (DEC-213): skips and auto-recalibration are never stored. The v3 stores have no such field (moment.schema),
// and no code under backend/app writes PlaylistSession.skipCount or .recalibrated. The two schema paths stay, and
// GET /api/sessions keeps reading skipCount for the legacy app (data-model.md, OPEN-21).

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const READERS = new Set([
  path.join(APP, 'models', 'PlaylistSession.js'),
  path.join(APP, 'controllers', 'sessionsController.js'),
]);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

test('no code writes a skip count or a recalibration mark', () => {
  const hits = walk(APP)
    .filter((f) => !READERS.has(f))
    .filter((f) => /\bskipCount\b|\brecalibrated\b|consecutiveSkips/.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(APP, f));
  expect(hits).toEqual([]);
});

test('the sessions DTO only reads skipCount', () => {
  const src = fs.readFileSync(path.join(APP, 'controllers', 'sessionsController.js'), 'utf8');
  expect(src).not.toMatch(/skipCount\s*[+]?=(?!=)|\$inc[^}]*skipCount|recalibrated\s*:/);
});
