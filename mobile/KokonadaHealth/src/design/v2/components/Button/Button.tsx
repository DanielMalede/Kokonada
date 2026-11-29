// Button (F10 group D): the three untinted variants. Only CommitCTA is tinted (R3; DEC-174).
//
//   · ink: a text.primary fill with the label in text.onInk (P1 A.1 item 10, Continue).
//   · secondary: no fill, a button.keyline keyline in its colour token, the label in text.primary (P1 A.4 item 6, Close).
//   · text: no fill and no keyline, the label in text.primary (P10 §1 item 1, Skip).
//   ink and secondary are as wide as their column, at least cta.height tall at cta.radius (radius.pill, one CTA radius,
//   UI-337), their label ui.cta and centred. text is its label's own width, at least target.min each way, in ui.body.
//   · Heights are minimums and the label is never capped (R6, QA-013): font 2.0 grows the button.
//   · No disabled state (R9) and no spinner (R5). busy (a latch the page holds) ignores presses and tells TalkBack, and
//     nothing looks different.
//   · A press scales it to cta.pressScale over motion.press, with no colour change, and not at all at the still tier.
//     No haptic: haptics.press is empty in Abyss (P1 §5).
//   · Keyboard or D-pad focus draws the focus ring around its shape. It mirrors with the page.
//   · Its label and hint are the caller's.

import React, { useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';
import { FocusRing, useFocused } from './FocusRing.tsx';

export type ButtonVariant = 'ink' | 'secondary' | 'text';

export interface ButtonProps {
  readonly label: string;
  readonly variant: ButtonVariant;
  /** The script the label is set in, for its metrics (as CommitCTA, UI-341). */
  readonly script: TextScript;
  readonly onPress: () => void;
  /** The motion tier (useMotionPolicy): the still tier is reduced motion. */
  readonly tier: MotionTier;
  /** The page's latch: presses ignored, TalkBack hears busy, nothing looks different. */
  readonly busy?: boolean;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

export function Button({ label, variant, script, onPress, tier, busy = false, accessibilityHint, testID = 'button' }: ButtonProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (toValue: number) => {
    if (tier === 'still') return;
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration: base.motion.press.duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };

  const filled = variant !== 'text';
  const shape = filled
    ? {
      minHeight: base.cta.height,
      borderRadius: base.cta.radius,
      paddingHorizontal: base.spacing['7'],
      paddingVertical: base.spacing['5'],
      ...(variant === 'ink' ? { backgroundColor: color.text.primary.hex } : { borderWidth: direction.button.keyline, borderColor: color.button.keyline.hex }),
    }
    : { minHeight: base.target.min, minWidth: base.target.min, borderRadius: direction.radius.xs };
  const label$ = textStyle(tokens, filled ? 'cta' : 'body', script, variant === 'ink' ? 'onInk' : 'primary');

  return (
    <Animated.View style={[filled ? styles.wide : styles.own, { transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        onPress={() => {
          if (!busy) onPress();
        }}
        onPressIn={() => press(direction.cta.pressScale)}
        onPressOut={() => press(1)}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={busy ? { busy: true } : undefined}
        style={[filled ? styles.wide : styles.own, styles.centre, shape]}
      >
        <Text testID={`${testID}.label`} style={[styles.label, label$]}>
          {label}
        </Text>
        <FocusRing visible={focused} radius={shape.borderRadius} testID={`${testID}.focusRing`} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wide: { alignSelf: 'stretch' },
  own: { alignSelf: 'flex-start' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
