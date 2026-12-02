/// <reference types="node" />
// B3X-3 rule 3 (C-P5-7; RA-129, CA-B3W1-04), C-P6-4, and C-P2-4's pin: one health-read gate at every read
// point. A static list of every start the gate must cover — each Health Connect data read, the whr_ mint, the
// /watch/hr push, the lane's construction (its evaluate) and the heart press's one-shot — and a failure for
// any such call outside the listed, gated files. The behaviour is proven in the health suites and in
// shadow.hcReadSwitch and shadow.owedWithdraw; this scan stops a FUTURE edit from adding a read point that
// skips the gate (the failure mode B3X-3 option B names).
//
// Pure fs scans over PRODUCTION files (tests excluded), with comments stripped first. The detectors are run
// on synthetic sources below, so a guard that silently matches nothing fails loudly instead of passing.
// Not listed yet: P6's Garmin Connect action (a gated start under rule 3) has no client code at this head;
// the B3 page that adds it adds its row here.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink() || e.name === 'node_modules' || e.name === '__tests__') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.(ts|tsx)$/.test(e.name)) out.push(full);
  }
  return out;
}

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
    .join('\n');
}

const PROD = walk(SRC).map((f) => ({
  file: path.relative(SRC, f).replace(/\\/g, '/'),
  code: stripComments(fs.readFileSync(f, 'utf8')),
}));
const filesMatching = (re: RegExp) => PROD.filter((p) => re.test(p.code)).map((p) => p.file).sort();
// healthReadAllowed(<args>, '<kind>'), where an argument may itself be a call (getCurrentUserId()).
const gateCall = (kind: string) => new RegExp(String.raw`healthReadAllowed\((?:[^()]|\([^()]*\))*'` + kind + String.raw`'\)`);
const code = (file: string) => {
  const hit = PROD.find((p) => p.file === file);
  if (!hit) throw new Error(`not in the scan: ${file}`);
  return hit.code;
};

