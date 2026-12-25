// The three buttons: the one primary (ivory), the glass secondary pill, the quiet text button (DEC-218, R-02).
import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { PGGlyph, type GlyphName } from './PGGlyph';
import { BORDER_DP, CTA_DP, CTA_MIN_HEIGHT_DP, HIT_DP, OFF_OPACITY, PILL, VISUAL_PAD_Y, WEIGHT_MEDIUM, WEIGHT_STRONG } from './metrics';

// One primary button per screen. A screen (or sheet) wraps its content in a PrimaryScope; a second PrimaryButton mounted in
// the same scope is refused: in development it throws, in a release it is drawn as a glass secondary so a layout bug
// never puts two ivory buttons on a screen or takes the app down. The count is of mounted buttons: one that unmounts
// frees its slot.
const ScopeCtx = createContext<{ claim(): (() => void) | null } | null>(null);

export function PrimaryScope({ children }: { children?: React.ReactNode }) {
  const count = useRef(0);
  const api = useRef({
    claim() {
      if (count.current >= 1) {
        if (__DEV__) throw new Error('one primary button per screen: a second PrimaryButton was mounted in the same PrimaryScope');
        return null;
      }
      count.current += 1;
      return () => { count.current -= 1; };
    },
  }).current;
  return <ScopeCtx.Provider value={api}>{children}</ScopeCtx.Provider>;
}

/** True while this button holds the screen's one primary slot (a button outside any scope always does). */
function usePrimarySlot(): boolean {
  const scope = useContext(ScopeCtx);
  const [held, setHeld] = useState(true);
  useLayoutEffect(() => {
    if (!scope) return undefined;
    const release = scope.claim();
    setHeld(release !== null);
    return release ?? undefined;
  }, [scope]);
  return held;
}

type ButtonBase = { label: string; onPress: () => void; testID?: string; accessibilityHint?: string; /** Read instead of the label. */ accessibilityLabel?: string };

export type PrimaryButtonProps = ButtonBase & {
  /** The text while the action is under way: "text with an ellipsis, no spinner". Default: the label and an ellipsis. The button is
   *  then plain glass (.cta.gs.t2 :484): the ivory says "press here", and there is nothing to press. */
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  /** pill: the ivory 40dp pill at the end of a row (.pill.gs.solid), as wide as its words, 14/600. */
  size?: 'cta' | 'pill';
};

export function PrimaryButton({ label, onPress, busy = false, busyLabel, disabled = false, testID = 'primaryButton', accessibilityHint, accessibilityLabel, size = 'cta' }: PrimaryButtonProps) {
  const held = usePrimarySlot();
  const env = usePG();
  const { t } = env;
  const p = t.primary;
  const shown = busy ? (busyLabel ?? `${label}\u2026`) : label;
  const look = busy ? null : disabled
    ? { backgroundColor: rgbaString(p.disabled.fill), borderColor: rgbaString(p.disabled.border), borderStyle: 'dashed' as const, borderWidth: BORDER_DP }
    : { backgroundColor: rgbaString(p.fill), ...shadowOf(p.shadow) };
  const pill = size === 'pill';
  if (!held) return <SecondaryButton size={size} label={label} onPress={onPress} testID={testID} accessibilityHint={accessibilityHint} accessibilityLabel={accessibilityLabel} />;
  return (
    <Pressable48
      testID={testID}
      onPress={busy || disabled ? undefined : onPress}
      accessibilityLabel={busy ? shown : accessibilityLabel ?? shown}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      scaleOnPress={!busy}
      glassRadius={busy ? PILL : undefined}
      visualTestID={`${testID}.visual`}
      style={pill ? null : styles.primaryHit}
      visualStyle={[pill ? [styles.secondary, styles.round] : styles.primary, look]}
    >
      {busy
        ? <PGText step={pill ? 'label' : 'body'} tone={2} weight={WEIGHT_MEDIUM} style={styles.centred}>{shown}</PGText>
        : <PGText step={pill ? 'label' : 'body'} weight={WEIGHT_STRONG} color={rgbaString(disabled ? p.disabled.text : p.text)}>{shown}</PGText>}
    </Pressable48>
  );
}

/** Provided by a row that put its end part on a line of its own (large text): a pill there is as wide as the row and 48 high (:209). */
export const WidePill = createContext(false);

