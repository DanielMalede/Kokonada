// RA-5 (#348 at 70785ed, PR348_resilience_ship_70785ed): a B2 or B3 shot id ends in -db exactly when battery saver is on
// and in -lm exactly when motion is off, so no capture folder claims a tier its device state did not give.
/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

type Shot = { id: string; device: { animatorScale: number; powerSave: boolean } };
const DIR = path.resolve(__dirname, '../../scripts/lab/capture-plans');
const FILES = ['f10-b2.json', 'f10-b3.json', 'f10-b3-n320.json', 'f10-b3-ls.json', 'f10-b3-a30.json', 'f10-b3-a34.json', 'f10-b3-a36.json'];
const rows = FILES.flatMap((f) => (JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as { shots: Shot[] }).shots.map((s) => [f, s.id, s] as const));

describe('shadow: the B2 and B3 plan ids name their device state (RA-5)', () => {
  // f10-b2 184 and f10-b3 172 since #352's round-1 splits (m04b, o04b, k01b, k11b; D352-9, UI-661, D352-3).
  // f10-b3-ls 48 since D352-8 (k02 and k03 at all four scales on the landscape AVD).
  it('has cases', () => { expect(rows.length).toBe(184 + 172 + 20 + 48 + 18); });
  it.each(rows)('%s %s', (_f, id, s) => {
    const suffix = /-(db|lm)$/.exec(id)?.[1] ?? null;
    const want = s.device.powerSave ? 'db' : s.device.animatorScale === 0 ? 'lm' : null;
    expect([id, suffix]).toEqual([id, want]);
  });
});
