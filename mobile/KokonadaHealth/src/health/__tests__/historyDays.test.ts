/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// R-13 (DEC-212, ADR-0022 §7): Health Connect history is 30 days in BOTH health trees. Thirty days is
// what Health Connect grants without READ_HEALTH_DATA_HISTORY, so the window and the dropped permission
// move together. Each file is read as text: the legacy tree under mobile/src has no jest project of its
// own, and a constant drifting in either copy would ask for history the app no longer has permission for.
const MOBILE = path.resolve(__dirname, '../../../..');
const TREES = [
  'KokonadaHealth/src/health/config.ts',
  'src/health/config.ts',
];

const declared = (file: string): number[] => {
  const src = fs.readFileSync(path.join(MOBILE, file), 'utf8');
  return [...src.matchAll(/^export const HISTORY_DAYS\s*=\s*(\d+)\s*;/gm)].map((m) => Number(m[1]));
};

describe('HISTORY_DAYS is 30 in both health trees (R-13)', () => {
  it.each(TREES)('%s declares HISTORY_DAYS = 30, exactly once', (file) => {
    expect(declared(file)).toEqual([30]);
  });

  it('the live module exports 30', () => {
    expect(require('../config').HISTORY_DAYS).toBe(30);
  });
});
