'use strict';

// BE-583 T3 · structural pins on the heart-rate learning tap (owner 2026-12-22: A2, B1, C2; DEC-208 as refined).
// Source reads, no module loads: what the tap and its pure math may reach, and what may reach them.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const read = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const requiresOf = (src) => [...code(src).matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

const TAP = 'services/learning/hrLearnTap.js';
const MATH = 'services/learning/hrResponse.js';

test('the tap and its math never log, report or persist a sample (A2: the raw window stays in process)', () => {
  for (const rel of [TAP, MATH]) {
    const src = code(read(rel));
    expect([rel, src]).not.toEqual([rel, expect.stringMatching(/console\.|captureException|logger|Sentry|\.create\(|insertMany|\.save\(|live\.set|live\.update/)]);
  }
});

test('what the tap and its math may require: setBus, features, hrResponse, params, and lazily the engine and momentRepo', () => {
  expect(requiresOf(read(MATH))).toEqual(['../set/params']);
  // RA-9, RA-11: the tap reads params for the window's deadline (LIVE_SET_GRACE_S) and the first track's lag.
  expect(requiresOf(read(TAP)).sort()).toEqual([
    '../../config/features', '../../repositories/momentRepo', '../set/params', '../set/setBus', '../set/setEngine', './hrResponse',
  ].sort());
});

test('trackFollow reads a direction, a context and samples only: no skip, no cause (B1, DEC-213)', () => {
  const src = code(read(MATH));
  expect(src).toMatch(/function trackFollow\(\{ dir, contextKey, samples \}\)/);
  expect(src).not.toMatch(/skip|cause/i);
  expect(code(read(TAP))).not.toMatch(/\.cause|toIndex\s*[<>=]|skip/i);
});

test('the set engine installs the tap and never subscribes to hr_sample itself', () => {
  const src = code(read('services/set/setEngine.js'));
  expect(src).toMatch(/^hrLearnTap\.install\(\);$/m);
  expect(src).not.toMatch(/EVENTS\.HR_SAMPLE|'hr_sample'/);
});

test('in the app, only the tap subscribes to hr_sample among the set and learning code', () => {
  const subscribers = walk(path.join(APP, 'services', 'set')).concat(walk(path.join(APP, 'services', 'learning')))
    .filter((f) => /EVENTS\.HR_SAMPLE/.test(code(fs.readFileSync(f, 'utf8'))))
    .map((f) => path.relative(APP, f).split(path.sep).join('/'));
  expect(subscribers).toEqual([TAP]);
});

test('nothing on the generation path reads the tap, its math or a set\'s hrLearn (DEC-208: the playing set and the LLM never see it)', () => {
  const files = [
    ...walk(path.join(APP, 'services', 'generation')),
    ...walk(path.join(APP, 'services', 'selection')),
    ...walk(path.join(APP, 'services', 'discovery')),
    path.join(APP, 'services', 'geminiEngine.js'),
    path.join(APP, 'sockets', 'biometricHandler.js'),
  ];
  for (const f of files) {
    const src = code(fs.readFileSync(f, 'utf8'));
    expect([f, /hrLearnTap|hrResponse|hrLearn\b/.test(src)]).toEqual([f, false]);
  }
});
