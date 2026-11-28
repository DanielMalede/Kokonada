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
// scenes without editing scenes.ts. It starts empty; its ids are `pages.abyss.<face>.<P>.<…>`.

const NOOP = (() => null) as unknown as Scene['Component'];
const scene = (): Scene => ({ periodMs: 1000, probes: ['stage'], Component: NOOP });
const empty = () => Object.fromEntries((Object.keys(SCENE_GROUP_FACES) as SceneGroupName[]).map((g) => [g, {}])) as Record<SceneGroupName, Record<string, Scene>>;

describe('the page scene group', () => {
  it('is registered with both faces, and starts empty', () => {
    expect(SCENE_GROUP_FACES.pages).toEqual(['dark', 'light']);
    expect(SCENE_GROUPS.pages).toBe(PAGES_SCENES);
    expect(Object.keys(PAGES_SCENES)).toEqual([]);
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
