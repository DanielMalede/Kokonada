// The lab's F10 scene group (G8, the designer's capture plan of 2026-12-01 §7): one scene per F10 B1 component, ids
// `f10.abyss.<face>.<item>.<script>` (f10/f10Ids.ts). It lives in its own file, as the other groups do, so scenes.ts composes
// it and refuses an id without the group's prefix or one already in the catalogue. They draw no field: each is on the
// ground, on the field's master period (it never moves by the clock), with the stage as its one probe. Each declares every
// lab face, so READY waits until all the faces a component may draw in are in.

import React from 'react';
import { BASE } from '../../v2/tokens/tokens.generated';
import { f10Scene, F10_ITEMS, F10_SCRIPTS, f10SceneId } from '../f10/f10Ids';
import { F10_BODIES } from '../f10/F10Scenes';
import { F10Stage } from '../f10/F10Stage';
import { StageInsetsProvider } from '../f10/stageInsets';
import { FIELD_FACES } from '../fieldScenes';
import { LAB_FACES, type LabFaceId } from '../fonts';
import type { Scene, SceneProps } from '../scenes';

export const F10_SCENE_PROBES: readonly string[] = ['stage'];
export const F10_SCENE_FONTS = Object.keys(LAB_FACES) as readonly LabFaceId[];

/** One component for every F10 scene: the stage, with the body the id's item names, under the window's insets (UI-522). */
function F10Scene({ params }: SceneProps) {
  return React.createElement(StageInsetsProvider, null,
    React.createElement(F10Stage, { sceneId: params.scene, body: F10_BODIES[f10Scene(params.scene).item] }));
}

export const F10_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries(
  FIELD_FACES.flatMap((face) => F10_ITEMS.flatMap(({ id }) => F10_SCRIPTS.map((script) => [
    f10SceneId(face, id, script),
    { periodMs: BASE.field.clock.T, probes: F10_SCENE_PROBES, fonts: F10_SCENE_FONTS, Component: F10Scene },
  ]))),
);
