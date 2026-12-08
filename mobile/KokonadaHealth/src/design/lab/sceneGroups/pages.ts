// The lab's page scene group (PR-SEAMS; the B1-B3 build plan, D5 A; X1-B, DEC-195). Page lab files live under
// src/design/lab/pages/<P>/, never under src/pages (B1 charter §0.2), and each batch registers its pages' scenes
// here once, so page lanes add scenes without editing scenes.ts. Ids are `pages.abyss.<face>.<P>.<…>`, which
// scenes.ts's composeScenes holds them to. It starts empty: the first page lane adds the first scene.

import type { Scene } from '../scenes';
import { P14_SCENES } from '../pages/P14/scenes';

export const PAGES_SCENES: Readonly<Record<string, Scene>> = {
  'pages.abyss.dark.P14.about': P14_SCENES['pages.abyss.dark.P14.about'],
  'pages.abyss.light.P14.about': P14_SCENES['pages.abyss.light.P14.about'],
  'pages.abyss.dark.P14.licences': P14_SCENES['pages.abyss.dark.P14.licences'],
  'pages.abyss.light.P14.licences': P14_SCENES['pages.abyss.light.P14.licences'],
};
