// Button (F10 group D): the three untinted variants. Only CommitCTA is tinted (R3; DEC-174).
//
//   · ink: a text.primary fill with the label in text.onInk (P1 A.1 item 10, Continue).
//   · secondary: no fill, a button.keyline keyline in its colour token, the label in text.primary (P1 A.4 item 6, Close).
//   · text: no fill and no keyline, the label in text.primary (P10 §1 item 1, Skip).
//   ink and secondary are as wide as their column, at least cta.height tall at cta.radius (radius.pill, one CTA radius,
//   UI-337), their label ui.cta and centred. text is its label's own width, at least target.min each way, in ui.label
//   (weight 500, the designer's ruling 6.1), so an action never reads as one more line of body text. Its height is
//   target.min by default, or cta.height under height 'cta' (an error page's Close beside Try again, ruling 4).
//   · Heights are minimums and the label is never capped (R6, QA-013): font 2.0 grows the button.
//   · No disabled state (R9) and no spinner (R5). busy (a latch the page holds) ignores presses and tells TalkBack, and
//     nothing looks different.
//   · A press scales it to cta.pressScale over motion.press, with no colour change; not at the still tier and not while
//     busy. Release always returns the scale to 1 (at once at the still tier), so a press that began before the tier went
//     still or before the latch never leaves it shrunk (UI-430). No haptic: haptics.press is empty in Abyss (P1 §5).
//   · Keyboard or D-pad focus draws the focus ring around its shape. It mirrors with the page.
//   · The text variant takes align (UI-new3, UI-new4): at start (the default) it sits at its column's start and so does its
//     label, on the column's text edge; at center it and its label are centred (ErrorState's Close). A parent's
//     alignItems cannot do it: the button sets its own alignSelf. ink and secondary fill their column and ignore it.
//   · Its label and hint are the caller's.

import React, { useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';
import { FocusRing, useFocused } from './FocusRing.tsx';

export type ButtonVariant = 'ink' | 'secondary' | 'text';
/** The text variant's minimum height: target.min (48), or cta.height (56) beside a CTA (ruling 4). */
export type ButtonHeight = 'target' | 'cta';
/** Where the text variant sits in its column, with its label: at the start (default) or centred (UI-new3). */
export type ButtonAlign = 'start' | 'center';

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
  /** The text variant's height (default 'target'); ink and secondary are always cta.height. */
  readonly height?: ButtonHeight;
  /** The text variant's place in its column (default 'start'); ink and secondary ignore it. */
  readonly align?: ButtonAlign;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

export function Button({ label, variant, script, onPress, tier, busy = false, height = 'target', align = 'start', accessibilityHint, testID = 'button' }: ButtonProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue: number, duration: number) => {
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };
  const pressIn = () => {
    if (busy || tier === 'still') return;
    to(direction.cta.pressScale, base.motion.press.duration);
  };
  const pressOut = () => to(1, tier === 'still' ? 0 : base.motion.press.duration);

  const filled = variant !== 'text';
  const shape = filled
    ? {
      minHeight: base.cta.height,
      borderRadius: base.cta.radius,
      paddingHorizontal: base.spacing['7'],
      paddingVertical: base.spacing['5'],
      ...(variant === 'ink' ? { backgroundColor: color.text.primary.hex } : { borderWidth: direction.button.keyline, borderColor: color.button.keyline.hex }),
    }
    : { minHeight: height === 'cta' ? base.cta.height : base.target.min, minWidth: base.target.min, borderRadius: direction.radius.xs };
  const label$ = textStyle(tokens, filled ? 'cta' : 'label', script, variant === 'ink' ? 'onInk' : 'primary');
  const centred = filled || align === 'center';

  return (
    <Animated.View testID={`${testID}.box`} style={[filled ? styles.wide : align === 'center' ? styles.middle : styles.own, { transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        onPress={() => {
          if (!busy) onPress();
        }}
        onPressIn={pressIn}
        onPressOut={pressOut}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={busy ? { busy: true } : undefined}
        style={[filled ? styles.wide : styles.own, centred ? styles.centre : styles.start, shape]}
      >
        <Text testID={`${testID}.label`} style={[centred ? styles.label : textAlignStyles.start, label$]}>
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
  middle: { alignSelf: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  start: { alignItems: 'flex-start', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
