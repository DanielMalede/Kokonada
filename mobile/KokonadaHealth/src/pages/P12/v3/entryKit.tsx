// The entry pages' shared kit (design round 3, pages-entry lane): what the prototype draws on its first screens and the
// app's primitives do not. Positions come from the prototype's own numbers (docs/build-plan/prototype.html, a 390 by 844
// frame) scaled to the window the way the surface scales the pebble (placementFor: y by height), so a title sits where the
// pebble's room is on every phone. Everything here is drawn with React Native views, the Pebble & Glass tokens and track 1's
// Pressable48 and GlassPanel; no UI kit. Cards sit on GlassPanel (prototype .gs / .grp / .note / .sel).
import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, ScrollView, TextInput, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useApp } from '../../../app/AppContext';
import { BackBar, Glyph, QuietButton, StatusBarNote, Txt, useUi } from '../../../app/ui/primitives';
import { EnterView } from '../../../design/pg/motion/Enter';
import type { GlyphName } from '../../../design/pg/components/PGGlyph';
import { run } from '../../../design/pg/motion/anim';
import { EASE } from '../../../design/pg/motion/motion';
import { rgba, radius, space, stroke, type } from '../../../app/theme/pebble';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { M } from './entryMetrics';
import { GlassPanel, useGlassScroll } from '../../../design/pg/glass/GlassPanel';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { usePG } from '../../../design/pg/theme/PGProvider';

/** The prototype's frame (390 by 844) and its screen padding (.scr: 58px 22px 0). */
export const PROTO = { width: PEBBLE.layout.baseScreen.widthDp, height: PEBBLE.layout.baseScreen.heightDp, padX: PEBBLE.layout.screenPadding.x } as const;
/** .isoff: with the offline banner up, top-anchored content moves down by this much (.isoff .ab{margin-top:52px}). */
export const OFFLINE_SHIFT = 52;
/** The banner is the components lane's StatusBarNote, placed as the prototype's .offl is: top 46, 16 from each side. */
const BANNER = { top: 46, inset: 16 } as const;

/** Prototype y (a top-anchored position) to window y: scaled by the window's height as the surface scales the pebble. */
export function protoY(y: number, windowHeight: number): number {
  return Math.round(((y * windowHeight) / PROTO.height) * 10) / 10;
}

export { BackBar };

const OfflineContext = createContext(false);
/** True while the entry banner is up (the content under it makes room). */
export const useEntryOffline = () => useContext(OfflineContext);

/** dy(n): a top-anchored prototype distance in this window, plus the offline shift where the prototype adds it. */
export function useProtoY() {
  const { height } = useWindowDimensions();
  const offline = useEntryOffline();
  return (y: number, opts: { shift?: boolean } = { shift: true }) => protoY(y, height) + (offline && opts.shift !== false ? OFFLINE_SHIFT : 0);
}

/** The icons of the entry screens: the components lane's Glyph (the prototype's own drawings as tinted masks, mirrored by itself
 *  where they point). The prototype's `cloud` is Glyph's cloudOff. */
export type IconName = 'back' | 'close' | 'cloud' | 'eye' | 'eyeOff' | 'check' | 'chevronDown' | 'shield' | 'music' | 'heart' | 'strap';
const GLYPH_OF: Record<IconName, GlyphName> = {
  back: 'back', close: 'close', cloud: 'cloudOff', eye: 'eye', eyeOff: 'eyeOff', check: 'check', chevronDown: 'chevronDown', shield: 'shield', music: 'music', heart: 'heart', strap: 'strap',
};
export function PathIcon({ name, size = 22, color, testID }: { name: IconName; size?: number; color: string; strokeWidth?: number; testID?: string }) {
  return <Glyph name={GLYPH_OF[name]} sizeDp={size} color={color} testID={testID ?? `icon-${name}`} />;
}

