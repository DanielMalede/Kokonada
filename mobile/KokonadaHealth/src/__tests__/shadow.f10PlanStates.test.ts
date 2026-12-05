// mobile/KokonadaHealth/src/__tests__/shadow.f10PlanStates.test.ts
// RA-5 (#345 at beb3b51): the F10 plan's state variants and its ⊕ set are pinned whole. A renamed variant (c02-d-he-1x-db
// to -xx with its battery saver off) kept the count and the id pattern and so stayed green; the ⊕ shots (UI-483) lived
// only in a scratch runner. Now the ⊕ set is its own plan, f10-b1-plus.json in the session g8-b1-plus.json, pinned to be
// exactly the main plan's shots of the ⊕ items.
/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

type Shot = { id: string; scene: string; device: { fontScale: number; animatorScale: number; powerSave: boolean }; expect: { tier: string } };
const PLANS = path.resolve(__dirname, '../../scripts/lab/capture-plans');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(PLANS, f), 'utf8'));
const plan = read('f10-b1.json') as { shots: Shot[] };
const VARIANTS: Record<string, 'db' | 'lm'> = {
  'c02-d-he-1x-db': 'db', 'c02-l-he-1x-lm': 'lm', 'c08-l-he-1x-lm': 'lm', 'c10-l-he-1x-lm': 'lm',
  'h01-l-he-1x-lm': 'lm', 'h02-l-he-1x-lm': 'lm', 'h04-l-he-1x-lm': 'lm', 'h05-l-he-1x-lm': 'lm',
  'h07-d-he-1x-db': 'db', 'h07-l-he-1x-lm': 'lm', 'h11-l-he-1x-lm': 'lm', 'h12-l-he-1x-lm': 'lm',
};
// RA-11: h13 and h16, whose sheets take the window's bottom inset, join the ⊕ set (51 shots).
const PLUS = ['c07', 'c11', 'c12', 'h03', 'h12', 'h13', 'h16'];

describe('shadow: f10-b1.json state variants and the ⊕ set (RA-5)', () => {
  it('has unique ids', () => {
    expect(new Set(plan.shots.map((s) => s.id)).size).toBe(plan.shots.length);
  });
  it('holds exactly the 12 battery-saver and reduced-motion variants', () => {
    expect(plan.shots.filter((s) => /-(db|lm)$/.test(s.id)).map((s) => s.id).sort()).toEqual(Object.keys(VARIANTS).sort());
    expect(plan.shots.filter((s) => !/-\d(p\d)?x$/.test(s.id)).length).toBe(12);
  });
  it.each(plan.shots.map((s) => [s.id, s] as const))('%s: device and tier agree with its variant', (id, s) => {
    const v = VARIANTS[id];
    const want = v === 'db' ? { animatorScale: 1, powerSave: true, tier: 'low' }
      : v === 'lm' ? { animatorScale: 0, powerSave: false, tier: 'still' }
      : { animatorScale: 1, powerSave: false, tier: 'full' };
    expect([id, s.device.animatorScale, s.device.powerSave, s.expect.tier]).toEqual([id, want.animatorScale, want.powerSave, want.tier]);
  });
  it('the ⊕ items (UI-483, RA-11) hold 51 shots', () => {
    expect(plan.shots.filter((s) => PLUS.includes(s.id.slice(0, 3))).length).toBe(51);
  });
  it('f10-b1-plus.json is exactly those 51 shots, as the main plan holds them, in the session g8-b1-plus.json', () => {
    const plus = read('f10-b1-plus.json') as { id: string; shots: Shot[] };
    const omit = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'shots' && k !== 'id'));
    const mainRest = omit(read('f10-b1.json'));
    const plusRest = omit(plus as unknown as Record<string, unknown>);
    expect(plus.id).toBe('f10-b1-plus');
    expect(plusRest).toEqual(mainRest);
    expect(plus.shots).toEqual(plan.shots.filter((s) => PLUS.includes(s.id.slice(0, 3))));
    expect(read('g8-b1-plus.json')).toEqual({ id: 'g8-b1-plus', parts: [{ plan: 'f10-b1-plus.json' }] });
  });
});
