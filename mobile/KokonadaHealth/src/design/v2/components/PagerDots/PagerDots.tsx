// PagerDots (F10 group E; P10 §1 item 6, §3, §5): onboarding's step marker.
//
//   · A row at least pager.row (48) tall. One dot per step, pager.dot round, pager.gap apart; the current step a pill
//     pager.activeWidth wide. Ink only (R8: the pill's shape carries the step, not only its ink): the current step in
//     text.primary, the others in line.control.
//   · One TalkBack node with the caller's label (onboarding.pager.a11y, "Step n of 3"): no role, no live region, the dots
//     hidden (P10 §5). It is not a control and takes no touch: steps change in place, with no swipe pager.
//   · A step change fades the row in over motion.respond, or motion.fadeReduced at the still tier (P10 §3); the first frame
//     does not fade. On the native driver.
//   · It mirrors with the page: in RTL the steps run right to left.

import React, { useEffect, useRef, useState } from 'react';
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
  const [opacity] = useState(() => new Animated.Value(1));
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true }).start();
  }, [index, tier, base.motion, opacity]);

  if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error(`PagerDots: index ${index} is outside ${count} steps`);
  const d = direction.pager.dot;
  return (
    <View testID={testID} accessible accessibilityLabel={label} pointerEvents="none" style={[styles.box, { minHeight: base.pager.row }]}>
      <Animated.View
        testID={`${testID}.row`}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.row, { columnGap: direction.pager.gap, opacity }]}
      >
        {Array.from({ length: count }, (_, i) => (
          <View
            key={i}
            testID={`${testID}.dot.${i}`}
            style={{ width: i === index ? direction.pager.activeWidth : d, height: d, borderRadius: d / 2, backgroundColor: i === index ? color.text.primary.hex : color.line.control.hex }}
          />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
