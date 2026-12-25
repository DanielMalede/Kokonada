// The v3 form and dialog primitives the account screens share (lane B): a centred dialog, a text field, a check row
// and a list row. Same tokens and rules as primitives.tsx: 48dp hit boxes (R-05), glass fills, no vibration (R-06).
// Erasure dialogs stay ErasureDialog (R-04); this Dialog is for everything else that is centred.
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { DialogCard, Scrim } from '../../design/pg/components/layers';
import { OFF_OPACITY } from '../../design/pg/components/metrics';
import { Pressable48 } from '../../design/pg/components/Pressable48';
import { useInRowGroup } from '../../design/pg/components/Rows';
import { GlassPanel } from '../../design/pg/glass/GlassPanel';
import { useBackToClose } from '../../design/pg/surface/modalLayer';
import { usePG } from '../../design/pg/theme/PGProvider';
import { lineHeightFor } from '../../design/pg/type/typeScale';
import { fontFace } from '../../design/v2/typeface/faces';
import { layout, radius, rgba, space, stroke, type as typeScale } from '../theme/pebble';
import { Hairline, IconButton, Row, Txt, useUi } from './primitives';

/** .fld.gs (:102): 64 high, a caption over a 16 line. The input fills the box under its caption, so a touch anywhere in it types. */
const FIELD_MIN_HEIGHT_DP = 64;
const FIELD_PAD_Y_DP = 8;
const FIELD_PAD_X_DP = 14;

/** A centred dialog over a scrim. `locked`: the scrim does not close it (a notice that must be answered). */
export function Dialog({ children, onClose, locked, testID, actions }: { children: React.ReactNode; onClose?: () => void; locked?: boolean; testID?: string; /** The buttons, on their bar outside the scroll (.dialog .acts). */ actions?: React.ReactNode }) {
  const shut = () => { if (!locked && onClose) onClose(); };
  useBackToClose(true, shut, locked);
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID={testID}>
      <Scrim testID="scrim" onPress={shut} />
      <DialogCard actions={actions}>{children}</DialogCard>
    </View>
  );
}

/** A labelled text field (.gs.fld :102): the label over the line it names, on glass, 64 high; the line itself runs left to
 *  right for a mail, a password and a number. An error is a 2dp edge and a sentence under it, read politely. */
export function Field({ label, value, onChangeText, secure, error, hint, testID, keyboard, editable = true, maxLength, showLabel, hideLabel }: {
  label: string; value: string; onChangeText: (v: string) => void; secure?: boolean; error?: string | null; hint?: string;
  testID?: string; keyboard?: 'default' | 'email-address' | 'number-pad'; editable?: boolean; maxLength?: number;
  /** With both, a secure field gets the eye that shows and hides what was typed. */
  showLabel?: string; hideLabel?: string;
}) {
  const env = usePG();
  const { c, rtl } = useUi();
  const [open, setOpen] = useState(false);
  const eye = secure && showLabel && hideLabel;
  return (
    <View style={styles.fieldBox}>
      <GlassPanel usage="tiles" radius={radius.note} style={[styles.field, error ? { borderWidth: BAD_EDGE_DP, borderColor: rgba(c.text1) } : null, editable ? null : styles.off]}>
        <View style={styles.flex}>
          <View pointerEvents="none" style={styles.fieldLabel}><Txt v="caption" tone={2}>{label}</Txt></View>
          <TextInput
            testID={testID ?? 'field'} accessibilityLabel={label} value={value} onChangeText={onChangeText}
            secureTextEntry={secure && !open} editable={editable} maxLength={maxLength} keyboardType={keyboard}
            autoCapitalize="none" autoCorrect={false} spellCheck={false}
            placeholderTextColor={rgba(c.text3)} selectionColor={rgba(c.text2)} cursorColor={rgba(c.text1)}
            style={[styles.input, { paddingTop: FIELD_PAD_Y_DP + lineHeightFor('caption', env.fontScale) }, fontFace(typeScale.families.ui, 400), { color: rgba(c.text1), writingDirection: secure || keyboard === 'email-address' || keyboard === 'number-pad' ? 'ltr' : rtl ? 'rtl' : 'ltr' }]}
          />
        </View>
        {eye ? <IconButton icon={open ? 'eyeOff' : 'eye'} tone={2} accessibilityLabel={open ? hideLabel : showLabel} onPress={() => setOpen(!open)} testID="field-eye" /> : null}
      </GlassPanel>
      {error ? <View style={styles.hint}><Txt v="caption" medium live testID="field-error">{error}</Txt></View> : hint ? <View style={styles.hint}><Txt v="caption" tone={2}>{hint}</Txt></View> : null}
    </View>
  );
}

/** A checkbox row: 48dp, role checkbox, the whole row presses. */
export function CheckRow({ label, checked, onChange, disabled, testID, children }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; testID?: string; children?: React.ReactNode;
}) {
  const { c } = useUi();
  return (
    <Pressable48 testID={testID ?? 'check'} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled: !!disabled }}
      disabled={disabled} onPress={() => onChange(!checked)} scaleOnPress={false} visualStyle={[styles.check, disabled ? styles.off : null]}>
      <View style={[styles.box, { borderColor: rgba(checked ? c.selectedRing : c.text2), backgroundColor: checked ? rgba(c.chipFill) : 'transparent' }]}>
        {checked ? <Txt v="label" style={styles.tick}>✓</Txt> : null}
      </View>
      <View style={styles.checkText}>{children ?? <Txt v="label">{label}</Txt>}</View>
    </Pressable48>
  );
}

/** A list row with a title, an optional sub line and an optional trailing text: track 1's Row. Outside a RowGroup it keeps a hairline under it. */
export function ListRow({ title, sub, onPress, trailing, testID, accessibilityLabel }: {
  title: string; sub?: string; onPress?: () => void; trailing?: string; testID?: string; accessibilityLabel?: string;
}) {
  const grouped = useInRowGroup();
  const row = <Row title={title} sub={sub} value={trailing} onPress={onPress} testID={testID} accessibilityLabel={accessibilityLabel ?? title} />;
  return grouped ? row : <View>{row}<Hairline /></View>;
}

/** .fld.bad: a 2dp edge in the full ink. */
const BAD_EDGE_DP = 2;
/** .fhint (:102): 6 under the field. */
const HINT_GAP_DP = 6;
const BOX_DP = 24;
const NO_PAD_DP = 0;
const styles = StyleSheet.create({
  flex: { flex: 1 },
  off: { opacity: OFF_OPACITY },
  fieldBox: { gap: HINT_GAP_DP },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: FIELD_MIN_HEIGHT_DP, paddingHorizontal: FIELD_PAD_X_DP },
  fieldLabel: { position: 'absolute', top: FIELD_PAD_Y_DP, left: 0, right: 0 },
  input: { minHeight: FIELD_MIN_HEIGHT_DP - 2 * stroke.hairline, paddingBottom: FIELD_PAD_Y_DP, paddingHorizontal: NO_PAD_DP, fontSize: typeScale.body, textAlign: 'left' },
  hint: { marginHorizontal: HINT_GAP_DP },
  check: { minHeight: layout.touchTargetMin, flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  box: { width: BOX_DP, height: BOX_DP, borderRadius: radius.checkbox, borderWidth: stroke.ring, alignItems: 'center', justifyContent: 'center' },
  tick: { lineHeight: typeScale.label * 1.3, textAlign: 'center' },
  checkText: { flex: 1, alignItems: 'flex-start' },
});
