// mobile/KokonadaHealth/src/__tests__/shadow.f10PlusInsets.test.ts
// RA-11 (#345 at f3b3705): every F10 item that takes the window's bottom inset is in the ⊕ plan run on API 30 and API 36.
/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

const PLANS = path.resolve(__dirname, '../../scripts/lab/capture-plans');
const plus = JSON.parse(fs.readFileSync(path.join(PLANS, 'f10-b1-plus.json'), 'utf8')) as { shots: { id: string }[] };
const scenes = fs.readFileSync(path.resolve(__dirname, '../design/lab/f10/F10Scenes.tsx'), 'utf8');

describe('shadow: the ⊕ plan covers every bottom-inset scene (RA-11)', () => {
  it('names each F10 item whose body reads bottomInset', () => {
    const readers = [...scenes.matchAll(/^function ([CH]\d\d)\(\{[^}]*\bbottomInset\b[^}]*\}: F10BodyProps\)/gm)].map((m) => m[1].toLowerCase());
    expect(readers.sort()).toEqual(['c12', 'h12', 'h13', 'h16']);
    const items = new Set(plus.shots.map((s) => s.id.slice(0, 3)));
    expect(readers.filter((i) => !items.has(i))).toEqual([]);
  });
});
