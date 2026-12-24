// The erasure dialog (R-04, T-05). Every one of the seven carries the line "אי אפשר לשחזר" (fixed here, not a prop, so no
// dialog can be built without it) and exactly two buttons of identical width, height, fill, border, weight and font size,
// both glass, neither the primary fill: deleting is never the visually favoured choice. The action row sits outside the
// scrolling body so long text cannot push it off the screen. Drawn in the root, never in a Modal.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBackToClose, useModalLayer } from '../surface/modalLayer';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { Consequences } from './Consequences';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { glassLook } from './glassStyle';
import { DialogCard, Scrim } from './layers';
import { CTA_DP, OFF_OPACITY, PILL, VISUAL_PAD_Y, WEIGHT_MEDIUM } from './metrics';

/** The two buttons stand 10 apart (the prototype's grid gap). */
const PAIR_GAP_DP = 10;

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
  const busy = status === 'busy';
  // On screen for as long as it is mounted: it hides what is behind it, and the back button cancels it (not while busy).
  useModalLayer(true, 'ErasureDialog');
  useBackToClose(true, onCancel, busy);

  const confirmShown = busy ? ERASURE_COPY.busy : status === 'failed' ? ERASURE_COPY.retry : confirmLabel;
  const rows = erasureRows(lines);

  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal testID={`erasure.${kind}`}>
      <Scrim testID="erasure.scrim" onPress={busy ? undefined : onCancel} />
      <DialogCard
        testID="erasure.panel"
        actionsTestID="erasure.actionBar"
        actions={<EqualPair testID="erasure.actions" busy={busy} buttons={[{ testID: 'erasure.cancel', label: cancelLabel, onPress: onCancel }, { testID: 'erasure.confirm', label: confirmShown, busy, onPress: onConfirm }]} />}
      >
        <PGText step="voice.s" accessibilityRole="header" style={styles.start}>{title}</PGText>
        <Consequences items={rows.map((row) => (row.kind === 'cannotRestore' ? { text: row.text, strong: true, testID: 'erasure.cannotRestore' } : { text: row.text, tone: row.kind === 'deleted' ? 1 : 2 }))} />
        {status === 'failed' && failedText ? <PGText step="body" accessibilityLiveRegion="polite" style={styles.start}>{`! ${failedText}`}</PGText> : null}
      </DialogCard>
    </View>
  );
}

export type EqualButton = { testID: string; label: string; onPress: () => void; /** The one that is running: it says so in its own place and is not dimmed (:653). */ busy?: boolean };
/** Two buttons nobody can tell apart but by their words (R-04): the same glass, size and weight, side by side, or one above the other when they do not fit. */
export function EqualPair({ buttons, busy = false, testID }: { buttons: readonly [EqualButton, EqualButton]; busy?: boolean; testID?: string }) {
  const env = usePG();
  // A label that takes a second line puts the two in a column (STACK2 :1104). It asks once per set of words, so it cannot flip back and forth.
  const words = buttons.map((b) => b.label).join('\n');
  const [wrapped, setWrapped] = useState('');
  const stackPairs = env.stackPairs || wrapped === words;
  return (
    <View testID={testID} style={[styles.actions, { flexDirection: stackPairs ? 'column' : 'row' }]}>
      {buttons.map((b, i) => <DialogButton key={i} id={b.testID} label={b.label} onPress={b.onPress} busy={b.busy} disabled={busy} stack={stackPairs} onWrap={() => setWrapped(words)} />)}
    </View>
  );
}

/** One of the two equal buttons: the same glass pill whichever it is. */
function DialogButton({ id, label, onPress, disabled, busy = false, stack, onWrap }: { id: string; label: string; onPress: () => void; disabled: boolean; busy?: boolean; stack: boolean; onWrap: () => void }) {
  const env = usePG();
  return (
    <View style={stack ? styles.fullWidth : styles.half}>
      <Pressable48
        testID={id}
        visualTestID={`${id}.visual`}
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityState={busy ? { busy } : undefined}
        disabled={disabled}
        style={styles.stretch}
        visualStyle={[styles.button, glassLook(env, PILL, 'button'), disabled && !busy ? styles.off : null]}
      >
        <PGText step="body" weight={WEIGHT_MEDIUM} tone={busy ? 2 : 1} accessibilityLiveRegion={busy ? 'polite' : undefined} onTextLayout={stack ? undefined : (e) => { if (e.nativeEvent.lines.length > 1) onWrap(); }} style={styles.centred}>{label}</PGText>
      </Pressable48>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  start: { textAlign: 'left' },
  centred: { textAlign: 'center' },
  actions: { gap: PAIR_GAP_DP, alignItems: 'stretch' },
  half: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
  stretch: { alignSelf: 'stretch' },
  off: { opacity: OFF_OPACITY },
  button: { minHeight: CTA_DP, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
});
