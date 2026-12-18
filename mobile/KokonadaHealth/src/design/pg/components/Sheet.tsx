// The bottom sheet (T-18): glass, 30dp top corners, at most 88% of the screen, drag the handle down to close, a sticky action
// bar below a scrolling body, a scrim behind. Drawn in the root of the screen, never in a Modal (a Modal is a separate window
// that the ink canvas, the glass registry and the primary-button scope cannot see). A consent sheet is full screen on a small
// screen and at 200% text.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { useBackToClose, useModalLayer } from '../surface/modalLayer';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { SQUARE_CORNER } from './metrics';
import { PrimaryScope } from './Buttons';
import { PGText } from './PGText';

const S = PEBBLE.components.sheet;
const MAX_FRACTION = parseFloat(S.maxHeight) / 100;
const CLOSE_PULL_DP = PEBBLE.layout.touchTargetMin * 2; // a pull of two touch targets closes it
const CLOSE_FLICK_VY = 1;

/** Pulled down far enough, or flicked fast enough: close. Anything else snaps back. */
export function dragDecision(dy: number, vy: number): 'close' | 'stay' {
  if (dy <= 0) return 'stay';
  return dy >= CLOSE_PULL_DP || vy >= CLOSE_FLICK_VY ? 'close' : 'stay';
}

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** The sticky bar under the body (the one primary button of the sheet). */
  actionBar?: React.ReactNode;
  /** A legal sheet (consent, a document): the field behind it turns neutral while it is open, over any screen. */
  legal?: boolean;
  /** An action is under way: the back button, the scrim and the handle do not close it. */
  busy?: boolean;
  /** Full screen on a small screen and at 200% text (the consent sheet). */
  fullScreenOnSmall?: boolean;
  children?: React.ReactNode;
  testID?: string;
};

export function Sheet({ visible, onClose, title, actionBar, busy = false, legal = false, fullScreenOnSmall = false, children, testID = 'sheet' }: SheetProps) {
  const env = usePG();
  const { t, motion, insets } = env;
  const window = useWindowDimensions();
  const y = useRef(new Animated.Value(window.height)).current;
  const drag = useRef(new Animated.Value(0)).current;
  // Where the two stand now, kept by listeners (an Animated.Value cannot be read synchronously): a fall folds the drag into y.
  const where = useRef({ y: window.height, drag: 0 });
  useEffect(() => {
    const a = y.addListener(({ value }) => { where.current.y = value; });
    const b = drag.addListener(({ value }) => { where.current.drag = value; });
    return () => { y.removeListener(a); drag.removeListener(b); };
  }, [y, drag]);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (motion.sheet.riseMs === 0) { y.setValue(0); return; }
      y.setValue(window.height);
      Animated.timing(y, { toValue: 0, duration: motion.sheet.riseMs, useNativeDriver: true }).start();
    } else if (mounted) {
      // The finger may have left the sheet pulled down: fall from there, not from the top (y plus the drag, then the drag is spent).
      y.setValue(where.current.y + where.current.drag);
      drag.setValue(0);
      if (motion.sheet.fallMs === 0) { setMounted(false); return; }
      Animated.timing(y, { toValue: window.height, duration: motion.sheet.fallMs, useNativeDriver: true }).start(({ finished }) => { if (finished) setMounted(false); });
    }
    drag.setValue(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of visibility starts a rise or a fall
  }, [visible]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) onCloseRef.current(); }, []);
  useModalLayer(visible, 'Sheet', { neutral: legal });
  useBackToClose(visible, close, busy);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 2,
    onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_e, g) => {
      if (dragDecision(g.dy, g.vy) === 'close') close();
      else Animated.timing(drag, { toValue: 0, duration: motion.press.durationMs, useNativeDriver: true }).start();
    },
  }), [drag, motion.press.durationMs, close]);

  if (!mounted) return null;
  const full = fullScreenOnSmall && (env.small || env.fontScale >= PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale);

  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal testID={testID}>
      <Pressable testID={`${testID}.scrim`} accessible={false} onPress={busy ? undefined : onClose} style={[StyleSheet.absoluteFill, { backgroundColor: rgbaString(t.scrim) }]} />
      <Animated.View style={[styles.dock, { transform: [{ translateY: Animated.add(y, drag) }] }]} pointerEvents="box-none">
        <GlassPanel
          usage="sheets"
          radius={PEBBLE.radius.sheetTop}
          testID={`${testID}.panel`}
          style={[
            styles.panel,
            { borderTopLeftRadius: PEBBLE.radius.sheetTop, borderTopRightRadius: PEBBLE.radius.sheetTop, borderBottomLeftRadius: SQUARE_CORNER, borderBottomRightRadius: SQUARE_CORNER, maxHeight: window.height * MAX_FRACTION, direction: env.direction },
            full ? { height: window.height, maxHeight: window.height, borderTopLeftRadius: SQUARE_CORNER, borderTopRightRadius: SQUARE_CORNER } : null,
          ]}
        >
          <PrimaryScope>
          <View {...responder.panHandlers} testID={`${testID}.dragArea`} style={[styles.dragArea, full ? { paddingTop: PEBBLE.spacing.sheet.padTopDp + insets.top } : null]} accessible={false}>
            <View testID={`${testID}.handle`} style={[styles.handle, { backgroundColor: rgbaString(t.text[3]) }]} />
            {title ? <PGText step="voice.s" accessibilityRole="header">{title}</PGText> : null}
          </View>
          <ScrollView style={styles.body} contentContainerStyle={[styles.bodyContent, actionBar ? null : { paddingBottom: PEBBLE.spacing.sheet.padBottomDp + insets.bottom }]}>{children}</ScrollView>
          {actionBar ? (
            <View testID={`${testID}.actionBar`} style={[styles.bar, { backgroundColor: rgbaString(t.dialogActionBar.gradient.to), paddingBottom: PEBBLE.spacing.sheet.padBottomDp + insets.bottom }]}>{actionBar}</View>
          ) : null}
          </PrimaryScope>
        </GlassPanel>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  dock: { justifyContent: 'flex-end' },
  panel: { width: '100%' },
  dragArea: { paddingTop: PEBBLE.spacing.sheet.padTopDp, paddingHorizontal: PEBBLE.spacing.sheet.padXDp, gap: PEBBLE.spacing.sheet.gapDp, alignItems: 'center' },
  handle: { width: S.handle.widthDp, height: S.handle.heightDp, borderRadius: PEBBLE.radius.pill },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { paddingHorizontal: PEBBLE.spacing.sheet.padXDp, paddingTop: PEBBLE.spacing.sheet.gapDp, paddingBottom: PEBBLE.spacing.sheet.padBottomDp, gap: PEBBLE.spacing.sheet.gapDp },
  bar: { paddingHorizontal: PEBBLE.spacing.sheet.padXDp, paddingTop: PEBBLE.spacing.sheet.gapDp, paddingBottom: PEBBLE.spacing.sheet.padBottomDp },
});
