// The v3 primitives: React Native StyleSheet + the Pebble & Glass tokens (src/app/theme/pebble.ts), no UI kit
// (ADR-0017 pending). They carry the token contract's rules so a screen cannot break them by accident:
// R-02 one primary, never mood-tinted; R-04 erasure dialog; R-05 48dp on the view bounds; R-06 no vibration.
import React, { createContext, useContext } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { layout, radius, rgba, space, spacing, stroke, tabBarClearance, themes, type as typeScale, type ThemeName } from '../theme/pebble';
import type { Lang } from '../../net/wire';
import { PGProvider } from '../../design/pg/theme/PGProvider';
import { GlassPanel } from '../../design/pg/glass/GlassPanel';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { PrimaryScope } from '../../design/pg/components/Buttons';
import { SQUARE_CORNER } from '../../design/pg/components/metrics';
import { PGText } from '../../design/pg/components/PGText';
import type { Step } from '../../design/pg/type/typeScale';

/** The notice's line height (typography.rules.lineHeightsOpen: notice 1.3). */
const NOTICE_LINE = 1.3;

type Ui = { theme: ThemeName; lang: Lang };
const UiContext = createContext<Ui>({ theme: 'night', lang: 'he' });

/** The v3 UI context and, under it, track 1's Pebble & Glass environment (PGProvider) with the same theme and the direction
 *  of the app's own language (Hebrew right to left, English left to right): the one direction source of the v3 screens. */
export function UiProvider({ theme, lang, children }: Ui & { children: React.ReactNode }) {
  return (
    <UiContext.Provider value={{ theme, lang }}>
      <PGProvider theme={theme} direction={lang === 'he' ? 'rtl' : 'ltr'}>{children}</PGProvider>
    </UiContext.Provider>
  );
}

export function useUi() {
  const ui = useContext(UiContext);
  return { ...ui, c: themes[ui.theme], rtl: ui.lang === 'he' };
}

type TxtVariant = 'caption' | 'label' | 'body' | 'title' | 'voiceS' | 'voiceM' | 'voiceL' | 'notice';
const STEP: Record<TxtVariant, Step> = {
  caption: 'caption', label: 'label', body: 'body', title: 'title', voiceS: 'voice.s', voiceM: 'voice.m', voiceL: 'voice.l', notice: 'caption',
};
/** typography.extra.disclosureNotice: the notice line is 13sp on the caption face. */
const NOTICE_STYLE: TextStyle = { fontSize: PEBBLE.typography.extra.disclosureNotice, lineHeight: PEBBLE.typography.extra.disclosureNotice * NOTICE_LINE };
/** Text starts at the logical start of the root's direction (textAlign 'left' is drawn at the right edge of a right-to-left
 *  layout), never a hard-coded 'right' for Hebrew, which Android swaps back to the left under a right-to-left layout. */
const START: TextStyle = { textAlign: 'left' };
const BOLD: TextStyle = { fontWeight: '700' };

/** The v3 text: a thin adapter over track 1's PGText (its type steps, its theme text colours, its night text shadow and its
 *  direction), aligned to the logical start. */
export function Txt({ v = 'body', tone = 1, bold, style, children, testID, live }: {
  v?: TxtVariant; tone?: 1 | 2 | 3; bold?: boolean; style?: StyleProp<TextStyle>; children: React.ReactNode; testID?: string; live?: boolean;
}) {
  return (
    <PGText step={STEP[v]} tone={tone} testID={testID} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[START, v === 'notice' ? NOTICE_STYLE : null, bold ? BOLD : null, style]}>
      {children}
    </PGText>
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
      <Text testID={testID ?? 'notice'} style={{ color: rgba(c.noticeText), ...NOTICE_STYLE, writingDirection: rtl ? 'rtl' : 'ltr', ...START }}>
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
      <GlassPanel usage="dialogs" radius={radius.dialog} style={{ position: 'absolute', left: spacing.dialog.marginX, right: spacing.dialog.marginX, top: '15%', maxHeight: '80%', maxWidth: DIALOG_MAX_WIDTH, padding: spacing.dialog.pad, gap: spacing.dialog.gap }}>
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: spacing.dialog.gap }}>
          <Txt v="voiceS" testID="dialog-title">{title}</Txt>
          {lines.map((l) => <Txt key={l} v="body" tone={2}>{l}</Txt>)}
          <Txt v="body" bold testID="cannot-restore">{cannotRestore}</Txt>
          {busy && busyLabel ? <Txt v="label" tone={2} live>{busyLabel}</Txt> : null}
          {children}
          {failed ? <Txt v="label" live>{failed}</Txt> : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton testID="erasure-action" label={cancel} onPress={onCancel} disabled={busy} style={{ flex: 1 }} />
          <GlassButton testID="erasure-action" label={confirm} onPress={onConfirm} disabled={busy} style={{ flex: 1 }} />
        </View>
      </GlassPanel>
    </View>
  );
}

