// The erasure dialog (R-04, T-05), the only one: the app's (src/app/ui/primitives) is this with the app's words. Every one of the
// seven carries the line "אי אפשר לשחזר" (fixed here; a caller's own sentence must contain it, so no dialog can be built without it) and exactly two buttons of identical width, height, fill, border, weight and font size,
// both glass, neither the primary fill: deleting is never the visually favoured choice. The action row sits outside the
// scrolling body so long text cannot push it off the screen. Drawn in the root, never in a Modal.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBackToClose, useModalLayer } from '../surface/modalLayer';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { Consequences } from './Consequences';
import { GlassPanel } from '../glass/GlassPanel';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { glassLook } from './glassStyle';
import { DialogCard, LayerSetOff, Scrim } from './layers';
import { BusyBar } from './Moments';
import { sizeSp } from '../type/typeScale';
import { CTA_DP, NOTE_PAD_X_DP, OFF_OPACITY, PILL, SENTENCE_LINE, SPACE, VISUAL_PAD_Y, WEIGHT_MEDIUM } from './metrics';

const AT_REST = 1;
const SENTENCE_SP = sizeSp('label', AT_REST);
/** The narrow pair's own line height: 1.25 of its 14 (bgintro :1047). */
const TIGHT_LINE = 1.25;

/** The offline note and the full-ink line under it: 14 on 1.5 (:658). */
const NOTE_LINE = 1.5;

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
export function erasureRows(lines: readonly ErasureLine[], cannotRestore: string = ERASURE_COPY.cannotRestore): ErasureRow[] {
  return [...lines, { kind: 'cannotRestore', text: cannotRestore, emphasis: 'bold' }];
}

