// P2's lab scenes (X1-B, DEC-195): the real SessionPage over fake ports, one scene per state and face, ids
// `pages.abyss.<face>.P2.<state>`. Minimal, for the deferred capture session: the stage provides what the shell would
// (the direction, the copy port from P2's spec and the en catalog, the window insets, focus always on, no chrome rects).

import React, { useContext, useLayoutEffect, useMemo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { LabModeProvider } from '../../../v2/components/ReservedSlot/labMode.tsx';
import { createCopyPort } from '../../../v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../v2/copy/useCopy.ts';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets.ts';
import { DirectionProvider } from '../../../v2/tokens/DirectionProvider.tsx';
import { DIRECTIONS, type Face } from '../../../v2/tokens/tokens.generated.ts';
import { CATALOG_EN } from '../../../../i18n/catalog.en.ts';
import { ChromeRectsContext } from '../../../../pages/P1/navigation/useChromeRects.ts';
import { ScreenFocusContext } from '../../../../pages/P1/navigation/useScreenFocus.ts';
import { P2_COPY_SPEC, P2_NEUTRAL_KEYS } from '../../../../pages/P2/copy/keys.ts';
import { SessionPage } from '../../../../pages/P2/SessionPage.tsx';
import { useStageInsets } from '../../f10/stageInsets.tsx';
import type { LabFaceId } from '../../fonts.ts';
import { Probe } from '../../probe/Probe.tsx';
import type { Scene, SceneProps } from '../../scenes.ts';
import { LabMotionPortsContext, SceneFactsContext, usePolicyTier } from '../../scenes/FieldScene.tsx';
import { useMeasuredView } from '../../scenes/useMeasuredView.ts';
import { P2_LAB_STATES, p2LabPorts, type P2LabState } from './fakePorts.ts';

const P2_PORT = createCopyPort({
  spec: P2_COPY_SPEC,
  catalogs: { en: Object.fromEntries(P2_NEUTRAL_KEYS.map((k) => [k, CATALOG_EN[k]])) },
});
const FOCUSED = { get: () => true, subscribe: () => () => undefined };
const NO_CHROME = { get: () => null, subscribe: () => () => undefined };
const FONTS: readonly LabFaceId[] = ['Heebo-Regular', 'Heebo-Medium', 'Heebo-SemiBold', 'Bellefair-Regular'];

export const p2SceneId = (face: Face, state: P2LabState) => `pages.abyss.${face}.P2.${state}`;

function parse(id: string): { face: Face; state: P2LabState } {
  for (const face of ['dark', 'light'] as const) for (const state of P2_LAB_STATES) if (p2SceneId(face, state) === id) return { face, state };
  throw new Error(`"${id}" is not a P2 lab scene`);
}

function P2Scene({ params }: SceneProps) {
  const { face, state } = parse(params.scene);
  const { observed, unreadable } = usePolicyTier(params.scene);
  const facts = useContext(SceneFactsContext);
  const motion = useContext(LabMotionPortsContext);
  const insets = useStageInsets();
  // As the hero scene: the page (and its field) mounts only once the stage has a size (UI-175).
  const { size, onLayout } = useMeasuredView();
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (insets !== null) facts?.({ tier: observed, stageTopPx: insets.top * PixelRatio.get() });
    else facts?.({ tier: null });
  }, [facts, observed, unreadable, insets]);
  const ports = useMemo(() => (motion === null ? null : p2LabPorts(state, motion)), [state, motion]);
  const system = useMemo(() => ({ top: insets?.top ?? 0, bottom: insets?.bottom ?? 0, start: 0, end: 0, keyboard: 0 }), [insets]);
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: DIRECTIONS.abyss.color[face].ground.hex }]}>
      <View testID="p2.lab.stage" style={styles.stage} onLayout={onLayout}>
        {ports === null || size === null ? null : (
          <DirectionProvider direction="abyss" face={face}>
            <LabModeProvider value>
              <CopyProvider port={P2_PORT}>
                <SystemInsetsContext.Provider value={system}>
                  <ScreenFocusContext.Provider value={FOCUSED}>
                    <ChromeRectsContext.Provider value={NO_CHROME}>
                      <SessionPage ports={ports} />
                    </ChromeRectsContext.Provider>
                  </ScreenFocusContext.Provider>
                </SystemInsetsContext.Provider>
              </CopyProvider>
            </LabModeProvider>
          </DirectionProvider>
        )}
      </View>
    </Probe>
  );
}

/** Every P2 scene, both faces × every lab state. */
export const P2_SCENES: Readonly<Record<string, Scene>> = Object.fromEntries((['dark', 'light'] as const).flatMap((face) => P2_LAB_STATES.map((state) => [
  p2SceneId(face, state),
  { periodMs: 60_000, probes: ['stage'], fonts: FONTS, typefaces: true, Component: P2Scene } satisfies Scene,
])));

const styles = StyleSheet.create({
  stage: { flex: 1 },
});
