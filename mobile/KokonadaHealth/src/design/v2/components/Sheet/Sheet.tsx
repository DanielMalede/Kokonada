// Sheet (F10 group B; P10 §1 "The list", §3, §4, §7; the designer's R9): a layer over the page, the list's host.
//
//   · Abyss has no elevation (R9): a color.scrim layer over the page at the token's own alpha, and at the bottom a panel of
//     surface1 with a hairline in line.hairline along its top edge and sheet.radius on its top corners, in the
//     content.maxWidth column, inside the gutter, clearing the bottom inset.
//   · Back closes it first (RA-153): while open it holds a hardwareBackPress handler that calls onClose and consumes the
//     press. The handler goes the moment it closes or unmounts, so the next back reaches the page. A tap on the scrim
//     closes it too; the scrim is not a TalkBack stop, and the panel is a modal region.
//   · It fades in and out over motion.respond, or motion.fadeReduced at the still tier (P10 §3), on the native driver, and
//     unmounts when the fade-out ends. No haptic (P10 §4).
//   · Its content and the focus it returns on close are the caller's (P10 §5: back to the plate node).

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, BackHandler, Easing, Pressable, StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';

export interface SheetProps {
  readonly visible: boolean;
  /** Back or a tap on the scrim asks to close; the caller sets visible to false. */
  readonly onClose: () => void;
  readonly tier: MotionTier;
  /** The bottom system inset, measured by the composition root (0 when absent). */
  readonly bottomInset?: number;
  readonly children?: ReactNode;
  readonly testID?: string;
}

export function Sheet({ visible, onClose, tier, bottomInset = 0, children, testID = 'sheet' }: SheetProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const [mounted, setMounted] = useState(visible);
  const [opacity] = useState(() => new Animated.Value(0));
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current();
      return true;
    });
    return () => sub.remove();
  }, [visible]);

  useEffect(() => {
    if (visible) setMounted(true);
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    const run = Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true });
    run.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => run.stop();
  }, [visible, tier, base.motion, opacity]);

  if (!mounted && !visible) return null;
  const radius = direction.sheet.radius;
  return (
    <Animated.View testID={testID} style={[StyleSheet.absoluteFill, styles.layer, { opacity }]}>
      <Pressable testID={`${testID}.scrimTouch`} accessible={false} importantForAccessibility="no" onPress={() => close.current()} style={StyleSheet.absoluteFill}>
        <View testID={`${testID}.scrim`} style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim.hex, opacity: color.scrim.alpha }]} />
      </Pressable>
      <View
        testID={`${testID}.panel`}
        accessibilityViewIsModal
        style={[
          styles.panel,
          {
            maxWidth: base.content.maxWidth,
            backgroundColor: color.surface1.hex,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: color.line.hairline.hex,
            borderTopLeftRadius: radius,
            borderTopRightRadius: radius,
            paddingTop: base.spacing['7'],
            paddingHorizontal: direction.layout.gutter,
            paddingBottom: bottomInset + base.spacing['7'],
          },
        ]}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { justifyContent: 'flex-end' },
  panel: { alignSelf: 'center', width: '100%' },
});
