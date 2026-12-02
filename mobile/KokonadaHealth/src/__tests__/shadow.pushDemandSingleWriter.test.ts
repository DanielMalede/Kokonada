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

// A call of setPushDemand on anything (healthLane.setPushDemand(x), lane.setPushDemand(x)), not its declaration.
const WRITE = /\.setPushDemand\(/;

describe('shadow · MB-250 · the push demand has one writer', () => {
  it('the detector sees a call and ignores a comment or the declaration', () => {
    expect(WRITE.test(strip('healthLane.setPushDemand(true);'))).toBe(true);
    expect(WRITE.test(strip('// healthLane.setPushDemand(true)'))).toBe(false);
    expect(WRITE.test(strip('  setPushDemand(on: boolean): void;'))).toBe(false);
    expect(WRITE.test(strip('function setPushDemand(on: boolean): void {'))).toBe(false);
  });

  it('only prodBootstrap.ts calls setPushDemand', () => {
    const writers = walk(SRC)
      .filter((f) => WRITE.test(strip(fs.readFileSync(f, 'utf8'))))
      .map((f) => path.relative(SRC, f).replace(/\\/g, '/'))
      .sort();
    expect(writers).toEqual(['prodBootstrap.ts']);
  });
});
