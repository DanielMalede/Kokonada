// P7's lab scenes (spec §7 captures; base rules: every grant state in the lab comes from a fake BodyPort). Minimal: one
// scene per state the deferred capture session needs first, each a BodyPage over createFakeBodyPort on a fixed clock.
// Ids are `pages.abyss.<face>.P7.<state>` (sceneGroups/pages.ts registers them).

import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { BodyPage } from '../../../../pages/P7/BodyPage.tsx';
import { P7_COPY_SPEC, p7CatalogEn } from '../../../../pages/P7/copy/keys.ts';
import { LabModeProvider } from '../../../v2/components';
import { createCopyPort } from '../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../v2/copy/useCopy';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated';
import type { BodyView } from '../../../../app/ports/body.ts';
import type { LabFaceId } from '../../fonts';
import { Probe } from '../../probe/Probe';
import type { Scene, SceneProps } from '../../scenes';
import { createFakeBodyPort, fullBodyView } from './fakeBodyPort.ts';

/** The lab's fixed wall clock: 2026-12-08 09:00 UTC. */
const LAB_NOW = Date.UTC(2026, 11, 8, 9, 0, 0);
const LAB_TAG = 'RESERVED · not final';
const NO_SLEEP = { deep: null, light: null, rem: null, night: null, at: null } as const;

/** Each scene's view, by state. */
const STATES: Readonly<Record<string, (now: number) => BodyView>> = {
  full: fullBodyView,
  noGrant: (now) => ({ ...fullBodyView(now), grant: 'none' }),
  staleGrant: (now) => ({ ...fullBodyView(now), grant: 'stale' }),
  noSource: (now) => ({ ...fullBodyView(now), restingHr: null, hrv: null, liveHr: null, hcLinked: false, sleep: NO_SLEEP }),
  partial: (now) => ({ ...fullBodyView(now), access: 'partial', hrv: null, sleep: NO_SLEEP }),
  networkError: (now) => ({ ...fullBodyView(now), error: { kind: 'network', retryAfterMs: null } }),
  garmin: (now) => ({ ...fullBodyView(now), garmin: { linked: true, model: 'Venu 3', bodyBattery: 61 } }),
};

const copyPort = createCopyPort({ spec: P7_COPY_SPEC, catalogs: { en: p7CatalogEn() }, mode: 'release' });
export const P7_SCENE_FONTS: readonly LabFaceId[] = ['Heebo-Light', 'Heebo-Regular', 'Heebo-Medium', 'Heebo-SemiBold'];

function stateOf(id: string): { face: Face; state: string } {
  const [, , face, , state] = id.split('.');
  return { face: face as Face, state };
}

function P7Scene({ params }: SceneProps) {
  const { face, state } = stateOf(params.scene);
  const port = useMemo(() => createFakeBodyPort((STATES[state] ?? fullBodyView)(LAB_NOW)), [state]);
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <CopyProvider port={copyPort}>
            <BodyPage port={port} tier="still" focused={false} now={() => LAB_NOW} labTag={LAB_TAG} />
          </CopyProvider>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

const scene: Scene = { periodMs: BASE.field.clock.T, probes: ['stage'], fonts: P7_SCENE_FONTS, Component: P7Scene };

/** The scene ids: every state on the dark face, and the starred ones on the light face too (G8d). */
export const P7_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries([
  ...Object.keys(STATES).map((s) => [`pages.abyss.dark.P7.${s}`, scene] as const),
  ...['full', 'noGrant', 'noSource'].map((s) => [`pages.abyss.light.P7.${s}`, scene] as const),
]);

const styles = StyleSheet.create({ stage: { flex: 1 } });
