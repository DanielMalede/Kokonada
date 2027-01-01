// The entry pages' shared kit (design round 3, pages-entry lane): what the prototype draws on its first screens and the
// app's primitives do not. Positions come from the prototype's own numbers (docs/build-plan/prototype.html, a 390 by 844
// frame) scaled to the window the way the surface scales the pebble (placementFor: y by height), so a title sits where the
// pebble's room is on every phone. Everything here is drawn with React Native views, the Pebble & Glass tokens and track 1's
// Pressable48 and GlassPanel; no UI kit. Cards sit on GlassPanel (prototype .gs / .grp / .note / .sel).
import React, { useContext, useEffect, useRef } from 'react';
import { Animated, TextInput, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { BackBar, Glyph, Txt, useUi } from '../../../app/ui/primitives';
import { BannerContext } from '../../../app/ui/surfaceScreen';
import { Entrance, EnterView } from '../../../design/pg/motion/Enter';
import { LINEAR } from '../../../design/pg/motion/motion';
import type { GlyphName } from '../../../design/pg/components/PGGlyph';
import { run } from '../../../design/pg/motion/anim';
import { EASE } from '../../../design/pg/motion/motion';
import { rgba, radius, space, stroke, type } from '../../../app/theme/pebble';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { M } from './entryMetrics';
import { GlassPanel, GlassSinkContext } from '../../../design/pg/glass/GlassPanel';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { WidePill } from '../../../design/pg/components/Buttons';
import { LARGE_TEXT, navLift } from '../../../design/pg/components/metrics';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { useKeyboardLift } from '../../../design/pg/components/keyboard';
import { useQuietFoot } from '../../../design/pg/surface/quietText';

/** The prototype's frame (390 by 844) and its screen padding (.scr: 58px 22px 0). */
export const PROTO = { width: PEBBLE.layout.baseScreen.widthDp, height: PEBBLE.layout.baseScreen.heightDp, padX: PEBBLE.layout.screenPadding.x } as const;
/** .isoff: with the offline banner up, top-anchored content moves down by this much (.isoff .ab{margin-top:52px}). */
export const OFFLINE_SHIFT = 52;
/** Prototype y (a top-anchored position) to window y: scaled by the window's height as the surface scales the pebble. */
export function protoY(y: number, windowHeight: number): number {
  return Math.round(((y * windowHeight) / PROTO.height) * 10) / 10;
}

export { BackBar };

/** The glyphs a row's leading tile draws (the components lane's Glyph names). */
export type IconName = Extract<GlyphName, 'music' | 'heart' | 'strap'>;

/** True while the root's offline bar stands at the top (BannerContext, set by PebbleRoot): the content makes room under it. */
export const useEntryOffline = () => useContext(BannerContext);

/** dy(n): a top-anchored prototype distance in this window, plus the offline shift where the prototype adds it. */
export function useProtoY() {
  const { height } = useWindowDimensions();
  const offline = useEntryOffline();
  return (y: number, opts: { shift?: boolean } = { shift: true }) => protoY(y, height) + (offline && opts.shift !== false ? OFFLINE_SHIFT : 0);
}

/** A block that rises into place when it appears, as the prototype's .enter does for the text under "why" (L513): the same
 *  entrance as a screen's, taking only its own height. */
export function EnterBlock({ children, style, joins = false }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; joins?: boolean }) {
  const { motion } = usePG();
  const { kind, durationMs } = motion.screenTransition;
  const rises = kind === 'enter';
  return (
    <Entrance testID="enter-block" joins={joins} style={[{ flex: 0 }, style]} durationMs={durationMs} easing={rises ? motion.enter.easing : LINEAR} riseDp={rises ? motion.enter.fromTranslateYDp : 0}>
      {children}
    </Entrance>
  );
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

/**
 * An entry screen's frame: a scroll under a pinned footer, and the entrance. `footer` holds the
 * screen's actions and sits `footerBottom` dp above the window's bottom edge (the prototype's `bottom:` values), so it is
 * on screen the moment the screen is, at any text size; the rest scrolls. No tab bar here, so no tab clearance.
 */
export function EntryFrame({ testID, covered = false, footer, footerBottom = 34, footerInset = PROTO.padX, padX = PROTO.padX, overlay, overlayFirst = false, children }: {
  testID: string; covered?: boolean; footer?: React.ReactNode; footerBottom?: number; footerInset?: number; padX?: number;
  /** Drawn over the scroll at its own place (an absolutely placed control: the skip). */
  overlay?: React.ReactNode; /** Read first by TalkBack (the skip): drawn before the scroll, so its own `zIndex` keeps it on top. */ overlayFirst?: boolean; children: React.ReactNode;
}) {
  const sink = useContext(GlassSinkContext);
  const footLaidOut = useQuietFoot(!!footer);
  const { height } = useWindowDimensions();
  // Three navigation buttons: what is pinned to the bottom rises by the bar (:192 body.nav3). With the keyboard up the frame ends
  // above it (:196 body.kbd .scr bottom) and the bar is under the keyboard.
  const insets = useContext(SystemInsetsContext);
  const keyboard = useKeyboardLift();
  const lift = keyboard > 0 ? 0 : navLift(insets?.bottom ?? 0);
  const scrollBottom = footer ? space.s24 : space.s24 + lift;
  return (
      <View testID={testID} style={{ flex: 1, paddingBottom: keyboard }} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered}>
        <EnterView testID="enter">
          {overlayFirst ? overlay : null}
          <GlassScrollView testID="entry-scroll" keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: padX, paddingBottom: scrollBottom }}>
            {/* The content fills the screen, so on a page that fits it stays as high when a part of it grows. This view is as high as the parts,
                and tells the glass of it (UI-1176). It has no style: the parts stand as they would without it, so none of them may flex. */}
            <View testID="entry-parts" onLayout={() => sink?.moved?.()}>{children}</View>
          </GlassScrollView>
          {footer ? (
            // Pinned, but never taller than 60% of the window: past that (200% text) the footer itself scrolls, so a notice is never cut off.
            <GlassScrollView testID="screen-footer" onLayout={footLaidOut} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, maxHeight: Math.round(height * FOOTER_MAX) }}
              contentContainerStyle={{ paddingHorizontal: footerInset, paddingBottom: footerBottom + lift }}>
              {footer}
            </GlassScrollView>
          ) : null}
          {overlayFirst ? null : overlay}
        </EnterView>
      </View>
  );
}
const FOOTER_MAX = 0.6;

