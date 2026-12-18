// The three buttons: the one primary (ivory), the glass secondary pill, the quiet text button (DEC-218, R-02).
import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { glassLook } from './glassStyle';
import { BORDER_DP, CTA_MIN_HEIGHT_DP, PILL, VISUAL_PAD_Y, WEIGHT_MEDIUM, WEIGHT_STRONG } from './metrics';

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

type ButtonBase = { label: string; onPress: () => void; testID?: string; accessibilityHint?: string };

export type PrimaryButtonProps = ButtonBase & {
  /** The text while the action is under way: "text with an ellipsis, no spinner". Default: the label and an ellipsis. */
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, busy = false, busyLabel, disabled = false, testID = 'primaryButton', accessibilityHint }: PrimaryButtonProps) {
  const held = usePrimarySlot();
  const env = usePG();
  const { t } = env;
  const p = t.primary;
  const shown = busy ? (busyLabel ?? `${label}\u2026`) : label;
  const look = disabled
    ? { backgroundColor: rgbaString(p.disabled.fill), borderColor: rgbaString(p.disabled.border), borderStyle: 'dashed' as const, borderWidth: BORDER_DP }
    : { backgroundColor: rgbaString(p.fill), ...shadowOf(p.shadow) };
  if (!held) return <SecondaryButton label={label} onPress={onPress} testID={testID} accessibilityHint={accessibilityHint} />;
  return (
    <Pressable48
      testID={testID}
      onPress={busy || disabled ? undefined : onPress}
      accessibilityLabel={shown}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy }}
      disabled={disabled}
      style={styles.stretch}
      visualStyle={[styles.primary, look]}
    >
      <PGText step="body" weight={WEIGHT_STRONG} color={rgbaString(disabled ? p.disabled.text : p.text)}>{shown}</PGText>
    </Pressable48>
  );
}

export type SecondaryButtonProps = ButtonBase & { disabled?: boolean };

/** A glass pill: 40dp drawn inside the 48dp view (OPEN-6). */
export function SecondaryButton({ label, onPress, testID = 'secondaryButton', disabled, accessibilityHint }: SecondaryButtonProps) {
  const env = usePG();
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityHint={accessibilityHint} disabled={disabled} visualStyle={[styles.secondary, glassLook(env, PILL, 'button')]}>
      <PGText step="label" tone={1} weight={WEIGHT_MEDIUM}>{label}</PGText>
    </Pressable48>
  );
}

export type QuietButtonProps = ButtonBase;

export function QuietButton({ label, onPress, testID = 'quietButton', accessibilityHint }: QuietButtonProps) {
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityHint={accessibilityHint} visualStyle={styles.quiet}>
      <PGText step="label" tone={2}>{label}</PGText>
    </Pressable48>
  );
}

/** The contract's shadow object as React Native shadow props. */
function shadowOf(s: { color: { hex: string; alpha?: number }; offsetX: number; offsetY: number; blur: number }) {
  return {
    shadowColor: s.color.hex,
    shadowOpacity: s.color.alpha ?? 1,
    shadowOffset: { width: s.offsetX, height: s.offsetY },
    shadowRadius: s.blur / 2,
    elevation: Math.round(s.blur / 4),
  };
}

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  primary: { minHeight: Math.max(CTA_MIN_HEIGHT_DP, PEBBLE.components.primaryButton.heightMinDp), paddingVertical: VISUAL_PAD_Y, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
  secondary: { minHeight: PEBBLE.components.secondaryButton.visualHeightDp, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp },
  quiet: { alignItems: 'center', justifyContent: 'center' },
});
