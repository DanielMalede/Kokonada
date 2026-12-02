/// <reference types="node" />
// MB-250's build note (RR324-1), FK-B2-1 A, C-P2-4: exactly one production module writes the lane's push
// demand. Until C-P2-3 lands, that is the composition root (prodBootstrap.ts, the interim condition of
// DEC-194 items 141, 155, 162 and 165); C-P2-3 moves it to the effective Live mode and deletes the interim.
// A second writer would let a screen or a feed send heart rate outside the one condition the owner ruled.
// Pure fs scan over production files, comments stripped; the detector runs on synthetic sources first.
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

const strip = (src: string) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n')
  .map((l) => l.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
  .join('\n');

// A write of the push demand in any spelling (RA-6, #340 audit): a member call (healthLane.setPushDemand(x)), a
// destructured or aliased call (const { setPushDemand } = lane; setPushDemand(x)), and bracket access
// (lane['setPushDemand'](x)). Declarations do not count: the interface member, a method or function definition,
// and the object literal key that defines it.
const DECLARATION = /^\s*(?:(?:async\s+)?function\s+setPushDemand\b|setPushDemand\s*\(\s*\w+\s*:[^)]*\)\s*(?::\s*[\w<>| ]+)?\s*[;{])|^\s*setPushDemand\s*[,:]/;
const MENTION = /\bsetPushDemand\b|\[\s*['"`]setPushDemand['"`]\s*\]/;
function writes(code: string): boolean {
  return code.split('\n').some((line) => MENTION.test(line) && !DECLARATION.test(line));
}

describe('shadow · MB-250 · the push demand has one writer', () => {
  it('the detector sees a call and ignores a comment or the declaration', () => {
    expect(writes(strip('healthLane.setPushDemand(true);'))).toBe(true);
    expect(writes(strip('// healthLane.setPushDemand(true)'))).toBe(false);
    expect(writes(strip('  setPushDemand(on: boolean): void;'))).toBe(false);
    expect(writes(strip('  function setPushDemand(on: boolean): void {'))).toBe(false);
    expect(writes(strip('    setPushDemand,'))).toBe(false); // the object literal key that defines it
  });

  it('RA-6: the detector sees a destructured call and bracket access', () => {
    expect(writes(strip('const { setPushDemand } = healthLane;\nsetPushDemand(true);'))).toBe(true);
    expect(writes(strip('setPushDemand(true);'))).toBe(true); // the bare call after a destructure
    expect(writes(strip('const { setPushDemand: write } = healthLane;'))).toBe(true);
    expect(writes(strip("healthLane['setPushDemand'](true);"))).toBe(true);
    expect(writes(strip('healthLane["setPushDemand"](true);'))).toBe(true);
  });

  it('only prodBootstrap.ts calls setPushDemand', () => {
    const writers = walk(SRC)
      .filter((f) => writes(strip(fs.readFileSync(f, 'utf8'))))
      .map((f) => path.relative(SRC, f).replace(/\\/g, '/'))
      .sort();
    expect(writers).toEqual(['prodBootstrap.ts']);
  });
});
