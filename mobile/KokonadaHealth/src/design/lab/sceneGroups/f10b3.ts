// The lab's F10 B3 scene group (G8, UI-516): one scene or more per PR-F10-B3 component, ids
// `f10b3.abyss.<face>.<item>.<script>` (f10batch/batchIds.ts). It lives in its own file, as the other groups do, so scenes.ts
// composes it and refuses an id without the group's prefix or one already in the catalogue. Like B1's, they draw no field:
// each is on the ground, on the field's master period (it never moves by the clock), with the stage as its one probe, under
// the window's insets (f10batch/windowInsets.tsx), and declares every lab face, so READY waits for all the faces it may draw.

import React from 'react';
import { BASE } from '../../v2/tokens/tokens.generated';
import { F10B3_BODIES } from '../f10batch/B3Scenes';
import { BatchStage } from '../f10batch/BatchStage';
import { batchScene, batchSceneId, BATCH_SCRIPTS, F10B3_ITEMS, type F10B3Item } from '../f10batch/batchIds';
import { WindowInsetsProvider } from '../f10batch/windowInsets';
import { FIELD_FACES } from '../fieldScenes';
import type { Scene, SceneProps } from '../scenes';
import { F10_SCENE_FONTS, F10_SCENE_PROBES } from './f10';

/** One component for every F10 B3 scene: the stage, with the body the id's item names, under the window's insets. */
function F10B3Scene({ params }: SceneProps) {
  const body = F10B3_BODIES[batchScene(params.scene).item as F10B3Item];
  return React.createElement(WindowInsetsProvider, null, React.createElement(BatchStage, { sceneId: params.scene, body }));
}

export const F10B3_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  FIELD_FACES.flatMap((face) => F10B3_ITEMS.flatMap(({ id }) => BATCH_SCRIPTS.map((script) => [
    batchSceneId('f10b3', face, id, script),
    { periodMs: BASE.field.clock.T, probes: F10_SCENE_PROBES, fonts: F10_SCENE_FONTS, Component: F10B3Scene },
  ]))),
);