/** A glass note (.gs.note): 16 radius, 8 and 14 padding, 14px, at least 48 high. */
export function GlassNote({ text, testID, role = 'status', children }: { text: string; testID?: string; role?: 'status' | 'alert'; children?: React.ReactNode }) {
  // A note that appears after the screen did (an error, the end note) comes in as the screen does; one that is there at the start joins it.
  return (
    <EnterBlock joins>
      <GlassPanel usage="tiles" radius={radius.note} testID={testID} style={{ minHeight: 48, paddingVertical: space.s8, paddingHorizontal: M.fieldPadX, flexDirection: 'row', alignItems: 'center', gap: M.pair }}>
        <Txt v="label" live={role === 'alert' ? 'assertive' : true} alert={role === 'alert'} style={{ flex: 1 }}>{text}</Txt>
        {children}
      </GlassPanel>
    </EnterBlock>
  );
}

/** The shared QuietButton's place in a column: centred, or at the start of the line. */
export const LINK_CENTER = { alignSelf: 'center' } as const;
export const LINK_START = { alignSelf: 'flex-start' } as const;

/** The 12 px legal link of the age screen (.link at the legal line's size): the shared QuietButton has no small size yet
 *  (requests.md, pages-entry to components), so this one line of underlined words is drawn here on Pressable48. */
export function SmallLink({ label, onPress, testID, align = 'center', accessibilityLabel }: {
  label: string; onPress: () => void; testID?: string; align?: 'center' | 'start'; accessibilityLabel?: string;
}) {
  return (
    <Pressable48 testID={testID ?? 'link'} onPress={onPress} accessibilityLabel={accessibilityLabel ?? label} scaleOnPress={false} style={{ alignSelf: align === 'center' ? 'center' : 'flex-start' }}>
      <Txt v="caption" tone={2} style={{ textDecorationLine: 'underline', textAlign: 'center' }}>{label}</Txt>
    </Pressable48>
  );
}

/** The 24 dp box of a checkbox (.cbx): radius 7, a 1.5 dp edge in text.2, a drawn check when on. */
export function CheckBox({ checked, color }: { checked: boolean; color: string }) {
  return (
    <View testID="checkbox-box" style={{ width: 24, height: 24, borderRadius: radius.checkbox, borderWidth: stroke.ring, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      {checked ? <Glyph name="check" sizeDp={16} color={color} testID="checkbox-check" /> : null}
    </View>
  );
}

/** A checkbox line: the box and its words, the whole line a 48 dp checkbox (role, state). */
export function CheckLine({ checked, onChange, disabled, testID, label, hint, children, boxFirstEdge = 0 }: {
  checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; /** Why it is off, read while it is. */ hint?: string; testID?: string; label: string; children?: React.ReactNode; boxFirstEdge?: number;
}) {
  const { c } = useUi();
  return (
    <Pressable48 testID={testID ?? 'check'} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled: !!disabled }} accessibilityHint={disabled ? hint : undefined} disabled={disabled}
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
    <Pressable48 testID={testID ?? 'select'} onPress={onPress} accessibilityLabel={`${accessibilityLabel}, ${value}`} style={[{ flex: 1 }, style]} visualStyle={{ alignSelf: 'stretch' }}>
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
    <GlassPanel usage="secondaryCta" kind="button" radius={radius.pill} testID="cta-busy" style={{ minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s24 }}>
      <Txt v="body" tone={2} live style={{ textAlign: 'center' }}>{text}</Txt>
    </GlassPanel>
  );
}

