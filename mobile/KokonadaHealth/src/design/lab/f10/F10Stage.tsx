// The stage every F10 scene draws on (G8, the designer's capture plan of 2026-12-01 §7): the scene's face on the ground,
// v2's direction around it, the lab mode on (a reserved place shows its inert outline, P1 charter §0.3), and the tier the
// app's motion policy gives on the device's settings (usePolicyTier, as the field's policy scenes take it), which the
// stage reports to LabRoot for READY and hands to the scene's body. One column under the status bar, with the gutter on
// both sides, so it mirrors with the page and its one probe, the stage, lands the same under either direction.

import React, { useContext, useLayoutEffect, type ReactNode } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { LabModeProvider, Text } from '../../v2/components';
import type { MotionTier } from '../../v2/motion/useMotionPolicy';
import { DirectionProvider } from '../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../v2/tokens/tokens.generated';
import { Probe } from '../probe/Probe';
import { SceneFactsContext, usePolicyTier } from '../scenes/FieldScene';
import { f10Scene, F10_ITEMS, type F10Item, type F10Script } from './f10Ids';

export type F10BodyProps = { readonly face: Face; readonly script: F10Script; readonly tier: MotionTier };

export function F10Stage({ sceneId, body: Body }: { readonly sceneId: string; readonly body: (p: F10BodyProps) => ReactNode }) {
  const { face, item, script } = f10Scene(sceneId);
  const { tier, observed, unreadable } = usePolicyTier(sceneId);
  const facts = useContext(SceneFactsContext);
  useLayoutEffect(() => {
    facts?.(unreadable === null ? { tier: observed } : { tier: null, unreadable });
  }, [facts, observed, unreadable]);
  const direction = DIRECTIONS.abyss;
  const inset = { paddingTop: (StatusBar.currentHeight ?? BASE.spacing['0']) + BASE.spacing['5'], paddingHorizontal: direction.layout.gutter };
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
