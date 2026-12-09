/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { F10B2_ITEMS } from '../f10batch/batchIds';

// The B2 G8 capture plan (UI-451), pinned as it is reviewed: capture-plans/f10-b2.json, the one part of the session
// g8-b2.json. capturePlans.test.ts holds every plan to the harness and to the catalogue's facts; this holds f10-b2 to
// what UI-451 and the B2 specs ask: every scene in both faces and both scripts at font 1.0 and 2.0, TrackRow (m06) also at
// 1.5 (the link moves below the text there, P3 §3), MedicalDisclaimer's held and filled slots (o01, o02) also at 1.3 and
// 1.5 (UI-455's measurements), and the policy's other tiers on the two items whose components animate (Transport's press,
// Toggle's thumb). No B2 component sits at a window edge or under the IME in its scene, so B2 asks no width, landscape or
// API-level (⊕) shots: those are the pages' (P2-01 ★⊕, P2-22).

type Shot = { id: string; scene: string; args: Record<string, string>; device: { fontScale: number; night: string; animatorScale: number; powerSave: boolean }; expect: { tier: string } };
const DIR = path.resolve(__dirname, '../../../../scripts/lab/capture-plans');
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const plan = load('f10-b2.json') as { id: string; shots: Shot[] };
const SCENE = /^f10b2\.abyss\.(dark|light)\.([mo]\d\d[a-z]?)\.(latin|hebrew)$/;
const ID = /^([mo]\d\d[a-z]?)-([dl])-(en|he)-(\d(?:p\d)?)x(-db|-lm)?$/;
const ITEMS = F10B2_ITEMS.map((i) => i.id);
const ids = (pred: (s: Shot) => boolean) => plan.shots.filter(pred).map((s) => s.id).sort();
const each = (items: readonly string[], scale: string) => items.flatMap((i) => ['d', 'l'].flatMap((f) => ['en', 'he'].map((sc) => `${i}-${f}-${sc}-${scale}x`))).sort();

describe('capture-plans/f10-b2.json (UI-451)', () => {
  // D352-9 (the designer's G8 round 1 on #352): m04's unknown and cross-script states and o04's body alone are their own
  // items (m04b, o04b), as the stage does not scroll and they fell below the fold at 2.0.
  it('holds 184 shots: 160 at 1.0 and 2.0 (m04b and o04b among them), 4 at 1.5 for m06, 8 at 1.3 and 8 more at 1.5 for o01 and o02, and 4 at the other tiers', () => {
    expect(plan.id).toBe('f10-b2');
    expect(ITEMS).toEqual(expect.arrayContaining(['m04b', 'o04b']));
    expect(plan.shots).toHaveLength(184);
    expect(ids((s) => s.device.fontScale === 1.3)).toEqual(each(['o01', 'o02'], '1p3'));
    expect(ids((s) => s.device.fontScale === 1.5)).toEqual(each(['m06', 'o01', 'o02'], '1p5'));
    expect(ids((s) => s.device.fontScale === 2)).toEqual(each(ITEMS, '2'));
  });

  it('shoots every B2 scene (both faces, both scripts) at font 1.0 with motion on and battery saver off', () => {
    const want = ['dark', 'light'].flatMap((f) => ITEMS.flatMap((i) => ['latin', 'hebrew'].map((s) => `f10b2.abyss.${f}.${i}.${s}`))).sort();
    const base = plan.shots.filter((s) => s.device.fontScale === 1 && s.device.animatorScale === 1 && !s.device.powerSave);
    expect(base.map((s) => s.scene).sort()).toEqual(want);
  });

  it('shoots Transport (m07) and Toggle (o05) at the low tier under battery saver (-db) and at the still tier with motion off (-lm)', () => {
    const other = plan.shots.filter((s) => s.device.powerSave || s.device.animatorScale !== 1);
    expect(other.map((s) => [s.id, s.device.powerSave, s.device.animatorScale, s.expect.tier]).sort()).toEqual([
      ['m07-d-he-1x-db', true, 1, 'low'], ['m07-l-he-1x-lm', false, 0, 'still'], ['o05-d-he-1x-db', true, 1, 'low'], ['o05-l-he-1x-lm', false, 0, 'still'],
    ]);
  });

  it.each(plan.shots.map((s) => [s.id, s] as const))('%s: dir follows the script, night the face; the id names its scene and font scale', (_id, s) => {
    const sm = SCENE.exec(s.scene);
    const im = ID.exec(s.id);
    expect([s.id, sm !== null, im !== null]).toEqual([s.id, true, true]);
    const [, face, item, script] = sm!;
    const [, idItem, idFace, idScript, idScale] = im!;
    expect([s.id, s.args.dir, s.device.night]).toEqual([s.id, script === 'hebrew' ? 'rtl' : 'ltr', face === 'dark' ? 'yes' : 'no']);
    expect([idItem, idFace, idScript]).toEqual([item, face[0], script === 'hebrew' ? 'he' : 'en']);
    expect([s.id, s.device.fontScale]).toEqual([s.id, Number(idScale.replace('p', '.'))]);
  });

  it('is the one part of the B2 G8 session, g8-b2.json', () => {
    expect(load('g8-b2.json')).toEqual({ id: 'g8-b2', parts: [{ plan: 'f10-b2.json' }] });
  });
});
