/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { F10B3_ITEMS } from '../f10batch/batchIds';

// The B3 G8 capture plans (UI-516), pinned as they are reviewed. The harness runs a plan on one device and cannot set its
// width, its orientation or its API level, so each device class B3's specs name has a plan of its own, the one part of its
// own session, and each of its shot ids carries the class: a -n320 shot run on a wide phone would be the wrong picture
// under the right name.
//   · f10-b3.json (g8-b3.json): the main phone AVD (portrait). Every scene in both faces and scripts at 1.0 and
//     2.0; ConsentChoicePair (k01–k03) also at 1.3 and 1.5 (P5 §11 G8-5); the policy's other tiers on the pair and the
//     Dialog.
//   · f10-b3-n320.json and f10-b3-ls.json: the 320 dp AVD and a landscape phone (P5 §0.1 -N320, -LS): the pair stacked and
//     side by side and the Dialog's 260-, 330- and 340-character bodies at 2.0 (G8-3, RA-8, CA342-4).
//   · f10-b3-a30.json, f10-b3-a34.json and f10-b3-a36.json: the ⊕ shots (P5-09: @30, @34 and @36, 3-button, gesture and edge to edge) of the
//     one B3 component that draws under the system bars, the Dialog: the short confirm at 1.0 and the 340 body at 1.0 and
//     2.0, -D1 and -L1, one plan per API level, whatever API the main AVD runs.

type Shot = { id: string; scene: string; args: Record<string, string>; device: { fontScale: number; night: string; animatorScale: number; powerSave: boolean }; expect: { tier: string } };
const DIR = path.resolve(__dirname, '../../../../scripts/lab/capture-plans');
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const shotsOf = (f: string) => (load(f) as { shots: Shot[] }).shots;
const SCENE = /^f10b3\.abyss\.(dark|light)\.(k\d\d[a-z]?)\.(latin|hebrew)$/;
const ID = /^(k\d\d[a-z]?)-([dl])-(en|he)-(\d(?:p\d)?)x(-db|-lm|-n320|-ls|-a30|-a34|-a36)?$/;
const ITEMS = F10B3_ITEMS.map((i) => i.id);
const each = (items: readonly string[], scale: string, suffix = '', faces = ['d', 'l'], scripts = ['en', 'he']) =>
  items.flatMap((i) => faces.flatMap((f) => scripts.map((sc) => `${i}-${f}-${sc}-${scale}x${suffix}`))).sort();
const FILES = ['f10-b3.json', 'f10-b3-n320.json', 'f10-b3-ls.json', 'f10-b3-a30.json', 'f10-b3-a34.json', 'f10-b3-a36.json'];
const NARROW = ['k01', 'k02', 'k08', 'k09', 'k10'];

describe('capture-plans/f10-b3.json (UI-516), the main phone AVD', () => {
  const shots = shotsOf('f10-b3.json');
  const ids = (pred: (s: Shot) => boolean) => shots.filter(pred).map((s) => s.id).sort();

  // UI-661 and D352-9: k01's Decline-long pair is its own item, k01b, at 1.0, 1.3, 1.5 and 2.0; D352-3: k11b opens the
  // Dialog not busy and then goes busy, at 1.0 and 2.0.
  it('holds 172 shots: 136 at 1.0 and 2.0 (k01b and k11b among them), 16 at 1.3 and 16 at 1.5 for the pair, and 4 at the other tiers', () => {
    expect(ITEMS).toEqual(expect.arrayContaining(['k01b', 'k11b']));
    expect(shots).toHaveLength(172);
    expect(ids((s) => s.device.fontScale === 1.3)).toEqual(each(['k01', 'k01b', 'k02', 'k03'], '1p3'));
    expect(ids((s) => s.device.fontScale === 1.5)).toEqual(each(['k01', 'k01b', 'k02', 'k03'], '1p5'));
    expect(ids((s) => s.device.fontScale === 2)).toEqual(each(ITEMS, '2'));
  });

  it('shoots every B3 scene (both faces, both scripts) at font 1.0 with motion on and battery saver off', () => {
    const want = ['dark', 'light'].flatMap((f) => ITEMS.flatMap((i) => ['latin', 'hebrew'].map((s) => `f10b3.abyss.${f}.${i}.${s}`))).sort();
    expect(shots.filter((s) => s.device.fontScale === 1 && s.device.animatorScale === 1 && !s.device.powerSave).map((s) => s.scene).sort()).toEqual(want);
  });

  it('shoots the pair (k01) and the Dialog (k06) at the low tier (-db) and the still tier (-lm)', () => {
    expect(shots.filter((s) => s.device.powerSave || s.device.animatorScale !== 1).map((s) => [s.id, s.expect.tier]).sort()).toEqual([
      ['k01-d-he-1x-db', 'low'], ['k01-l-he-1x-lm', 'still'], ['k06-d-he-1x-db', 'low'], ['k06-l-he-1x-lm', 'still'],
    ]);
  });
});

