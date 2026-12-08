// The lab's page scene group (PR-SEAMS; the B1-B3 build plan, D5 A; X1-B, DEC-195). Page lab files live under
// src/design/lab/pages/<P>/, never under src/pages (B1 charter §0.2), and each batch registers its pages' scenes
// here once, so page lanes add scenes without editing scenes.ts. Ids are `pages.abyss.<face>.<P>.<…>`, which
// scenes.ts's composeScenes holds them to. The test build (own:v2-test-build) registers every page lane's scenes.

import type { Scene } from '../scenes';
import { P1_SCENES } from '../pages/P1/scenes';
import { P2_SCENES } from '../pages/P2/scenes';
import { P3_SCENES } from '../pages/P3/scenes';
import { P4_SCENES } from '../pages/P4/scenes';
import { P5_LAB_SCENES } from '../pages/P5/scenes';
import { P6_SCENES } from '../pages/P6/scenes';
import { P7_SCENES } from '../pages/P7/scenes';
import { P8_SCENES } from '../pages/P8/scenes';
import { P9_SCENES } from '../pages/P9/scenes';
import { P10_SCENES } from '../pages/P10/scenes';
import { P11_SCENE, P11_SCENE_IDS } from '../pages/P11/scenes';
import { P12_SCENES } from '../pages/P12/scenes';
import { P14_SCENES } from '../pages/P14/scenes';

const P11_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(P11_SCENE_IDS.map((id) => [id, P11_SCENE]));

export const PAGES_SCENES: Readonly<Record<string, Scene>> = {
  ...P1_SCENES,
  ...P2_SCENES,
  ...P3_SCENES, // P3: pages.abyss.<face>.P3.<state>, one per face and state (pages/P3/scenes.tsx)
  ...P4_SCENES,
  ...P5_LAB_SCENES,
  ...P6_SCENES,
  ...P7_SCENES,
  ...P8_SCENES,
  ...P9_SCENES,
  ...P10_SCENES,
  ...P11_SCENES,
  ...P12_SCENES,
  ...P14_SCENES,
};
