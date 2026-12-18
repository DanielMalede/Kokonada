// The v3 primitives: React Native StyleSheet + the Pebble & Glass tokens (src/app/theme/pebble.ts), no UI kit
// (ADR-0017 pending). They carry the token contract's rules so a screen cannot break them by accident:
// R-02 one primary, never mood-tinted; R-04 erasure dialog; R-05 48dp on the view bounds; R-06 no vibration.
import React, { createContext, useContext } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { layout, radius, rgba, space, spacing, stroke, tabBarClearance, themes, type as typeScale, type ThemeName } from '../theme/pebble';
import type { Lang } from '../../net/wire';

type Ui = { theme: ThemeName; lang: Lang };
const UiContext = createContext<Ui>({ theme: 'night', lang: 'he' });

export function UiProvider({ theme, lang, children }: Ui & { children: React.ReactNode }) {
  return <UiContext.Provider value={{ theme, lang }}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ui = useContext(UiContext);
  return { ...ui, c: themes[ui.theme], rtl: ui.lang === 'he' };
}

type TxtVariant = 'caption' | 'label' | 'body' | 'title' | 'voiceS' | 'voiceM' | 'voiceL' | 'notice';
const SIZE: Record<TxtVariant, number> = {
  caption: typeScale.caption, label: typeScale.label, body: typeScale.body, title: typeScale.title,
  voiceS: typeScale.voiceS, voiceM: typeScale.voiceM, voiceL: typeScale.voiceL, notice: typeScale.notice,
};

export function Txt({ v = 'body', tone = 1, bold, style, children, testID, live }: {
  v?: TxtVariant; tone?: 1 | 2 | 3; bold?: boolean; style?: StyleProp<TextStyle>; children: React.ReactNode; testID?: string; live?: boolean;
}) {
  const { c, rtl } = useUi();
  const color = rgba(tone === 1 ? c.text1 : tone === 2 ? c.text2 : c.text3);
  const voice = v.startsWith('voice');
  return (
    <Text
      testID={testID}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      maxFontSizeMultiplier={v === 'voiceM' || v === 'voiceL' ? 1.5 : undefined}
      style={[{ color, fontSize: SIZE[v], fontFamily: voice ? typeScale.families.voice : typeScale.families.ui, writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' }, bold ? { fontWeight: '700' } : null, style]}
    >
      {children}
    </Text>
  );
}

const base = StyleSheet.create({
  hit: { minHeight: layout.touchTargetMin, minWidth: layout.touchTargetMin, justifyContent: 'center', alignItems: 'center' },
  primary: { minHeight: layout.ctaMinHeight, minWidth: layout.touchTargetMin, borderRadius: radius.pill, paddingHorizontal: space.s24, justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch' },
  glass: { minHeight: layout.touchTargetMin, minWidth: layout.touchTargetMin, borderRadius: radius.pill, borderWidth: stroke.hairline, paddingHorizontal: space.s20, justifyContent: 'center', alignItems: 'center' },
});

/** The one primary button of a screen (rule R-02): ivory fill, never mood-tinted; busy = text with an ellipsis. */
export function PrimaryButton({ label, onPress, disabled, busy, accessibilityLabel }: {
  label: string; onPress: () => void; disabled?: boolean; busy?: boolean; accessibilityLabel?: string;
}) {
  const { c } = useUi();
  const off = !!disabled || !!busy;
  const style: ViewStyle = disabled
    ? { ...base.primary, backgroundColor: 'transparent', borderWidth: stroke.hairline, borderStyle: 'dashed', borderColor: rgba(c.primaryDisabledBorder) }
    : { ...base.primary, backgroundColor: rgba(c.primaryFill) };
  return (
    <Pressable testID="primary" accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }} disabled={off} onPress={onPress} style={style}>
      <Text style={{ color: rgba(disabled ? c.primaryDisabledText : c.primaryText), fontSize: typeScale.body, fontWeight: '600', fontFamily: typeScale.families.ui }}>
        {busy ? `${label}…` : label}
      </Text>
    </Pressable>
  );
}

/** A text button (components.quietButton): 48dp high, text.2. */
export function QuietButton({ label, onPress, disabled, testID, accessibilityLabel }: {
  label: string; onPress: () => void; disabled?: boolean; testID?: string; accessibilityLabel?: string;
}) {
  const { c } = useUi();
  return (
    <Pressable testID={testID ?? 'quiet'} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={{ ...base.hit, paddingHorizontal: space.s12 }}>
      <Text style={{ color: rgba(c.text2), fontSize: typeScale.label, fontFamily: typeScale.families.ui }}>{label}</Text>
    </Pressable>
  );
}

/** A glass (secondary) button; `selected` draws the 1.5dp ring plus a translucent fill (rule R-03). */
export function GlassButton({ label, onPress, disabled, selected, testID, accessibilityLabel, style }: {
  label: string; onPress: () => void; disabled?: boolean; selected?: boolean; testID?: string; accessibilityLabel?: string; style?: ViewStyle;
}) {
  const { c } = useUi();
  const s: ViewStyle = {
    ...base.glass,
    borderColor: rgba(selected ? c.selectedRing : c.glassBorder),
    borderWidth: selected ? stroke.ring : stroke.hairline,
    backgroundColor: selected ? rgba(c.chipFill) : 'transparent',
    ...style,
  };
  return (
    <Pressable testID={testID ?? 'glass'} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, selected: !!selected }} disabled={disabled} onPress={onPress} style={s}>
      <Text style={{ color: rgba(c.text1), fontSize: typeScale.label, fontWeight: '500', fontFamily: typeScale.families.ui }}>{label}</Text>
    </Pressable>
  );
}

