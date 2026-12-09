// Sheet (F10 group B; P10 §1 "The list", §3, §4, §7; the designer's R9): a layer over the page, the list's host.
//
//   · Its own window: the layer is hosted in a transparent React Native Modal (no animation of its own, under the status
//     and navigation bars, edge to edge). On Android that is a separate window, so TalkBack's swipe order stays inside the
//     sheet and never reaches the page beneath (#329's RA-3; accessibilityViewIsModal is iOS-only and is not relied on).
//   · Abyss has no elevation (R9): a color.scrim layer over the page at the token's own alpha, and at the bottom a panel of
//     surface1 with a sheet.hairline (1 dp) line in line.hairline along its top edge (the designer's ruling 3, UI-434: its
//     own token, never another component's) and sheet.radius on its top corners, in the content.maxWidth column, inside the gutter, clearing
//     the bottom inset. The layer clears the top inset, and the panel shrinks to fit below it, so a long list scrolls
//     inside it instead of running off the top of the screen (RA-1).
//   · Back closes it first (RA-153): the Modal's back request calls onClose, only while it is visible, so a back press
//     during the fade-out never asks to close twice (#329's RA-14). A tap on the scrim closes it too; the scrim is not a
//     TalkBack stop.
//   · It fades in and out over motion.respond, or motion.fadeReduced at the still tier (P10 §3), on the native driver, and
//     the Modal closes when the fade-out ends. While it fades out the layer is inert: it takes no touch and is out of the
//     accessibility tree, so nothing in it can be pressed twice (RA-2).
//   · A reopen mid-fade remounts the content, so a title that takes focus on mount takes it again (RA-8). The key is
//     bumped during render, so a cold open mounts the content once and moves focus once (RA-11).
//   · Focus waits for the window: the content's FocusGate opens on the Modal's onShow, when Android has shown the Dialog
//     (RA-12), and closes when the Modal unmounts.
//   · onClosed fires once after a finished fade-out has unmounted the Modal, never on an interrupted fade: the page
//     returns focus there (P10 §5: back to the plate node), once the Dialog no longer covers it (RA-13). No haptic (P10 §4).

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { FocusGate } from '../Heading/focusGate.ts';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';

export interface SheetProps {
  readonly visible: boolean;
  /** Back or a tap on the scrim asks to close; the caller sets visible to false. */
  readonly onClose: () => void;
  /** Once, after a finished fade-out has unmounted the window: where the page returns focus (RA-13). */
  readonly onClosed?: () => void;
  readonly tier: MotionTier;
  /** The top system inset, measured by the composition root (0 when absent). */
  readonly topInset?: number;
  /** The bottom system inset, measured by the composition root (0 when absent). */
  readonly bottomInset?: number;
  readonly children?: ReactNode;
  readonly testID?: string;
}

export function Sheet({ visible, onClose, onClosed, tier, topInset = 0, bottomInset = 0, children, testID = 'sheet' }: SheetProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const [mounted, setMounted] = useState(visible);
  const [shown, setShown] = useState(false);
  const [opacity] = useState(() => new Animated.Value(0));
  const [opens, setOpens] = useState(0);
  // RA-11: the key moves in the same render that opens the sheet, so the first commit already carries it. Only a reopen
  // while the window is still up (mid-fade) remounts the content; a cold open mounts it once.
  const [was, setWas] = useState(visible);
  if (visible !== was) {
    setWas(visible);
    if (visible && mounted) setOpens((n) => n + 1);
  }
  const close = useRef(onClose);
  close.current = onClose;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  const ended = useRef(false);

  useEffect(() => {
    if (visible) setMounted(true);
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    const run = Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true });
    run.start(({ finished }) => {
      if (!finished || visible) return;
      ended.current = true;
      setShown(false);
      setMounted(false);
    });
    return () => run.stop();
  }, [visible, tier, base.motion, opacity]);

  // RA-13: after the commit that unmounted the Modal, once per finished fade-out.
  useEffect(() => {
    if (mounted || !ended.current) return;
    ended.current = false;
    closed.current?.();
  }, [mounted]);

  if (!mounted && !visible) return null;
  const radius = direction.sheet.radius;
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={() => setShown(true)}
      onRequestClose={() => {
        if (visible) close.current();
      }}
    >
      <Animated.View
        testID={testID}
        pointerEvents={visible ? 'auto' : 'none'}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, styles.layer, { paddingTop: topInset, opacity }]}
      >
        <Pressable testID={`${testID}.scrimTouch`} accessible={false} importantForAccessibility="no" focusable={false} onPress={() => close.current()} style={StyleSheet.absoluteFill}>
          <View testID={`${testID}.scrim`} style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim.hex, opacity: color.scrim.alpha }]} />
        </Pressable>
        <View
          testID={`${testID}.panel`}
          style={[
            styles.panel,
            {
              maxWidth: base.content.maxWidth,
              backgroundColor: color.surface1.hex,
              // UI-new6: the hairline follows the top and both top corners, none at the bottom (on a full-width sheet the
              // sides fall on the screen's edges).
              borderWidth: direction.sheet.hairline,
              borderBottomWidth: base.spacing['0'],
              borderColor: color.line.hairline.hex,
              borderTopLeftRadius: radius,
              borderTopRightRadius: radius,
              paddingTop: base.spacing['7'],
              paddingHorizontal: direction.layout.gutter,
              paddingBottom: bottomInset + base.spacing['7'],
            },
          ]}
        >
          <FocusGate.Provider value={shown}>
            <React.Fragment key={opens}>{children}</React.Fragment>
          </FocusGate.Provider>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layer: { justifyContent: 'flex-end' },
  panel: { alignSelf: 'center', width: '100%', flexShrink: 1 },
});
