// The stage every B2 and B3 scene draws on (G8, UI-451 and UI-516): B1's F10 stage (f10/F10Stage.tsx), for the batch
// groups' ids. The scene's face on the ground, v2's direction around it, the lab mode on (a reserved place shows its inert
// outline), and the tier the app's motion policy gives on the device's settings (usePolicyTier), which the stage reports
// to LabRoot for READY and hands to the scene's body. One column under the status bar, with the gutter on both sides, so
// it mirrors with the page and its one probe, the stage, lands the same under either direction.
//
// The insets are the window's, as they arrive (windowInsets.tsx), never StatusBar.currentHeight. Until the provider has
// reported them the stage reports no tier and draws no body, so READY waits; past BATCH_INSET_DEADLINE_MS it says they
// cannot be known, which LabRoot sends as an ERROR. A reported 0 is known: a window inside the bars (API 30 and 34, where
// edge to edge is not enforced) has nothing to clear. The body gets both insets for the Dialog, which takes them.

import React, { useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { LabModeProvider, Text } from '../../v2/components';
import type { MotionTier } from '../../v2/motion/useMotionPolicy';
import { DirectionProvider } from '../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../v2/tokens/tokens.generated';
import { Probe } from '../probe/Probe';
import { SceneFactsContext, usePolicyTier } from '../scenes/FieldScene';
import { batchComponent, batchScene, type BatchScript } from './batchIds';
import { useWindowInsets } from './windowInsets';

export type BatchInsets = { readonly top: number; readonly bottom: number };
export type BatchBodyProps = { readonly face: Face; readonly script: BatchScript; readonly tier: MotionTier; readonly insets: BatchInsets };

/** How long the stage waits for the window's insets before it says they cannot be known (well inside the harness's 30 s). */
export const BATCH_INSET_DEADLINE_MS = 5000;

export function BatchStage({ sceneId, body: Body }: { readonly sceneId: string; readonly body: (p: BatchBodyProps) => ReactNode }) {
  const { group, face, item, script } = batchScene(sceneId);
  const { tier, observed, unreadable } = usePolicyTier(sceneId);
  const facts = useContext(SceneFactsContext);
  const insets = useWindowInsets();
  const known = insets !== null;
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (known) return undefined;
    const handle = setTimeout(() => setLate(true), BATCH_INSET_DEADLINE_MS);
    return () => clearTimeout(handle);
  }, [known]);
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    // RA-2: the top inset the column was laid out with, in px as READY carries it (stageTopPx, as the F10 stage's), 0
    // included, so the harness can hold it to the window's mode.
    else if (insets !== null) facts?.({ tier: observed, stageTopPx: insets.top * PixelRatio.get() });
    else facts?.(late ? { tier: null, unreadable: `the window insets never arrived within ${BATCH_INSET_DEADLINE_MS} ms (UI-522)` } : { tier: null });
  }, [facts, observed, unreadable, insets, late]);
  const direction = DIRECTIONS.abyss;
  const pad = { paddingTop: (insets?.top ?? BASE.spacing['0']) + BASE.spacing['5'], paddingHorizontal: direction.layout.gutter };
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: direction.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <View testID={`${group}.${item}.column`} style={[styles.stage, pad]}>
            <Text role="caption" script="latin" tone="tertiary" testID={`${group}.${item}.title`}>{`${item.toUpperCase()} · ${batchComponent(group, item)}`}</Text>
            <View style={styles.gap} />
            {insets === null ? null : <Body face={face} script={script} tier={tier} insets={insets} />}
          </View>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  gap: { height: BASE.spacing['3'] },
});
