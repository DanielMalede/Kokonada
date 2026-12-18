// The erasure dialog (R-04, T-05). Every one of the seven carries the line "אי אפשר לשחזר" (fixed here, not a prop, so no
// dialog can be built without it) and exactly two buttons of identical width, height, fill, border, weight and font size,
// both glass, neither the primary fill: deleting is never the visually favoured choice. The action row sits outside the
// scrolling body so long text cannot push it off the screen. Drawn in the root, never in a Modal.
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { useBackToClose, useModalLayer } from '../surface/modalLayer';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { glassLook } from './glassStyle';
import { HIT_DP, PILL, VISUAL_PAD_Y, WEIGHT_STRONG } from './metrics';

export const ERASURE_KINDS = PEBBLE.components.erasureDialog.appliesTo;
export type ErasureKind = (typeof ERASURE_KINDS)[number];

/** The fixed words of the dialog. The two states' words are the contract's (components.erasureDialog.busyState, failedState). */
export const ERASURE_COPY = {
  cannotRestore: PEBBLE.components.erasureDialog.mustContainLine,
  busy: 'מוחקים\u2026',
  retry: 'לנסות שוב',
} as const;

export type ErasureLine = { kind: 'deleted' | 'stays'; text: string };
export type ErasureRow = ErasureLine | { kind: 'cannotRestore'; text: string; emphasis: 'bold' };

/** The rows of a dialog: what is deleted, what stays, and always the line that it cannot be restored, flagged as data. */
export function erasureRows(lines: readonly ErasureLine[]): ErasureRow[] {
  return [...lines, { kind: 'cannotRestore', text: ERASURE_COPY.cannotRestore, emphasis: 'bold' }];
}

export type ErasureDialogProps = {
  kind: ErasureKind;
  title: string;
  lines: readonly ErasureLine[];
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  status?: 'idle' | 'busy' | 'failed';
  /** The sentence shown when the action failed; the row stays and the confirm button offers a retry. */
  failedText?: string;
};

export function ErasureDialog({ kind, title, lines, cancelLabel, confirmLabel, onCancel, onConfirm, status = 'idle', failedText }: ErasureDialogProps) {
  const env = usePG();
  const { t, motion, stackPairs, insets } = env;
  const window = useWindowDimensions();
  const pop = useRef(new Animated.Value(motion.dialog.fromScale)).current;
  const busy = status === 'busy';
  // On screen for as long as it is mounted: it hides what is behind it, and the back button cancels it (not while busy).
  useModalLayer(true, 'ErasureDialog');
  useBackToClose(true, onCancel, busy);

  useEffect(() => {
    if (motion.dialog.popMs === 0) { pop.setValue(1); return; }
    Animated.timing(pop, { toValue: 1, duration: motion.dialog.popMs, useNativeDriver: true }).start();
  }, [motion.dialog.popMs, pop]);

  const confirmShown = busy ? ERASURE_COPY.busy : status === 'failed' ? ERASURE_COPY.retry : confirmLabel;
  const rows = erasureRows(lines);

  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal testID={`erasure.${kind}`}>
      <Pressable testID="erasure.scrim" accessible={false} onPress={busy ? undefined : onCancel} style={[StyleSheet.absoluteFill, { backgroundColor: rgbaString(t.scrim) }]} />
      <Animated.View style={[styles.center, { opacity: pop.interpolate({ inputRange: [motion.dialog.fromScale, 1], outputRange: [0, 1] }), transform: [{ scale: pop }] }]} pointerEvents="box-none">
        <GlassPanel
          usage="dialogs"
          radius={PEBBLE.radius.dialog}
          testID="erasure.panel"
          style={[styles.panel, { maxHeight: window.height - PEBBLE.spacing.dialog.maxHeightInsetDp, direction: env.direction }]}
        >
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            <PGText step="voice.s" accessibilityRole="header">{title}</PGText>
            {rows.map((row, i) => (row.kind === 'cannotRestore'
              ? (
                <View key={i} testID="erasure.cannotRestore" accessible accessibilityLabel={row.text}>
                  <PGText step="body" weight={WEIGHT_STRONG}>{row.text}</PGText>
                </View>
              )
              : <PGText key={i} step="body" tone={row.kind === 'deleted' ? 1 : 2}>{row.text}</PGText>))}
            {status === 'failed' && failedText ? <PGText step="body" accessibilityLiveRegion="polite">{`! ${failedText}`}</PGText> : null}
          </ScrollView>
          <View testID="erasure.actionBar" style={[styles.bar, { backgroundColor: rgbaString({ hex: t.dialogActionBar.gradient.to.hex, alpha: t.dialogActionBar.gradient.to.alpha }), paddingBottom: PEBBLE.spacing.dialog.padDp + insets.bottom }]}>
            <View testID="erasure.actions" style={[styles.actions, { flexDirection: stackPairs ? 'column' : 'row' }]}>
              <DialogButton id="erasure.cancel" label={cancelLabel} onPress={onCancel} disabled={busy} stack={stackPairs} />
              <DialogButton id="erasure.confirm" label={confirmShown} onPress={onConfirm} disabled={busy} stack={stackPairs} />
            </View>
          </View>
        </GlassPanel>
      </Animated.View>
    </View>
  );
}

/** One of the two equal buttons: the same glass pill whichever it is. */
function DialogButton({ id, label, onPress, disabled, stack }: { id: string; label: string; onPress: () => void; disabled: boolean; stack: boolean }) {
  const env = usePG();
  return (
    <View style={stack ? styles.fullWidth : styles.half}>
      <Pressable48
        testID={id}
        visualTestID={`${id}.visual`}
        onPress={onPress}
        accessibilityLabel={label}
        disabled={disabled}
        style={styles.stretch}
        visualStyle={[styles.button, glassLook(env, PILL, 'button')]}
      >
        <PGText step="label" weight={PEBBLE.typography.scale.label.weights[1]}>{label}</PGText>
      </Pressable48>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.dialog.marginXDp },
  panel: { width: '100%', maxWidth: PEBBLE.layout.contentMaxWidth.dialogsMaxDp },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { padding: PEBBLE.spacing.dialog.padDp, gap: PEBBLE.spacing.dialog.gapDp },
  bar: { padding: PEBBLE.spacing.dialog.padDp, paddingTop: PEBBLE.spacing.dialog.gapDp },
  actions: { gap: PEBBLE.spacing.dialog.gapDp, alignItems: 'stretch' },
  half: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
  stretch: { alignSelf: 'stretch' },
  button: { minHeight: HIT_DP, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
});
