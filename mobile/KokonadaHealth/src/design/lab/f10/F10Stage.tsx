// The stage every F10 scene draws on (G8, the designer's capture plan of 2026-12-01 §7): the scene's face on the ground,
// v2's direction around it, the lab mode on (a reserved place shows its inert outline, P1 charter §0.3), and the tier the
// app's motion policy gives on the device's settings (usePolicyTier, as the field's policy scenes take it), which the
// stage reports to LabRoot for READY and hands to the scene's body. One column under the status bar, with the gutter on
// both sides, so it mirrors with the page and its one probe, the stage, lands the same under either direction.
// The top inset is the window's, as it arrives (f10/stageInsets.tsx; UI-522), never StatusBar.currentHeight, which React
// Native may export as 0 for the whole process. Until the provider has reported the window's insets the stage reports no
// tier, so READY waits; past F10_INSET_DEADLINE_MS it says the inset cannot be known, which LabRoot sends as an ERROR. A
// reported 0 is known: a window below the status bar (API 30 and 34, where edge to edge is not enforced and
// android/gradle.properties leaves edgeToEdgeEnabled false) has nothing above it to clear.

import React, { useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LabModeProvider, Text } from '../../v2/components';
import type { MotionTier } from '../../v2/motion/useMotionPolicy';
import { DirectionProvider } from '../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../v2/tokens/tokens.generated';
import { Probe } from '../probe/Probe';
import { SceneFactsContext, usePolicyTier } from '../scenes/FieldScene';
import { f10Scene, F10_ITEMS, type F10Item, type F10Script } from './f10Ids';
import { useStageTop } from './stageInsets';

export type F10BodyProps = { readonly face: Face; readonly script: F10Script; readonly tier: MotionTier };

/** How long the stage waits for the window's top inset before it says it cannot be known (well inside the harness's 30 s). */
export const F10_INSET_DEADLINE_MS = 5000;

export function F10Stage({ sceneId, body: Body }: { readonly sceneId: string; readonly body: (p: F10BodyProps) => ReactNode }) {
  const { face, item, script } = f10Scene(sceneId);
  const { tier, observed, unreadable } = usePolicyTier(sceneId);
  const facts = useContext(SceneFactsContext);
  const top = useStageTop();
  const insetKnown = top !== null;
  const [insetLate, setInsetLate] = useState(false);
  useEffect(() => {
    if (insetKnown) return undefined;
    const handle = setTimeout(() => setInsetLate(true), F10_INSET_DEADLINE_MS);
    return () => clearTimeout(handle);
  }, [insetKnown]);
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (insetKnown) facts?.({ tier: observed });
    else facts?.(insetLate ? { tier: null, unreadable: `the top window inset never arrived within ${F10_INSET_DEADLINE_MS} ms (UI-522)` } : { tier: null });
  }, [facts, observed, unreadable, insetKnown, insetLate]);
  const direction = DIRECTIONS.abyss;
  const inset = { paddingTop: (top ?? BASE.spacing['0']) + BASE.spacing['5'], paddingHorizontal: direction.layout.gutter };
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: direction.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <View testID={`f10.${item}.column`} style={[styles.stage, inset]}>
            <Text role="caption" script="latin" tone="tertiary" testID={`f10.${item}.title`}>{title(item)}</Text>
            <View style={styles.gap} />
            <Body face={face} script={script} tier={tier} />
          </View>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

/** A state's caption: lab annotation, Latin in both scripts. */
export function StateLabel({ children }: { readonly children: string }) {
  return (
    <View style={styles.label}>
      <Text role="caption" script="latin" tone="tertiary">{children}</Text>
    </View>
  );
}

const title = (item: F10Item) => `${item.toUpperCase()} · ${F10_ITEMS.find((i) => i.id === item)?.component ?? item}`;

const styles = StyleSheet.create({
  stage: { flex: 1 },
  gap: { height: BASE.spacing['3'] },
  label: { marginTop: BASE.spacing['5'], marginBottom: BASE.spacing['2'] },
});
