'use strict';

// SEC-BP-1 (security review of the joined server at f8a9912): two readers of the health models ran without a
// current grant (the resting tile on H-26 and the nightly analysis), because nothing required a reader to be gated.
// This pins the whole surface: every file under backend/app that requires VitalSample, BiometricLog or
// MedicalProfile either calls a consent gate itself, or is on the named list below with the reason it needs none.
// A new reader fails here until it is gated or named. A listed file that no longer requires a model fails too, so
// the lists cannot go stale.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const MODEL_REQUIRE = /require\(\s*['"][./]*(?:\.\.\/)*models\/(VitalSample|BiometricLog|MedicalProfile)['"]\s*\)/;

// Each calls the gate named, before its read (and, for a job or a served value, again after it).
const GATED = Object.freeze({
  'services/body/restingDisplay.js': 'healthWriteFence',
  'workers/dailyAnalysis.worker.js': 'healthWriteFence',
  'workers/stateVector.worker.js': 'healthWriteFence',
  'services/wearable/healthSampleReconciliation.js': 'healthWriteFence',
  'sockets/biometricHandler.js': 'admitHealthProcessing',
});

// Each needs no gate of its own, for the reason given.
const NAMED = Object.freeze({
  'services/privacy/userDataExport.js': 'export: the person\'s own copy of their data (Art. 15 and 20), whatever their consent',
  'services/privacy/erasure.js': 'erasure: account deletion',
  'services/privacy/wearableErasure.js': 'erasure: the withdrawal\'s erasure, and its count of what is left',
  'services/privacy/consent.js': 'erasure: the withdrawal\'s erasure steps',
  'services/privacy/orphanSweep.js': 'erasure: the daily sweep of deleted accounts\' leftovers',
  'services/wearable/metricStore.js': 'ingest store: writes what a batch door admitted under a current grant (requireConsent on /health/batch, the Garmin gate); its one read is the dedupe of the rows it writes',
  'services/wearable/appleHealth.js': 'ingest store: writes what /apple/push admitted under requireConsent',
  'services/wearable/suunto.js': 'ingest store: writes what the Suunto webhook admitted; no read',
  'services/wearable/healthSampleProjection.js': 'ingest store: the v2 batch\'s projection, called under healthStoreV2\'s fence; no read',
  'services/medicalProfileService.js': 'writer: upserts the derived state vector for the gated state job; no read',
  'services/biosonic/baselines.js': 'library: its reads (computeBaselines) run only for the gated callers pinned below',
  'services/offers/restingHr.js': 'library: its reads run only inside the offer engine, behind its current-grant check',
});

// The library readers' callers: each must itself be gated.
const LIBRARY_READS = Object.freeze({
  computeBaselines: ['workers/dailyAnalysis.worker.js', 'workers/stateVector.worker.js'],
});

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const rel = (p) => path.relative(APP, p).split(path.sep).join('/');
const files = walk(APP).filter((p) => !rel(p).startsWith('models/'));
// Comments out: a reader named in prose is not a call.
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
const src = Object.fromEntries(files.map((p) => [rel(p), code(fs.readFileSync(p, 'utf8'))]));
const readers = Object.keys(src).filter((f) => MODEL_REQUIRE.test(src[f])).sort();

test('the scan finds the readers (not vacuous)', () => {
  expect(readers.length).toBeGreaterThanOrEqual(10);
  expect(readers).toEqual(expect.arrayContaining(['services/body/restingDisplay.js', 'workers/dailyAnalysis.worker.js']));
});

test('every reader of VitalSample, BiometricLog or MedicalProfile is gated or named with a reason', () => {
  const unlisted = readers.filter((f) => !(f in GATED) && !(f in NAMED));
  expect(unlisted).toEqual([]);
  for (const f of Object.keys(NAMED)) expect(NAMED[f].length).toBeGreaterThan(10);
});

test('no file is on both lists, and no listed file has stopped requiring a model', () => {
  expect(Object.keys(GATED).filter((f) => f in NAMED)).toEqual([]);
  expect([...Object.keys(GATED), ...Object.keys(NAMED)].filter((f) => !readers.includes(f)).sort()).toEqual([]);
});

test.each(Object.entries(GATED))('%s calls %s', (file, gate) => {
  expect(src[file]).toMatch(new RegExp(`\\b${gate}\\(`));
});

test.each(Object.entries(LIBRARY_READS))('every caller of %s is a gated reader', (fn, callers) => {
  const calling = Object.keys(src).filter((f) => !f.startsWith('services/biosonic/baselines.js') && new RegExp(`\\.${fn}\\(|\\b${fn}\\(`).test(src[f])
    && !new RegExp(`function ${fn}\\(`).test(src[f])).sort();
  expect(calling).toEqual([...callers].sort());
  for (const c of callers) expect(c in GATED).toBe(true);
});

test('the resting library is read only by the offer runtime and for its lookback constant', () => {
  const users = Object.keys(src).filter((f) => f !== 'services/offers/restingHr.js' && /require\(['"][./]*(?:offers\/)?restingHr['"]\)/.test(src[f])).sort();
  expect(users).toEqual(['services/body/restingDisplay.js', 'services/offers/index.js']);
  expect(src['services/body/restingDisplay.js']).not.toMatch(/restingBpmFor|restingBaselineFor/);
});

// BE-833: inside the offer engine, every read of the resting library runs behind a current grant. onHrSample reads
// it only after its grant check (`if (!grantId) … return`); bodyNow read the resting rate for a held sample whatever
// the grant, so it now asks `grantCurrent` first, as its baseline read already did.
test('the offer engine\'s bodyNow reads the resting rate and the baseline only under grantCurrent', () => {
  const engine = src['services/offers/offerEngine.js'];
  const body = engine.slice(engine.indexOf('async function bodyNow('), engine.indexOf('function heldVitals('));
  expect(body.length).toBeGreaterThan(200);
  const reads = body.split('\n').filter((l) => /\brestingOf\(|\bbaselineOf\(/.test(l));
  expect(reads.length).toBe(2);
  for (const l of reads) expect(l).toMatch(/grantCurrent\s*(&&|\?)/);
  const onHr = engine.slice(engine.indexOf('async function onHrSample('), engine.indexOf('async function bodyNow('));
  expect(onHr.indexOf('if (!grantId)')).toBeGreaterThan(-1);
  expect(onHr.indexOf('if (!grantId)')).toBeLessThan(onHr.indexOf('restingOf('));
});