// Each gated start: the call that starts it, the only files allowed to make it, and what each of those
// files must show to prove the gate stands in front of it.
const STARTS: Array<{ start: string; call: RegExp; files: string[]; gate: RegExp }> = [
  // The four C-P6-4 read starts read the gate with the Health Connect kind (the switch applies).
  { start: 'a Health Connect data read', call: /\breadRecords\(/, files: ['health/fetchHistory.ts', 'health/restFallback.ts'], gate: gateCall('healthConnect') },
  // Its callers (the boot, the Connect and Profile screens) all go through this one entry, which gates itself.
  { start: 'the history sync', call: /function syncMedicalProfile\(/, files: ['health/healthSync.ts'], gate: gateCall('healthConnect') },
  { start: 'the lane start in liveHr', call: /\bstartRestFallback\(/, files: ['health/liveHr.ts', 'health/restFallback.ts'], gate: /allowed\('healthConnect'\)|healthReadAllowed\(/ },
  // The whr_ mint and the push start only inside the lazy sender, whose canSend reads the gate.
  { start: 'the whr_ mint', call: /\bgetWatchToken\b/, files: ['health/liveHr.ts', 'health/liveHrClient.ts'], gate: /healthReadAllowed\(|export async function getWatchToken/ },
  { start: 'the /watch/hr push', call: /\bpushLiveHr\(/, files: ['health/liveHr.ts', 'health/liveHrClient.ts'], gate: /healthReadAllowed\(|export async function pushLiveHr/ },
  // healthLane.evaluate: the one lane is built once, with the gate injected.
  { start: 'the lane (evaluate)', call: /\bcreateHealthLane\(/, files: ['health/healthLane.ts', 'health/healthLaneServices.ts'], gate: new RegExp(String.raw`readAllowed:[\s\S]*` + gateCall('other').source + '|export function createHealthLane') },
  // lane.oneShot(): the heart press's read, through createLiveHrLane, which reads the gate.
  { start: 'the heart one-shot', call: /\bcreateLiveHrLane\(/, files: ['health/biometricsWiring.ts', 'health/liveHr.ts'], gate: /allowed\('other'\)|createLiveHrLane\(\{/ },
];

describe('shadow · B3X-3 · the detectors see what they guard (synthetic sources)', () => {
  it('a call in a comment is not a call; a real one is', () => {
    expect(/\breadRecords\(/.test(stripComments('// readRecords(x)\n/* readRecords(y) */'))).toBe(false);
    expect(/\breadRecords\(/.test(stripComments('const r = await readRecords(t, {});'))).toBe(true);
  });

  it('the Health Connect gate pattern needs the kind, not just the name', () => {
    const gate = STARTS[0].gate;
    expect(gate.test("healthReadAllowed(getCurrentUserId(), 'healthConnect')")).toBe(true);
    expect(gate.test("healthReadAllowed(getCurrentUserId(), 'other')")).toBe(false);
    expect(gate.test('healthReadAllowed(uid)')).toBe(false);
  });

  it('the scan sees the production tree and every listed file', () => {
    expect(PROD.length).toBeGreaterThan(100);
    for (const s of STARTS) for (const f of s.files) expect(() => code(f)).not.toThrow();
  });
});

describe('shadow · B3X-3 rule 3 · every gated start sits behind the one gate', () => {
  it.each(STARTS.map((s) => [s.start, s] as const))('%s: made only in its listed files', (_l, s) => {
    expect(filesMatching(s.call)).toEqual([...s.files].sort());
  });

  it.each(STARTS.map((s) => [s.start, s] as const))('%s: each listed file reads the gate', (_l, s) => {
    for (const f of s.files) expect({ f, gated: s.gate.test(code(f)) }).toEqual({ f, gated: true });
  });

  it('the feed tiers push only through the sender: the BLE feed never calls pushLiveHr or the mint', () => {
    expect(code('health/bleHeartRate.ts')).not.toMatch(/\bpushLiveHr\(|\bgetWatchToken\b/);
    expect(code('health/bleHeartRate.ts')).toMatch(/sender\.canSend\(\)/);
    expect(code('health/restFallback.ts')).toMatch(/sender\.canSend\(\)/);
  });

  it('the lane reads the gate before the opt-in and the consent read, and again for the one-shot', () => {
    const lane = code('health/healthLane.ts');
    const gate = lane.match(/async function gate\(\)[\s\S]*?\n {2}\}/)?.[0] ?? '';
    expect(gate.indexOf('readAllowed()')).toBeGreaterThan(-1);
    expect(gate.indexOf('readAllowed()')).toBeLessThan(gate.indexOf('hasWearableOptIn()'));
    expect(gate.indexOf('hasWearableOptIn()')).toBeLessThan(gate.indexOf('fetchConsentStatus()'));
    expect(lane).toMatch(/async function oneShot\(\)[\s\S]*?readAllowed\(\)/);
  });

  it('the sync reads the gate before each upload chunk (MB-280)', () => {
    expect(code('health/healthSync.ts')).toMatch(/for \(let i = 0; i < samples\.length; i \+= UPLOAD_CHUNK\) \{\s*if \(!stillAllowed\(\)\)/);
  });
});

// MB-332 (QA-005): the production socket judges a re-sent heart rate by the lane's limit, passed in by the
// composition (playbackServices); the socket client imports nothing from src/health.
describe('shadow · MB-332 · the re-send limit comes from the composition', () => {
  it('playbackServices gives the production socket LIVE_HR_MAX_AGE_MS', () => {
    expect(code('experience/playback/playbackServices.ts')).toMatch(/heartRateMaxAgeMs:\s*LIVE_HR_MAX_AGE_MS/);
  });

  // (apiClient.ts and socketFactory.ts read health/config's BACKEND_URL, a crossing scopedTsc already lists.)
  // RA-7 (#340 audit): every import form (from, require, import()) and every path spelling of src/health.
  const HEALTH_IMPORT = /(?:from\s+|require\(\s*|import\(\s*)['"][./]*(?:src\/)?health\//;

  it('RA-7: the detector sees every import form and path spelling', () => {
    expect(HEALTH_IMPORT.test("import { x } from '../health/liveHrLimits';")).toBe(true);
    expect(HEALTH_IMPORT.test("const x = require('../health/liveHrLimits');")).toBe(true);
    expect(HEALTH_IMPORT.test("const m = await import('../health/liveHrLimits');")).toBe(true);
    expect(HEALTH_IMPORT.test("import { x } from '../../src/health/liveHrLimits';")).toBe(true);
    expect(HEALTH_IMPORT.test("import { x } from './serverWait';")).toBe(false);
    expect(HEALTH_IMPORT.test("import type { HealthStatus } from '../app/ports/healthState';")).toBe(false);
  });

  it('the socket client imports nothing from src/health: the limit arrives as a dependency', () => {
    expect(code('net/socketClient.ts')).not.toMatch(HEALTH_IMPORT);
  });
});