/** A regulated disclosure (components.disclosureNotice): its own line, never clipped nor hidden. */
export function Notice({ text, testID }: { text: string; testID?: string }) {
  const { c, rtl } = useUi();
  return (
    <View style={{ backgroundColor: rgba(c.noticeFill), borderColor: rgba(c.noticeBorder), borderWidth: stroke.hairline, borderRadius: radius.notice, paddingHorizontal: space.s12, paddingVertical: space.s8 }}>
      <Text testID={testID ?? 'notice'} style={{ color: rgba(c.noticeText), fontSize: typeScale.notice, lineHeight: typeScale.notice * 1.3, writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' }}>
        {text}
      </Text>
    </View>
  );
}

const CANNOT_RESTORE: Record<Lang, RegExp> = { he: /אי אפשר לשחזר/, en: /can(?:no|')t be restored/i };

/** An erasure dialog (rule R-04): exactly two identical glass buttons and the line "אי אפשר לשחזר" in bold. */
export function ErasureDialog({ title, lines, cannotRestore, confirm, cancel, onConfirm, onCancel, busy, busyLabel, failed, children }: {
  title: string; lines: string[]; cannotRestore: string; confirm: string; cancel: string;
  onConfirm: () => void; onCancel: () => void; busy?: boolean; busyLabel?: string; failed?: string;
  /** Extra content between the "cannot be restored" line and the buttons (a password field), never a third button. */
  children?: React.ReactNode;
}) {
  const { c, lang } = useUi();
  if (!CANNOT_RESTORE[lang].test(cannotRestore)) throw new Error('ErasureDialog needs the line "אי אפשר לשחזר"');
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable testID="scrim" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        onPress={() => { if (!busy) onCancel(); }} style={[StyleSheet.absoluteFill, { backgroundColor: rgba(c.scrim) }]} />
      <View style={{ position: 'absolute', left: spacing.dialog.marginX, right: spacing.dialog.marginX, top: '25%', maxWidth: 560, borderRadius: radius.dialog, padding: spacing.dialog.pad, backgroundColor: rgba(c.sheetFill), borderColor: rgba(c.glassBorder), borderWidth: stroke.hairline, gap: spacing.dialog.gap }}>
        <Txt v="voiceS" testID="dialog-title">{title}</Txt>
        {lines.map((l) => <Txt key={l} v="body" tone={2}>{l}</Txt>)}
        <Txt v="body" bold testID="cannot-restore">{cannotRestore}</Txt>
        {busy && busyLabel ? <Txt v="label" tone={2} live>{busyLabel}</Txt> : null}
        {children}
        {failed ? <Txt v="label" live>{failed}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton testID="erasure-action" label={cancel} onPress={onCancel} disabled={busy} style={{ flex: 1 }} />
          <GlassButton testID="erasure-action" label={confirm} onPress={onConfirm} disabled={busy} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

/** A bottom sheet drawn in the root, not a Modal (components.sheet). */
export function Sheet({ onClose, children, testID }: { onClose: () => void; children: React.ReactNode; testID?: string }) {
  const { c } = useUi();
  return (
    <View style={StyleSheet.absoluteFill} testID={testID}>
      <Pressable testID="scrim" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: rgba(c.scrim) }]} />
      <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', borderTopLeftRadius: radius.sheetTop, borderTopRightRadius: radius.sheetTop, backgroundColor: rgba(c.sheetFill), borderColor: rgba(c.glassBorder), borderWidth: stroke.hairline, paddingTop: spacing.sheet.padTop, paddingHorizontal: spacing.sheet.padX, paddingBottom: spacing.sheet.padBottom, gap: spacing.sheet.gap }}>
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 5 / 2, backgroundColor: rgba(c.text3) }} />
        {children}
      </View>
    </View>
  );
}

/** A screen's frame: the ground colour and the screen padding (layout.screenPadding). */
export function ScreenFrame({ children, testID, scroll = true }: { children: React.ReactNode; testID?: string; scroll?: boolean }) {
  const { c } = useUi();
  const inner = <View style={{ paddingTop: layout.screenTop, paddingHorizontal: layout.screenX, paddingBottom: tabBarClearance, gap: layout.gap }}>{children}</View>;
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: c.ground }}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{inner}</ScrollView> : inner}
    </View>
  );
}