/** The screen's entrance (prototype .enter: 450 ms, up 10 dp and in; still under reduced motion): the components lane's EnterView. */
export function Enter({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <EnterView testID="enter" style={style}>{children}</EnterView>;
}

/** A block that rises into place when it appears, as the prototype's .enter does for the text under "why" (L513): the same
 *  entrance as a screen's, taking only its own height. */
export function EnterBlock({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <EnterView testID="enter-block" style={[{ flex: 0 }, style]}>{children}</EnterView>;
}

/** Turns its child half a turn when `open` (the prototype's chevron: transition transform .3s, rotate(180deg), L512, which the
 *  prototype's own re-render cuts and the orchestrator's ruling 3 plays as declared). Reduced motion: turned at once. The
 *  components lane's `run` drives it on the UI thread with its EASE curve. */
export function HalfTurn({ open, children, testID, durationMs = 300 }: { open: boolean; children: React.ReactNode; testID?: string; durationMs?: number }) {
  const { reducedMotion } = usePG();
  const v = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    run(v, open ? 1 : 0, reducedMotion ? 0 : durationMs, EASE);
    return () => v.stopAnimation();
  }, [open, reducedMotion, durationMs, v]);
  return (
    <Animated.View testID={testID} style={{ transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
      {children}
    </Animated.View>
  );
}

/** The offline banner (.offl gs): a glass tile under the status bar, a struck cloud and one line. */
export function OfflineBanner({ text }: { text: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: BANNER.top, left: BANNER.inset, right: BANNER.inset }}>
      <StatusBarNote testID="entry-offline-banner">{text}</StatusBarNote>
    </View>
  );
}

/**
 * An entry screen's frame: a scroll under a pinned footer, the entrance, and the offline banner. `footer` holds the
 * screen's actions and sits `footerBottom` dp above the window's bottom edge (the prototype's `bottom:` values), so it is
 * on screen the moment the screen is, at any text size; the rest scrolls. No tab bar here, so no tab clearance.
 */
export function EntryFrame({ testID, covered = false, footer, footerBottom = 34, footerInset = PROTO.padX, padX = PROTO.padX, offlineText, overlay, children }: {
  testID: string; covered?: boolean; footer?: React.ReactNode; footerBottom?: number; footerInset?: number; padX?: number; offlineText: string;
  /** Drawn over the scroll at its own place (an absolutely placed control: the skip). */
  overlay?: React.ReactNode; children: React.ReactNode;
}) {
  const online = useApp((s) => s.online);
  const glassScroll = useGlassScroll();
  const { height } = useWindowDimensions();
  return (
    <OfflineContext.Provider value={!online}>
      <View testID={testID} style={{ flex: 1 }} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered}>
        <Enter>
          <ScrollView {...glassScroll} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: padX, paddingBottom: space.s24 }}>
            {children}
          </ScrollView>
          {footer ? (
            // Pinned, but never taller than 60% of the window: past that (200% text) the footer itself scrolls, so a notice is never cut off.
            <ScrollView testID="screen-footer" {...glassScroll} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, maxHeight: Math.round(height * FOOTER_MAX) }}
              contentContainerStyle={{ paddingHorizontal: footerInset, paddingBottom: footerBottom }}>
              {footer}
            </ScrollView>
          ) : null}
          {overlay}
        </Enter>
        {!online ? <OfflineBanner text={offlineText} /> : null}
      </View>
    </OfflineContext.Provider>
  );
}
const FOOTER_MAX = 0.6;

/** A glass note (.gs.note): 16 radius, 8 and 14 padding, 14px, at least 48 high. */
export function GlassNote({ text, testID, role = 'status', children }: { text: string; testID?: string; role?: 'status' | 'alert'; children?: React.ReactNode }) {
  return (
    <GlassPanel usage="tiles" radius={radius.note} testID={testID} style={{ minHeight: 48, paddingVertical: space.s8, paddingHorizontal: M.fieldPadX, flexDirection: 'row', alignItems: 'center', gap: M.pair }}>
      <Txt v="label" live={role === 'status'} style={{ flex: 1 }}>{text}</Txt>
      {children}
    </GlassPanel>
  );
}

