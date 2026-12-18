// The v3 form and dialog primitives the account screens share (lane B): a centred dialog, a text field, a check row
// and a list row. Same tokens and rules as primitives.tsx: 48dp hit boxes (R-05), glass fills, no vibration (R-06).
// Erasure dialogs stay ErasureDialog (R-04); this Dialog is for everything else that is centred.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { GlassPanel } from '../../design/pg/glass/GlassPanel';
import { PrimaryScope } from '../../design/pg/components/Buttons';
import { layout, radius, rgba, space, spacing, stroke, type as typeScale } from '../theme/pebble';
import { DIALOG_MAX_WIDTH, Txt, useUi } from './primitives';

/** A centred dialog over a scrim. `locked`: the scrim does not close it (a notice that must be answered). */
export function Dialog({ children, onClose, locked, testID }: { children: React.ReactNode; onClose?: () => void; locked?: boolean; testID?: string }) {
  const { c } = useUi();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID={testID}>
      <Pressable testID="scrim" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        onPress={() => { if (!locked && onClose) onClose(); }} style={[StyleSheet.absoluteFill, { backgroundColor: rgba(c.scrim) }]} />
      <GlassPanel usage="dialogs" radius={radius.dialog} style={{ position: 'absolute', left: spacing.dialog.marginX, right: spacing.dialog.marginX, top: '15%', maxWidth: DIALOG_MAX_WIDTH, maxHeight: '80%', padding: spacing.dialog.pad }}>
        <PrimaryScope>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.dialog.gap }}>{children}</ScrollView>
        </PrimaryScope>
      </GlassPanel>
    </View>
  );
}

/** A labelled text field. The label is also its accessibility label; `error` is read politely under it. */
export function Field({ label, value, onChangeText, secure, error, hint, testID, keyboard, editable = true, maxLength }: {
  label: string; value: string; onChangeText: (v: string) => void; secure?: boolean; error?: string | null; hint?: string;
  testID?: string; keyboard?: 'default' | 'email-address' | 'number-pad'; editable?: boolean; maxLength?: number;
}) {
  const { c, rtl } = useUi();
  return (
    <View style={{ gap: space.s4 }}>
      <Txt v="label" tone={2}>{label}</Txt>
      <TextInput
        testID={testID ?? 'field'} accessibilityLabel={label} value={value} onChangeText={onChangeText}
        secureTextEntry={secure} editable={editable} maxLength={maxLength} keyboardType={keyboard}
        autoCapitalize="none" autoCorrect={false} spellCheck={false}
        placeholderTextColor={rgba(c.text3)}
        style={{ minHeight: layout.touchTargetMin, borderRadius: radius.note, borderWidth: stroke.hairline, borderColor: rgba(error ? c.selectedRing : c.glassBorder), paddingHorizontal: space.s16, color: rgba(c.text1), fontSize: typeScale.body, fontFamily: typeScale.families.ui, textAlign: rtl ? 'right' : 'left', writingDirection: secure || keyboard === 'email-address' || keyboard === 'number-pad' ? 'ltr' : rtl ? 'rtl' : 'ltr' }}
      />
      {error ? <Txt v="label" live testID="field-error">{error}</Txt> : hint ? <Txt v="caption" tone={2}>{hint}</Txt> : null}
    </View>
  );
}

/** A checkbox row: 48dp, role checkbox, the whole row presses. */
export function CheckRow({ label, checked, onChange, disabled, testID, children }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; testID?: string; children?: React.ReactNode;
}) {
  const { c, rtl } = useUi();
  return (
    <Pressable testID={testID ?? 'check'} accessibilityRole="checkbox" accessibilityLabel={label}
      accessibilityState={{ checked, disabled: !!disabled }} disabled={disabled} onPress={() => onChange(!checked)}
      style={{ minHeight: layout.touchTargetMin, flexDirection: 'row', alignItems: 'center', gap: space.s12 }}>
      <View style={{ width: 24, height: 24, borderRadius: radius.checkbox, borderWidth: stroke.ring, borderColor: rgba(checked ? c.selectedRing : c.glassBorder), backgroundColor: checked ? rgba(c.chipFill) : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {checked ? <Text style={{ color: rgba(c.text1), fontSize: typeScale.label }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>{children ?? <Txt v="label">{label}</Txt>}</View>
    </Pressable>
  );
}

/** A list row with a title, an optional sub line and an optional trailing text. */
export function ListRow({ title, sub, onPress, trailing, testID, accessibilityLabel }: {
  title: string; sub?: string; onPress?: () => void; trailing?: string; testID?: string; accessibilityLabel?: string;
}) {
  const { c } = useUi();
  const body = (
    <View style={{ flex: 1 }}>
      <Txt v="body" bold>{title}</Txt>
      {sub ? <Txt v="caption" tone={2}>{sub}</Txt> : null}
    </View>
  );
  const style = { minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.row.gap };
  if (!onPress) {
    return <View testID={testID} style={style}>{body}{trailing ? <Txt v="label" tone={2}>{trailing}</Txt> : null}</View>;
  }
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} style={style}>
      {body}
      {trailing ? <Txt v="label" tone={2}>{trailing}</Txt> : null}
    </Pressable>
  );
}