describe('capture-plans/f10-b3-n320.json', () => {
  it('holds the pair and the Dialog’s 260, 330 and 340 bodies at 2.0, both faces and scripts: 20 shots, each id ending -n320', () => {
    expect(shotsOf('f10-b3-n320.json').map((s) => s.id).sort()).toEqual(each(NARROW, '2', '-n320'));
  });
});

// D352-8 (the designer's G8 round 1 on #352): G8-5's side-by-side item is "side by side × both faces × 1.0 to 2.0 × LTR
// and RTL" at the real 560 column, which only the landscape AVD has. So -ls holds k02 and k03 at 1.0, 1.3, 1.5 and 2.0
// beside the 2.0 set -n320 shares.
describe('capture-plans/f10-b3-ls.json', () => {
  it('holds the 2.0 set (20) and k02 and k03 at 1.0, 1.3 and 1.5, and k03 at 2.0 (28 more): 48 shots, each id ending -ls', () => {
    const want = [...each(NARROW, '2', '-ls'), ...each(['k02', 'k03'], '1', '-ls'), ...each(['k02', 'k03'], '1p3', '-ls'), ...each(['k02', 'k03'], '1p5', '-ls'), ...each(['k03'], '2', '-ls')].sort();
    expect(shotsOf('f10-b3-ls.json').map((s) => s.id).sort()).toEqual(want);
  });

  it('so k02 and k03 are each at all four scales there', () => {
    const ids = shotsOf('f10-b3-ls.json').map((s) => s.id);
    for (const item of ['k02', 'k03']) for (const scale of ['1', '1p3', '1p5', '2']) expect([item, scale, ids.filter((i) => i.startsWith(`${item}-`) && i.includes(`-${scale}x-`)).length]).toEqual([item, scale, 4]);
  });
});

describe.each([['f10-b3-a30.json', '-a30'], ['f10-b3-a34.json', '-a34'], ['f10-b3-a36.json', '-a36']])('capture-plans/%s (⊕)', (file, suffix) => {
  it(`holds the Dialog's ⊕ shots, -D1 and -L1: the short confirm at 1.0 and the 340 body at 1.0 and 2.0, each id ending ${suffix}`, () => {
    expect(shotsOf(file).map((s) => s.id).sort()).toEqual([...each(['k06'], '1', suffix, ['d', 'l'], ['en']), ...each(['k10'], '1', suffix, ['d', 'l'], ['en']), ...each(['k10'], '2', suffix, ['d', 'l'], ['en'])].sort());
  });

  it('each of its shots is a main-AVD shot of the same scene and scale, on that API level', () => {
    const main = new Set(shotsOf('f10-b3.json').map((s) => s.id));
    for (const s of shotsOf(file)) expect([s.id, main.has(s.id.slice(0, -suffix.length))]).toEqual([s.id, true]);
  });
});

describe('the B3 plans together', () => {
  it.each(FILES.flatMap((f) => shotsOf(f).map((s) => [f, s.id, s] as const)))('%s %s: dir follows the script, night the face; the id names its scene and font scale', (_f, _id, s) => {
    const sm = SCENE.exec(s.scene);
    const im = ID.exec(s.id);
    expect([s.id, sm !== null, im !== null]).toEqual([s.id, true, true]);
    const [, face, item, script] = sm!;
    const [, idItem, idFace, idScript, idScale] = im!;
    expect([s.id, s.args.dir, s.device.night]).toEqual([s.id, script === 'hebrew' ? 'rtl' : 'ltr', face === 'dark' ? 'yes' : 'no']);
    expect([idItem, idFace, idScript]).toEqual([item, face[0], script === 'hebrew' ? 'he' : 'en']);
    expect([s.id, s.device.fontScale]).toEqual([s.id, Number(idScale.replace('p', '.'))]);
  });

  it('no shot id is used twice across them, so no two captures share a folder', () => {
    const all = FILES.flatMap((f) => shotsOf(f).map((s) => s.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it('a width, landscape or API-level suffix is only in the plan of that device class', () => {
    for (const f of FILES) {
      const cls = /-(n320|ls|a30|a34|a36)\.json$/.exec(f)?.[1] ?? null;
      for (const s of shotsOf(f)) {
        const suffix = /-(n320|ls|a30|a34|a36)$/.exec(s.id)?.[1] ?? null;
        expect([f, s.id, suffix]).toEqual([f, s.id, cls]);
      }
    }
  });

  it.each([['g8-b3.json', 'f10-b3.json'], ['g8-b3-n320.json', 'f10-b3-n320.json'], ['g8-b3-ls.json', 'f10-b3-ls.json'], ['g8-b3-a30.json', 'f10-b3-a30.json'], ['g8-b3-a34.json', 'f10-b3-a34.json'], ['g8-b3-a36.json', 'f10-b3-a36.json']])('%s is its own session, its one part %s', (session, part) => {
    expect(load(session)).toEqual({ id: session.replace(/\.json$/, ''), parts: [{ plan: part }] });
  });
});