const AUTOFILL_TYPE = { 'email': 'emailAddress', 'current-password': 'password', 'new-password': 'newPassword' } as const;

/**
 * A glass text field (.gs.sel.fld): the small label over a 16px input, 64 high at least, 16 radius, a drawn `trailing` control
 * (the password eye) at the physical right. A field with `error` carries a 2dp edge in text.1 and a "!" before its hint; the
 * hint sits under the field, text.2 at 12px (margin -6 6 0). `code`: the 28px six-digit entry, centred, spaced 14.
 */
export function EntryField({ label, value, onChangeText, secure, error, hint, testID, keyboard, editable = true, maxLength, trailing, code = false, labelOverride, focusFor = null, autofill }: {
  label: string; value: string; onChangeText: (v: string) => void; secure?: boolean; error?: boolean; hint?: string; testID?: string;
  keyboard?: 'default' | 'email-address' | 'number-pad'; editable?: boolean; maxLength?: number; trailing?: React.ReactNode; code?: boolean; labelOverride?: string;
  /** The refusal this field must answer: each new one (by identity) puts the cursor here (prototype :747). */
  focusFor?: object | null;
  /** What the password manager may fill (prototype F(): email, current-password, new-password). */
  autofill?: 'email' | 'current-password' | 'new-password';
}) {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => { if (focusFor) input.current?.focus(); }, [focusFor]);
  const { c } = useUi();
  const field = (
    <TextInput ref={input} testID={testID ?? 'field'} accessibilityLabel={label} value={value} onChangeText={onChangeText} secureTextEntry={secure} editable={editable}
        maxLength={maxLength} maxFontSizeMultiplier={code ? M.codeScaleCap : undefined} keyboardType={keyboard} autoCapitalize="none" autoCorrect={false} spellCheck={false}
        textContentType={code ? 'oneTimeCode' : autofill ? AUTOFILL_TYPE[autofill] : undefined}
        autoComplete={code ? 'sms-otp' : autofill}
        importantForAutofill={autofill || code ? 'yes' : 'no'}
        placeholderTextColor={rgba(c.text3)}
        style={{ flex: code ? undefined : 1, width: code ? '100%' : undefined, minHeight: 24, padding: M.none, color: rgba(c.text1), fontSize: code ? M.codeSize : type.body, fontFamily: PEBBLE.typography.families.ui, textAlign: code ? 'center' : 'left', writingDirection: 'ltr', letterSpacing: code ? M.codeTracking : M.none, fontVariant: code ? ['tabular-nums'] : undefined }} />
  );
  return (
    <View style={{ gap: M.labelGap }}>
      <GlassPanel usage="tiles" radius={radius.note} testID={`${testID ?? 'field'}-box`}
        style={[{ minHeight: M.fieldMin, paddingVertical: space.s8, paddingHorizontal: M.fieldPadX, justifyContent: 'center', opacity: editable ? 1 : 0.45 }, error ? { borderWidth: M.errorEdge, borderColor: rgba(c.text1) } : null]}>
        <Txt v="caption" tone={2} silent>{labelOverride ?? label}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s8, direction: 'ltr' }}>
          {code ? (
            <View style={{ width: M.dashStep * M.codeDashes, alignSelf: 'center', paddingBottom: M.codePadBottom }}>
              {field}
              <View testID="code-dashes" pointerEvents="none" style={{ position: 'absolute', bottom: M.none, start: M.none, width: M.dashStep * M.codeDashes, flexDirection: 'row' }}>
                {Array.from({ length: M.codeDashes }, (_, i) => (
                  <View key={i} style={{ width: M.dashStep, alignItems: 'center' }}><View testID="code-dash" style={{ width: M.dashLen, height: M.dashH, backgroundColor: rgba(c.hairline) }} /></View>
                ))}
              </View>
            </View>
          ) : field}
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
      <Glyph name={icon} sizeDp={18} color={rgba(c.text2)} />
    </View>
  );
}

/** A group card (.grp.gs): glass, 21 radius, rows under hairlines. */
export function GroupCard({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return <GlassPanel usage="tiles" radius={radius.group} testID={testID}>{children}</GlassPanel>;
}

/** A row of a group (.row): at least 52 high, 12 and 17 padding, a hairline above every row but the first. `stacks`: from 130%
 *  text its parts stand one under the other, and a pill in it is as wide as the row (.fsL .row:has(.gtile) :209). */
export function GroupRow({ children, first = false, testID, stacks = false }: { children: React.ReactNode; first?: boolean; testID?: string; stacks?: boolean }) {
  const { c } = useUi();
  const stacked = usePG().fontScale >= LARGE_TEXT && stacks;
  return (
    <View testID={testID} style={{ minHeight: M.rowMin, paddingVertical: space.s12, paddingHorizontal: M.rowPadX, flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', justifyContent: 'space-between', gap: space.s12, borderTopWidth: first ? M.none : stroke.hairline, borderColor: rgba(c.hairline) }}>
      <WidePill.Provider value={stacked}>{children}</WidePill.Provider>
    </View>
  );
}