export type SecondaryButtonProps = ButtonBase & {
  disabled?: boolean;
  /** pill: 40dp, 14/500, as wide as its label asks (.pill). cta: 50dp, 16/500, the width it is given (.cta.gs), for a sheet's or a screen's action.
   *  small: the cta inside a card, 48dp and 14/500 (:577, :604, :608, :1028). */
  size?: 'pill' | 'cta' | 'small';
  /** A cta whose words are the pill's 14 (the e-mail pair of the sign-in screen, :473 font-size:14px). */
  compact?: boolean;
  icon?: GlyphName;
  /** The label in capitals at 12/600 (OPEN SPOTIFY :537). */
  caps?: boolean;
  /** A quieter part after the label of a cta, 14 at text.2 (:1267). It is read after the label. */
  second?: string;
  /** The label's text level; the prototype's session pills are at 2. */
  tone?: 1 | 2;
  /** One of the answers to a question, not chosen yet (FITC :1400). */
  radio?: boolean;
  /** The 48dp view's own style (a flex, an alignment). */
  style?: StyleProp<ViewStyle>;
};

/** The glass button. The 40dp pill is drawn inside the 48dp view (OPEN-6). */
export function SecondaryButton({ label, onPress, testID = 'secondaryButton', disabled, accessibilityHint, accessibilityLabel, size = 'pill', icon, caps = false, second, tone = 1, style, compact = false, radio = false }: SecondaryButtonProps) {
  const small = size === 'small';
  const cta = size === 'cta' || small;
  const wide = useContext(WidePill);
  const name = accessibilityLabel ?? (second ? `${label} ${second}` : label);
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={name} accessibilityHint={accessibilityHint} accessibilityRole={radio ? 'radio' : 'button'} accessibilityState={radio ? { checked: false, disabled: !!disabled } : { disabled: !!disabled }} disabled={disabled}
      style={[cta ? styles.stretch : null, style]} glassRadius={PILL} visualTestID={`${testID}.visual`} visualStyle={[cta ? styles.cta : styles.secondary, small ? styles.small : null, wide && !cta ? styles.wide : null, disabled ? styles.off : null]}>
      {icon ? <PGGlyph name={icon} sizeDp={BUTTON_GLYPH_DP} tone={tone} /> : null}
      <PGText step={caps ? 'caption' : cta && !compact && !small ? 'body' : 'label'} caps={caps} tone={tone} weight={caps ? WEIGHT_STRONG : WEIGHT_MEDIUM} style={[styles.centred, caps ? styles.caps : null]}>{label}</PGText>
      {second ? <PGText step="label" tone={2} weight={WEIGHT_MEDIUM} style={styles.centred}>{second}</PGText> : null}
    </Pressable48>
  );
}

export type QuietButtonProps = ButtonBase & { disabled?: boolean; style?: StyleProp<ViewStyle>; /** .link (:56): the same words with a line under them. */ underline?: boolean };

export function QuietButton({ label, onPress, testID = 'quietButton', accessibilityHint, accessibilityLabel, disabled, style, underline }: QuietButtonProps) {
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} style={style} visualStyle={[styles.quiet, disabled ? styles.off : null]}>
      <PGText step="label" tone={2} style={underline ? styles.underline : null}>{label}</PGText>
    </Pressable48>
  );
}

/** The contract's shadow as the CSS box-shadow it was written from (Android's elevation draws a shadow of its own shape). */
function shadowOf(s: { color: { hex: string; alpha?: number }; offsetX: number; offsetY: number; blur: number }) {
  return { boxShadow: `${s.offsetX}px ${s.offsetY}px ${s.blur}px ${rgbaString(s.color)}` };
}

/** .pill gap 6 (:51), .cta gap 10 (:52), .qb padding 0 8 (:114), an icon in a button 18 (:349). */
const PILL_GAP_DP = 6;
const CTA_GAP_DP = 10;
const QUIET_PAD_X_DP = PEBBLE.spacing.scale[3];
const BUTTON_GLYPH_DP = 18;
/** .06em at 12, a little wider than a caps label that is not a button. */
const CAPS_TRACKING_DP = PEBBLE.typography.scale.caption.sizeSp['100%'] * 0.06;

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  round: { borderRadius: PILL },
  primaryHit: { alignSelf: 'stretch', minHeight: CTA_DP },
  primary: { minHeight: Math.max(CTA_MIN_HEIGHT_DP, PEBBLE.components.primaryButton.heightMinDp), paddingVertical: VISUAL_PAD_Y, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
  secondary: { minHeight: PEBBLE.components.secondaryButton.visualHeightDp, paddingVertical: VISUAL_PAD_Y, flexDirection: 'row', gap: PILL_GAP_DP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
  cta: { minHeight: CTA_DP, paddingVertical: VISUAL_PAD_Y, flexDirection: 'row', gap: CTA_GAP_DP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
  small: { minHeight: HIT_DP },
  wide: { minHeight: HIT_DP },
  quiet: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: QUIET_PAD_X_DP },
  off: { opacity: OFF_OPACITY },
  underline: { textDecorationLine: 'underline' },
  caps: { letterSpacing: CAPS_TRACKING_DP },
  centred: { textAlign: 'center', flexShrink: 1 },
});
