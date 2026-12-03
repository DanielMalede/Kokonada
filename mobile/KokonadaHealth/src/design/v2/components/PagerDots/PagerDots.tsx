// PagerDots (F10 group E; P10 §1 item 6, §3, §5): onboarding's step marker.
//
//   · A row at least pager.row (48) tall. One dot per step, pager.dot round, pager.gap apart; the current step a pill
//     pager.activeWidth wide. Ink only (R8: the pill's shape carries the step, not only its ink): the current step in
//     text.primary, the others in line.control.
//   · One TalkBack node with the caller's label (onboarding.pager.a11y, "Step n of 3"): no role, no live region, the dots
//     hidden (P10 §5). It is not a control and takes no touch: steps change in place, with no swipe pager.
//   · A step change crossfades (P10 §3 "the step line and the pager crossfade"; the designer's 1d): two rows of the same
//     geometry are stacked on one centre (each has exactly one pill, so they are the same width), the old step's row
//     going 1→0 and the new step's 0→1, over motion.respond, or motion.fadeReduced at the still tier, on the native
//     driver. The first frame does not fade. The row never drops out whole, so a step change never reads as a reload.
//   · It mirrors with the page: in RTL the steps run right to left.

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';

export interface PagerDotsProps {
  readonly count: number;
  /** The current step, from 0. */
  readonly index: number;
  /** The node's name, resolved by the caller (onboarding.pager.a11y). */
  readonly label: string;
  readonly tier: MotionTier;
  readonly testID?: string;
}

export function PagerDots({ count, index, label, tier, testID = 'pagerDots' }: PagerDotsProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const [incoming] = useState(() => new Animated.Value(1));
  const [outgoing] = useState(() => new Animated.Value(0));
  // The step that is fading out, set in the same render as the new index, so the first commit already draws both rows.
  const [steps, setSteps] = useState({ index, previous: index });
  if (steps.index !== index) setSteps({ index, previous: steps.index });
  const faded = useRef(steps.index);
  useLayoutEffect(() => {
    if (faded.current === steps.index) return;
    faded.current = steps.index;
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    const easing = Easing.bezier(x1, y1, x2, y2);
    incoming.setValue(0);
    outgoing.setValue(1);
    const run = Animated.parallel([
      Animated.timing(outgoing, { toValue: 0, duration: fade.duration, easing, useNativeDriver: true }),
      Animated.timing(incoming, { toValue: 1, duration: fade.duration, easing, useNativeDriver: true }),
    ]);
    run.start();
  }, [steps.index, tier, base.motion, incoming, outgoing]);

  if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error(`PagerDots: index ${index} is outside ${count} steps`);
  const d = direction.pager.dot;
  const row = (current: number, id: string, opacity: Animated.Value, stacked: boolean) => (
    <Animated.View
      testID={`${testID}${id}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, stacked ? styles.stacked : null, { columnGap: direction.pager.gap, opacity }]}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          testID={`${testID}${stacked ? id : ''}.dot.${i}`}
          style={{ width: i === current ? direction.pager.activeWidth : d, height: d, borderRadius: d / 2, backgroundColor: i === current ? color.text.primary.hex : color.line.control.hex }}
        />
      ))}
    </Animated.View>
  );
  const previous = steps.previous < count ? steps.previous : index;
  return (
    <View testID={testID} accessible accessibilityLabel={label} pointerEvents="none" style={[styles.box, { minHeight: base.pager.row }]}>
      {row(index, '.row', incoming, false)}
      {row(previous, '.row.out', outgoing, true)}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  // No inset: an absolute child with no offsets is placed by the box's centring, so both rows share one centre.
  stacked: { position: 'absolute' },
});
