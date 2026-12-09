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

import React, { useCallback, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { PixelRatio, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { LabModeProvider, Text } from '../../v2/components';
import type { MotionTier } from '../../v2/motion/useMotionPolicy';
import { DirectionProvider } from '../../v2/tokens/DirectionProvider';
import { BASE, DIRECTIONS, type Face } from '../../v2/tokens/tokens.generated';
import { Probe } from '../probe/Probe';
import { SceneFactsContext, usePolicyTier } from '../scenes/FieldScene';
import { batchComponent, batchScene, type BatchScript } from './batchIds';
import { useWindowInsets } from './windowInsets';

export type BatchInsets = { readonly top: number; readonly bottom: number };
export type BatchBodyProps = {
  readonly face: Face;
  readonly script: BatchScript;
  readonly tier: MotionTier;
  readonly insets: BatchInsets;
  /** The column's width in dp as the stage laid it out (onLayout), for a body that measures it; undefined otherwise. */
  readonly column?: number;
  /** For a body that holds READY (`holdsReady`): it calls this once it shows the state it is captured in. */
  readonly release?: () => void;
};
/**
 * A scene's body. One that sets `measuresColumn` is drawn only once the stage has measured the column it lays the body
 * out in, and READY waits for that measurement (#352 RA-1): no frame shows a body at an assumed width, and a READY
 * never goes out over an empty body.
 */
export type BatchBody = ((p: BatchBodyProps) => ReactNode) & {
  readonly measuresColumn?: boolean;
  /**
   * A body whose captured state comes after its first (k11b: a Dialog opened not busy, then busy, D352-3) holds READY
   * until it calls release(); past BATCH_INSET_DEADLINE_MS the stage says it never got there (an ERROR), through the
   * same one facts call.
   */
  readonly holdsReady?: boolean;
};

/** How long the stage waits for the window's insets before it says they cannot be known (well inside the harness's 30 s). */
export const BATCH_INSET_DEADLINE_MS = 5000;

export function BatchStage({ sceneId, body: Body }: { readonly sceneId: string; readonly body: BatchBody }) {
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
  // RA-1 (#352): a body that measures its column holds READY until the column was laid out, and past the same bounded
  // wait says it cannot be known, which LabRoot sends as an ERROR. The stage's one facts call carries it, so no second
  // reporter can overwrite the first.
  const measures = Body.measuresColumn === true;
  const [column, setColumn] = useState<number | null>(null);
  const [columnLate, setColumnLate] = useState(false);
  const onColumn = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setColumn((prev) => (prev === w ? prev : w));
  }, []);
  const waitingColumn = measures && known && column === null;
  const holds = Body.holdsReady === true;
  const [released, setReleased] = useState(false);
  const [holdLate, setHoldLate] = useState(false);
  const release = useCallback(() => setReleased(true), []);
  const waitingBody = holds && known && !waitingColumn && !released;
  useEffect(() => {
    if (!waitingBody) return undefined;
    const handle = setTimeout(() => setHoldLate(true), BATCH_INSET_DEADLINE_MS);
    return () => clearTimeout(handle);
  }, [waitingBody]);
  useEffect(() => {
    if (!waitingColumn) return undefined;
    const handle = setTimeout(() => setColumnLate(true), BATCH_INSET_DEADLINE_MS);
    return () => clearTimeout(handle);
  }, [waitingColumn]);
  useLayoutEffect(() => {
    if (unreadable !== null) facts?.({ tier: null, unreadable });
    else if (waitingColumn) facts?.(columnLate ? { tier: null, unreadable: `the column width never arrived within ${BATCH_INSET_DEADLINE_MS} ms (#352 RA-1)` } : { tier: null });
    else if (waitingBody) facts?.(holdLate ? { tier: null, unreadable: `the scene never reached the state it holds READY for within ${BATCH_INSET_DEADLINE_MS} ms (#352 D352-3)` } : { tier: null });
    // RA-2: the top inset the column was laid out with, in px as READY carries it (stageTopPx, as the F10 stage's), 0
    // included, so the harness can hold it to the window's mode.
    else if (insets !== null) facts?.({ tier: observed, stageTopPx: insets.top * PixelRatio.get() });
    else facts?.(late ? { tier: null, unreadable: `the window insets never arrived within ${BATCH_INSET_DEADLINE_MS} ms (UI-522)` } : { tier: null });
  }, [facts, observed, unreadable, insets, late, waitingColumn, columnLate, waitingBody, holdLate]);
  const direction = DIRECTIONS.abyss;
  const pad = { paddingTop: (insets?.top ?? BASE.spacing['0']) + BASE.spacing['5'], paddingHorizontal: direction.layout.gutter };
  return (
    <Probe id="stage" style={[styles.stage, { backgroundColor: direction.color[face].ground.hex }]}>
      <DirectionProvider direction="abyss" face={face}>
        <LabModeProvider value>
          <View testID={`${group}.${item}.column`} style={[styles.stage, pad]}>
            <Text role="caption" script="latin" tone="tertiary" testID={`${group}.${item}.title`}>{`${item.toUpperCase()} · ${batchComponent(group, item)}`}</Text>
            <View style={styles.gap} />
            {insets === null ? null : !measures ? <Body face={face} script={script} tier={tier} insets={insets} release={holds ? release : undefined} /> : (
              <View testID={`${group}.${item}.measure`} onLayout={onColumn} style={styles.measure}>
                {column === null ? null : <Body face={face} script={script} tier={tier} insets={insets} column={column} release={holds ? release : undefined} />}
              </View>
            )}
          </View>
        </LabModeProvider>
      </DirectionProvider>
    </Probe>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1 },
  gap: { height: BASE.spacing['3'] },
  measure: { alignSelf: 'stretch' },
});