/** The phrase in the app's two languages. */
const CANNOT_RESTORE = /אי אפשר לשחזר|can(?:no|['’])t be restored/i;

const IDS = { root: undefined as string | undefined, scrim: 'erasure.scrim', panel: 'erasure.panel', title: 'erasure.title', cannotRestore: 'erasure.cannotRestore', note: 'erasure.note', cancel: 'erasure.cancel', confirm: 'erasure.confirm' };

export type ErasureDialogProps = {
  kind?: ErasureKind;
  title: string;
  lines: readonly ErasureLine[];
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  /** Android's back while it runs: the dialog stays, and the app says why (:986). */
  onBusy?: () => void;
  status?: 'idle' | 'busy' | 'failed';
  /** The sentence shown just above the buttons when the action failed; the row stays and the confirm button offers a retry. */
  failedText?: string;
  /** With it a failure is a dialog of its own (:658): this title, the failure's sentence, `closeLabel` and the retry, and nothing else. */
  failedTitle?: string;
  closeLabel?: string;
  /** A glass note under the list: what offline means for this deletion (:658). */
  note?: string;
  /** Lines under it, how it is confirmed or why it cannot be now: `strong` 14 in the full ink, read when it appears; without it 12, quiet. */
  remarks?: readonly { text: string; strong?: boolean }[];
  /** It cannot be done now: the deleting button is dimmed and takes no press; cancel stays. */
  confirmDisabled?: boolean;
  /** The caller's own sentence around the fixed phrase ("אי אפשר לשחזר את הרגע."). One without the phrase is refused. */
  cannotRestore?: string;
  /** The confirm button's words while it runs, and after a failure. */
  busyLabel?: string;
  retryLabel?: string;
  /** A sentence for a long wait: while busy the dialog itself becomes the wait, busyLabel its title (:658). */
  waitText?: string;
  /** Between the list and the buttons (a password field), never a third button. */
  children?: React.ReactNode;
  /** False where the app's root has already registered the layer it draws this in. */
  layer?: boolean;
  ids?: Partial<typeof IDS>;
};

export function ErasureDialog({ kind, title, lines, cancelLabel, confirmLabel, onCancel, onConfirm, onBusy, status = 'idle', failedText, cannotRestore = ERASURE_COPY.cannotRestore, busyLabel = ERASURE_COPY.busy, retryLabel = ERASURE_COPY.retry, failedTitle, closeLabel, note, remarks = [], confirmDisabled = false, waitText, children, layer = true, ids }: ErasureDialogProps) {
  if (!CANNOT_RESTORE.test(cannotRestore)) throw new Error('ErasureDialog needs the line "אי אפשר לשחזר"');
  const busy = status === 'busy';
  const failed = status === 'failed';
  const id = { ...IDS, root: kind && `erasure.${kind}`, ...ids };
  // On screen for as long as it is mounted: it hides what is behind it, and the back button cancels it (not while busy).
  useModalLayer(layer, 'ErasureDialog');
  useBackToClose(true, onCancel, busy, onBusy);

  const waiting = busy && waitText !== undefined;
  /** The failure as a dialog of its own. */
  const lost = failed && failedTitle !== undefined;
  const pair: readonly [EqualButton, EqualButton] = [
    { testID: id.cancel, label: lost ? closeLabel ?? cancelLabel : cancelLabel, onPress: onCancel },
    { testID: id.confirm, label: busy ? busyLabel : failed ? retryLabel : confirmLabel, busy, disabled: confirmDisabled, onPress: onConfirm },
  ];
  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal testID={id.root}>
      <LayerSetOff>
        <Scrim testID={id.scrim} onPress={() => { if (!busy) onCancel(); }} />
        <DialogCard testID={id.panel} actionsTestID="erasure.actionBar" actions={waiting ? undefined : <EqualPair testID="erasure.actions" busy={busy} buttons={pair} />}>
          <PGText step="voice.s" testID={id.title} accessibilityRole="header" style={styles.start}>{waiting ? busyLabel : lost ? failedTitle : title}</PGText>
          {lost ? <PGText step="label" tone={2} accessibilityLiveRegion="assertive" accessibilityRole="alert" style={[styles.start, styles.sentence]}>{failedText}</PGText> : waiting ? (
            <>
              <PGText step="label" tone={2} accessibilityLiveRegion="polite" style={[styles.start, styles.sentence]}>{waitText}</PGText>
              <BusyBar />
            </>
          ) : (
            <>
              <Consequences items={erasureRows(lines, cannotRestore).map((row) => (row.kind === 'cannotRestore' ? { text: row.text, strong: true, testID: id.cannotRestore } : { text: row.text, tone: row.kind === 'deleted' ? 1 : 2 }))} />
              {note ? (
                <GlassPanel usage="tiles" radius={PEBBLE.radius.note} testID={id.note} style={styles.note}>
                  <PGText step="label" accessibilityLiveRegion="polite" style={[styles.start, styles.noteText]}>{note}</PGText>
                </GlassPanel>
              ) : null}
              {remarks.map((r) => (r.strong
                ? <PGText key={r.text} step="label" accessibilityLiveRegion="polite" style={[styles.start, styles.noteText]}>{r.text}</PGText>
                : <PGText key={r.text} step="caption" tone={2} style={styles.start}>{r.text}</PGText>))}
              {children}
              {failed && failedText ? <PGText step="label" accessibilityLiveRegion="assertive" accessibilityRole="alert" style={[styles.start, styles.sentence]}>{failedText}</PGText> : null}
            </>
          )}
        </DialogCard>
      </LayerSetOff>
    </View>
  );
}

export type EqualButton = { testID: string; label: string; onPress: () => void; /** The one that is running: it says so in its own place and is not dimmed (:653). */ busy?: boolean; /** One that cannot be used now (:686): dimmed, and it takes no press. */ disabled?: boolean;
  /** The prototype's narrow pair (bgintro, :1047): the words at 14 on 1.25 with 8 either side, where the glass pill's are 16. */ small?: boolean };
/** Two buttons nobody can tell apart but by their words (R-04): the same glass, size and weight, side by side, or one above the other when they do not fit. */
export function EqualPair({ buttons, busy = false, testID }: { buttons: readonly [EqualButton, EqualButton]; busy?: boolean; testID?: string }) {
  const env = usePG();
  // A label that takes a second line puts the two in a column (STACK2 :1104). It asks once per set of words, so it cannot flip back and forth.
  const words = buttons.map((b) => b.label).join('\n');
  const [wrapped, setWrapped] = useState('');
  const stackPairs = env.stackPairs || wrapped === words;
  return (
    <View testID={testID} style={[styles.actions, { flexDirection: stackPairs ? 'column' : 'row' }]}>
      {buttons.map((b, i) => <DialogButton key={i} id={b.testID} label={b.label} onPress={b.onPress} busy={b.busy} small={b.small} disabled={busy || !!b.disabled} stack={stackPairs} onWrap={() => setWrapped(words)} />)}
    </View>
  );
}

/** One of the two equal buttons: the same glass pill whichever it is. */
function DialogButton({ id, label, onPress, disabled, busy = false, small = false, stack, onWrap }: { id: string; label: string; onPress: () => void; disabled: boolean; busy?: boolean; small?: boolean; stack: boolean; onWrap: () => void }) {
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
        visualStyle={[styles.button, small ? styles.tight : null, glassLook(env, PILL, 'button'), disabled && !busy ? styles.off : null]}
      >
        <PGText step={small ? 'label' : 'body'} weight={WEIGHT_MEDIUM} tone={busy ? 2 : 1} accessibilityLiveRegion={busy ? 'polite' : undefined} onTextLayout={stack ? undefined : (e) => { if (e.nativeEvent.lines.length > 1) onWrap(); }} style={small ? [styles.centred, styles.tightText] : styles.centred}>{label}</PGText>
      </Pressable48>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  start: { textAlign: 'left' },
  sentence: { lineHeight: SENTENCE_SP * SENTENCE_LINE },
  note: { paddingVertical: SPACE.s8, paddingHorizontal: NOTE_PAD_X_DP },
  noteText: { lineHeight: SENTENCE_SP * NOTE_LINE },
  centred: { textAlign: 'center' },
  actions: { gap: PAIR_GAP_DP, alignItems: 'stretch' },
  half: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
  stretch: { alignSelf: 'stretch' },
  off: { opacity: OFF_OPACITY },
  tight: { paddingHorizontal: SPACE.s8 },
  tightText: { lineHeight: sizeSp('label', AT_REST) * TIGHT_LINE },
  button: { minHeight: CTA_DP, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
});
