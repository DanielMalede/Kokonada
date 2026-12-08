// The lab's page scene group (PR-SEAMS; the B1-B3 build plan, D5 A; X1-B, DEC-195). Page lab files live under
// src/design/lab/pages/<P>/, never under src/pages (B1 charter §0.2), and each batch registers its pages' scenes
// here once, so page lanes add scenes without editing scenes.ts. Ids are `pages.abyss.<face>.<P>.<…>`, which
// scenes.ts's composeScenes holds them to. It starts empty: the first page lane adds the first scene.

import { P5_SCENE_CHECK_ERROR, P5_SCENE_HELD, P5_SCENE_PREVIEW, P5_SCENE_REQUIRED } from '../pages/P5/scenes';
import type { Scene } from '../scenes';

export const PAGES_SCENES: Readonly<Record<string, Scene>> = {
  'pages.abyss.dark.P5.preview': P5_SCENE_PREVIEW,
  'pages.abyss.light.P5.preview': P5_SCENE_PREVIEW,
  'pages.abyss.dark.P5.held': P5_SCENE_HELD,
  'pages.abyss.light.P5.held': P5_SCENE_HELD,
  'pages.abyss.dark.P5.required': P5_SCENE_REQUIRED,
  'pages.abyss.light.P5.required': P5_SCENE_REQUIRED,
  'pages.abyss.dark.P5.checkError': P5_SCENE_CHECK_ERROR,
  'pages.abyss.light.P5.checkError': P5_SCENE_CHECK_ERROR,
};