/**
 * A bottom sheet drawn in the root, not a Modal (components.sheet), on track 1's glass (a GlassPanel for sheets: its own
 * sheet fill over the field, text at 4.5:1). The body scrolls inside at most 88% of the screen; `actions` (the sheet's
 * saving or closing buttons) stay outside the scroll, so they are reachable at any text size. A sheet is its own
 * primary-button scope (one primary per sheet, as in track 1's Sheet).
 */
export function Sheet({ onClose, children, testID, actions }: { onClose: () => void; children: React.ReactNode; testID?: string; actions?: React.ReactNode }) {
  const { c } = useUi();
  return (
    <View style={StyleSheet.absoluteFill} testID={testID}>
      <Pressable testID="scrim" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: rgba(c.scrim) }]} />
      <GlassPanel usage="sheets" radius={radius.sheetTop} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', borderBottomLeftRadius: SQUARE_CORNER, borderBottomRightRadius: SQUARE_CORNER, paddingTop: spacing.sheet.padTop }}>
        <PrimaryScope>
          <View accessibilityViewIsModal style={{ flexShrink: 1 }}>
            <View style={{ alignSelf: 'center', width: HANDLE.width, height: HANDLE.height, borderRadius: HANDLE.height / 2, backgroundColor: rgba(c.text3), marginBottom: spacing.sheet.gap }} />
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: spacing.sheet.padX, paddingBottom: actions ? spacing.sheet.gap : spacing.sheet.padBottom, gap: spacing.sheet.gap }}>
              {children}
            </ScrollView>
            {actions ? <View testID="sheet-actions" style={{ paddingHorizontal: spacing.sheet.padX, paddingBottom: spacing.sheet.padBottom, gap: spacing.sheet.gap }}>{actions}</View> : null}
          </View>
        </PrimaryScope>
      </GlassPanel>
    </View>
  );
}

/** components.sheet.handle and the dialog's widest card, from the generated tokens. */
const HANDLE = { width: PEBBLE.components.sheet.handle.widthDp, height: PEBBLE.components.sheet.handle.heightDp };
export const DIALOG_MAX_WIDTH = PEBBLE.layout.contentMaxWidth.dialogsMaxDp;

/** A screen's frame: the screen padding (layout.screenPadding) over a clear background, so the Pebble & Glass surface
 *  behind it (the ground, the ink field and the pebble, drawn by PebbleRoot's ScreenSurface) shows through. `footer` (a
 *  screen's one primary button) is pinned outside the scroll, above the tab bar, so it shows the moment it appears.
 *  `covered`: a dialog of the screen is open over it, so TalkBack does not read what is behind the dialog. */
export function ScreenFrame({ children, testID, scroll = true, footer, covered = false }: { children: React.ReactNode; testID?: string; scroll?: boolean; footer?: React.ReactNode; covered?: boolean }) {
  // Without the frame's scroll the content fills the screen above the footer, so a screen can bound its own ScrollView (N2).
  const inner = <View style={{ flex: scroll ? undefined : 1, paddingTop: layout.screenTop, paddingHorizontal: layout.screenX, paddingBottom: footer ? layout.gap : tabBarClearance, gap: layout.gap }}>{children}</View>;
  return (
    <View testID={testID} style={{ flex: 1 }} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled">{inner}</ScrollView> : inner}
      {footer ? <View testID="screen-footer" style={{ paddingHorizontal: layout.screenX, paddingTop: layout.gap, paddingBottom: tabBarClearance }}>{footer}</View> : null}
    </View>
  );
}