/** A text link (.link): the components lane's underlined QuietButton; `small` (the 12 px legal line) is the same, smaller. */
export function LinkButton({ label, onPress, testID, align = 'center', accessibilityLabel, small = false, style }: {
  label: string; onPress: () => void; testID?: string; align?: 'center' | 'start'; accessibilityLabel?: string; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const where = { alignSelf: align === 'center' ? 'center' : 'flex-start' } as const;
  if (small) {
    return (
      <Pressable48 testID={testID ?? 'link'} onPress={onPress} accessibilityLabel={accessibilityLabel ?? label} scaleOnPress={false} style={[where, style]}>
        <Txt v="caption" tone={2} style={{ textDecorationLine: 'underline', textAlign: 'center' }}>{label}</Txt>
      </Pressable48>
    );
  }
  return <QuietButton underline testID={testID ?? 'link'} label={label} accessibilityLabel={accessibilityLabel} onPress={onPress} style={[where, style]} />;
}

/** The 24 dp box of a checkbox (.cbx): radius 7, a 1.5 dp edge in text.2, a drawn check when on. */
export function CheckBox({ checked, color }: { checked: boolean; color: string }) {
  return (
    <View testID="checkbox-box" style={{ width: 24, height: 24, borderRadius: radius.checkbox, borderWidth: stroke.ring, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      {checked ? <PathIcon name="check" size={16} color={color} strokeWidth={2} testID="checkbox-check" /> : null}
    </View>
  );
}

/** A checkbox line: the box and its words, the whole line a 48 dp checkbox (role, state). */
export function CheckLine({ checked, onChange, disabled, testID, label, children, boxFirstEdge = 0 }: {
  checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; testID?: string; label: string; children?: React.ReactNode; boxFirstEdge?: number;
}) {
  const { c } = useUi();
  return (
    <Pressable48 testID={testID ?? 'check'} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled: !!disabled }} disabled={disabled}
      onPress={() => onChange(!checked)} scaleOnPress={false} style={{ alignSelf: 'stretch' }} visualStyle={{ flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: 48, marginStart: boxFirstEdge }}>
      <CheckBox checked={checked} color={rgba(c.text2)} />
      <View style={{ flex: 1 }}>{children ?? <Txt v="label">{label}</Txt>}</View>
    </Pressable48>
  );
}

/** A two-line glass pick (.gs.sel): the small label over the value (weight 500), 16 radius, 64 high. */
export function GlassSelect({ label, value, onPress, testID, accessibilityLabel, style }: {
  label: string; value: string; onPress: () => void; testID?: string; accessibilityLabel: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable48 testID={testID ?? 'select'} onPress={onPress} accessibilityLabel={accessibilityLabel} style={[{ flex: 1 }, style]} visualStyle={{ alignSelf: 'stretch' }}>
      <GlassPanel usage="tiles" radius={radius.note} style={{ minHeight: M.fieldMin, paddingVertical: space.s8, paddingHorizontal: M.fieldPadX, justifyContent: 'center' }}>
        <Txt v="caption" tone={2}>{label}</Txt>
        <Txt v="caption" testID="select-value" style={{ fontWeight: '500' as TextStyle['fontWeight'] }}>{value}</Txt>
      </GlassPanel>
    </Pressable48>
  );
}

/** The wordmark (.serif 40px, letter-spacing .01em) over its line, centred: the splash and the sign-in. */
export function Wordmark({ text, line, lineMarginTop = 4 }: { text: string; line: string; lineMarginTop?: number }) {
  return (
    <View testID="wordmark" style={{ alignItems: 'center' }}>
      <PGText step="voice.l" style={{ letterSpacing: M.labelTracking, lineHeight: M.wordmarkLine, textAlign: 'center' }}>{text}</PGText>
      <Txt v="body" tone={2} style={{ textAlign: 'center', marginTop: lineMarginTop }}>{line}</Txt>
    </View>
  );
}

/** The top of a screen that flows from the status bar (.scr: padding-top 58, 112 with the offline banner up). */
export function useScrTop(): number {
  return useEntryOffline() ? 112 : 58;
}

/** The busy face of a call to action (.cta.gs.t2, aria-busy): a glass pill, 50 high, with the working words and no button. */
export function BusyCta({ text }: { text: string }) {
  return (
    <GlassPanel usage="secondaryCta" radius={radius.pill} testID="cta-busy" style={{ minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s24 }}>
      <Txt v="body" tone={2} live style={{ textAlign: 'center' }}>{text}</Txt>
    </GlassPanel>
  );
}

/**
 * A glass text field (.gs.sel.fld): the small label over a 16px input, 64 high at least, 16 radius, a drawn `trailing` control
 * (the password eye) at the physical right. A field with `error` carries a 2dp edge in text.1 and a "!" before its hint; the
 * hint sits under the field, text.2 at 12px (margin -6 6 0). `code`: the 28px six-digit entry, centred, spaced 14.
 */
export function EntryField({ label, value, onChangeText, secure, error, hint, testID, keyboard, editable = true, maxLength, trailing, code = false, labelOverride }: {
  label: string; value: string; onChangeText: (v: string) => void; secure?: boolean; error?: boolean; hint?: string; testID?: string;
  keyboard?: 'default' | 'email-address' | 'number-pad'; editable?: boolean; maxLength?: number; trailing?: React.ReactNode; code?: boolean; labelOverride?: string;
}) {
  const { c } = useUi();
  const { fontScale } = usePG();
  return (
    <View style={{ gap: M.labelGap }}>
      <GlassPanel usage="tiles" radius={radius.note} testID={`${testID ?? 'field'}-box`}
        style={[{ minHeight: M.fieldMin, paddingVertical: space.s8, paddingHorizontal: M.fieldPadX, justifyContent: 'center', opacity: editable ? 1 : 0.45 }, error ? { borderWidth: M.errorEdge, borderColor: rgba(c.text1) } : null]}>
        <Txt v="caption" tone={2}>{labelOverride ?? label}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s8, direction: 'ltr' }}>
          <TextInput testID={testID ?? 'field'} accessibilityLabel={label} value={value} onChangeText={onChangeText} secureTextEntry={secure} editable={editable}
            maxLength={maxLength} keyboardType={keyboard} autoCapitalize="none" autoCorrect={false} spellCheck={false}
            textContentType={code ? 'oneTimeCode' : undefined}
            placeholderTextColor={rgba(c.text3)}
            style={{ flex: 1, minHeight: 24, padding: M.none, color: rgba(c.text1), fontSize: code ? M.codeSize * Math.min(fontScale, M.codeScaleCap) : type.body, fontFamily: PEBBLE.typography.families.ui, textAlign: code ? 'center' : 'left', writingDirection: 'ltr', letterSpacing: code ? M.codeTracking : M.none }} />
          {trailing}
        </View>
      </GlassPanel>
      {hint ? (
        <View style={{ flexDirection: 'row', gap: M.labelGap, alignItems: 'baseline', marginHorizontal: M.labelInset, marginTop: -M.leadPull }}>
          {error ? <Txt v="caption" bold>!</Txt> : null}
          <Txt v="caption" tone={error ? 1 : 2} testID={error ? 'field-error' : undefined} live={!!error} style={{ flex: 1 }}>{hint}</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** The flowing column of the prototype's `.scr`: 58 from the top (112 under the offline banner), 12 between its children. */
export function ScreenColumn({ children }: { children: React.ReactNode }) {
  const top = useScrTop();
  return <View style={{ paddingTop: top, gap: space.s12 }}>{children}</View>;
}

/** A row's leading tile (.gtile): 36 square, 9 radius, a 1 dp edge in text.3, a drawn glyph in it (never a brand mark). */
export function RowTile({ icon }: { icon: IconName }) {
  const { c } = useUi();
  return (
    <View testID={`tile-${icon}`} style={{ width: 36, height: 36, borderRadius: PEBBLE.radius.genreTile, borderWidth: stroke.hairline, borderColor: rgba(c.text3), alignItems: 'center', justifyContent: 'center' }}>
      <PathIcon name={icon} size={18} color={rgba(c.text2)} />
    </View>
  );
}

/** A group card (.grp.gs): glass, 21 radius, rows under hairlines. */
export function GroupCard({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return <GlassPanel usage="tiles" radius={radius.group} testID={testID}>{children}</GlassPanel>;
}

/** A row of a group (.row): at least 52 high, 12 and 17 padding, a hairline above every row but the first. */
export function GroupRow({ children, first = false, testID }: { children: React.ReactNode; first?: boolean; testID?: string }) {
  const { c } = useUi();
  return (
    <View testID={testID} style={{ minHeight: M.rowMin, paddingVertical: space.s12, paddingHorizontal: M.rowPadX, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12, borderTopWidth: first ? M.none : stroke.hairline, borderColor: rgba(c.hairline) }}>
      {children}
    </View>
  );
}
