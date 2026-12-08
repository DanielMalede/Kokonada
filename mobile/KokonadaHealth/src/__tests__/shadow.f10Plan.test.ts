// mobile/KokonadaHealth/src/__tests__/shadow.f10Plan.test.ts
/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// RA-1 (#335): in the F10 G8 plan, the direction follows the scene's script, the id names its scene and font scale, and the
// scenes it leaves out are named, so a hand edit cannot mirror a capture or drop a scene without a red test.
type Shot = { id: string; scene: string; args: Record<string, string>; device: { fontScale: number } };
const plan = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../scripts/lab/capture-plans/f10-b1.json'), 'utf8')) as { shots: Shot[] };
const SCENE = /^f10\.abyss\.(dark|light)\.([ch]\d\d)\.(latin|hebrew)$/;
// The scale in an id is `1x`, `2x`, or `1p5x` for 1.5 (an id may hold no dot).
const ID = /^([ch]\d\d)-([dl])-(en|he)-(\d(?:p\d)?)x(?:-[a-z0-9]+)?$/;
const ITEMS = 'c01 c02 c03 c04 c05 c06 c07 c08 c09 c10 c11 c12 h01 h02 h03 h04 h05 h06 h07 h08 h09 h10 h11 h12 h13 h14 h15 h16'.split(' ');

describe('shadow: capture-plans/f10-b1.json (RA-1)', () => {
  it('holds the 216 shots it was reviewed with, the 8 at font 1.5 for C09 and H06 (UI-482, UI-485), and the 8 of H16 (D335-2)', () => {
    expect(plan.shots).toHaveLength(232);
    expect(plan.shots.filter((s) => s.id.startsWith('h16-')).map((s) => s.id).sort()).toEqual(
      ['d', 'l'].flatMap((f) => ['en', 'he'].flatMap((sc) => ['1x', '2x'].map((x) => `h16-${f}-${sc}-${x}`))).sort());
    const mid = plan.shots.filter((s) => s.device.fontScale === 1.5).map((s) => s.id).sort();
    const want = ['c09', 'h06'].flatMap((i) => ['d', 'l'].flatMap((f) => ['en', 'he'].map((sc) => `${i}-${f}-${sc}-1p5x`))).sort();
    expect(mid).toEqual(want);
  });

  it.each(plan.shots.map((s) => [s.id, s] as const))('%s: dir follows the script; the id names its scene and font scale', (_id, s) => {
    const sm = SCENE.exec(s.scene);
    const im = ID.exec(s.id);
    expect([s.id, sm !== null, im !== null]).toEqual([s.id, true, true]);
    const [, face, item, script] = sm!;
    const [, idItem, idFace, idScript, idScale] = im!;
    expect([s.id, s.args.dir]).toEqual([s.id, script === 'hebrew' ? 'rtl' : 'ltr']);
    expect([idItem, idFace, idScript]).toEqual([item, face[0], script === 'hebrew' ? 'he' : 'en']);
    expect([s.id, s.device.fontScale]).toEqual([s.id, Number(idScale.replace('p', '.'))]);
  });

  it('shoots every F10 scene at font scale 1 except the four the plan leaves out by design', () => {
    const all = ['dark', 'light'].flatMap((f) => ITEMS.flatMap((i) => ['latin', 'hebrew'].map((s) => `f10.abyss.${f}.${i}.${s}`)));
    const shot = new Set(plan.shots.filter((s) => s.device.fontScale === 1).map((s) => s.scene));
    expect(all.filter((id) => !shot.has(id)).sort()).toEqual([
      'f10.abyss.dark.h15.latin', 'f10.abyss.light.c11.hebrew', 'f10.abyss.light.c11.latin', 'f10.abyss.light.h15.latin',
    ]);
  });
});
