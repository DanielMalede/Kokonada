/// <reference types="node" />
// SCENES reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load: the setup stub lacks it (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../../../testing/guards/productionImports';
import { SCENE_GROUPS, SCENE_GROUP_FACES, composeScenes, type Scene, type SceneGroupName } from '../scenes';
import { PAGES_SCENES } from '../sceneGroups/pages';

// PR-SEAMS (the B1-B3 build plan, D5 A; X1-B, DEC-195): the page scene group. Page lab files live under
// src/design/lab/pages/<P>/, and each batch registers them once in sceneGroups/pages.ts, so page lanes add
// scenes without editing scenes.ts. The test build registers every page lane's scenes; its ids are `pages.abyss.<face>.<P>.<…>`.

const NOOP = (() => null) as unknown as Scene['Component'];
const scene = (): Scene => ({ periodMs: 1000, probes: ['stage'], Component: NOOP });
const empty = () => Object.fromEntries((Object.keys(SCENE_GROUP_FACES) as SceneGroupName[]).map((g) => [g, {}])) as Record<SceneGroupName, Record<string, Scene>>;

describe('the page scene group', () => {
  it('is registered with both faces, and carries every built page in both faces (test build)', () => {
    expect(SCENE_GROUP_FACES.pages).toEqual(['dark', 'light']);
    expect(SCENE_GROUPS.pages).toBe(PAGES_SCENES);
    const ids = Object.keys(PAGES_SCENES);
    for (const id of ids) expect(id).toMatch(/^pages\.abyss\.(dark|light)\.P\d+\./);
    const pagesIn = (face: string) => [...new Set(ids.filter((id) => id.startsWith(`pages.abyss.${face}.`)).map((id) => id.split('.')[3]))].sort();
    const BUILT = ['P1', 'P10', 'P11', 'P12', 'P14', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9'];
    expect(pagesIn('dark')).toEqual(BUILT);
    expect(pagesIn('light')).toEqual(BUILT);
    expect(Object.keys(composeScenes({}, { ...empty(), pages: PAGES_SCENES }))).toEqual(ids);
  });

  it('composes a planted page scene under its prefix, in either face', () => {
    const out = composeScenes({}, { ...empty(), pages: { 'pages.abyss.dark.P1.boot': scene(), 'pages.abyss.light.P11.signIn': scene() } });
    expect(Object.keys(out)).toEqual(['pages.abyss.dark.P1.boot', 'pages.abyss.light.P11.signIn']);
  });

  it.each([['P1.abyss.dark.boot'], ['pages.dark.P1'], ['pages.abyss.dusk.P1'], ['parts.abyss.dark.P1']])('refuses the page id %s', (id) => {
    expect(() => composeScenes({}, { ...empty(), pages: { [id]: scene() } })).toThrow(new RegExp(`"${id.replace(/\./g, '\\.')}".*pages`));
  });

  it('no lab directory sits under src/pages (B1 charter §0.2)', () => {
    const labDirs: string[] = [];
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        if (entry.name.toLowerCase() === 'lab') labDirs.push(path.relative(APP_ROOT, path.join(dir, entry.name)));
        walk(path.join(dir, entry.name));
      }
    };
    walk(path.join(APP_ROOT, 'src/pages'));
    expect(fs.existsSync(path.join(APP_ROOT, 'src/pages'))).toBe(true);
    expect(labDirs).toEqual([]);
  });
});
