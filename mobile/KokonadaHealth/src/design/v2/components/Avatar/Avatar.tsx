// Avatar (F10 group A; P1 §2, §3 profilePending / profileReady / profileNoLetter, §4, §6; charter §3): the door to the
// profile, at the end of the root TopBar.
//
//   · A target of avatar.target (48) around a disc of avatar.size (36): avatar.fill inside an avatar.ringWidth line.control
//     ring. The button role, named by the caller's label (shell.nav.you, "Your profile"). Fixed at every font scale.
//   · No letter (the profile pending, or a name with no usable letter): the person glyph at icon.s in text.secondary.
//   · A letter: the monogram the page computed from profile.displayName only (system/monogram.ts, RA-23), in ui.label at
//     its weight, text.primary, with no font scaling, and decorative: the label names the button. It fades in over
//     motion.respond, or motion.fadeReduced at the still tier (P1 §4), on the native driver.
//   · Never a photo: it takes no address and draws no Image, so avatarUrl has no way in (charter §3, RA-125).
//   · Keyboard or D-pad focus draws a round focus ring around the target. No haptic (P1 §5).

import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface AvatarProps {
  /** The monogram (one grapheme, monogram.ts), or null for the person glyph. */
  readonly letter: string | null;
  /** The accessible name, resolved by the caller (shell.nav.you). */
  readonly label: string;
  readonly onPress: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID?: string;
}

export function Avatar({ letter, label, onPress, script, tier, testID = 'avatar' }: AvatarProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [opacity] = useState(() => new Animated.Value(0));
  const ready = letter !== null && letter !== '';
  useEffect(() => {
    if (!ready) {
      opacity.setValue(0);
      return;
    }
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    Animated.timing(opacity, { toValue: 1, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true }).start();
  }, [ready, tier, base.motion, opacity]);

  const size = base.avatar.size;
  const target = base.avatar.target;
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.centre, { width: target, height: target }]}
    >
      <View
        testID={`${testID}.disc`}
        style={[styles.centre, { width: size, height: size, borderRadius: size / 2, backgroundColor: color.avatar.fill.hex, borderWidth: direction.avatar.ringWidth, borderColor: color.line.control.hex }]}
      >
        {ready ? (
          <Animated.View style={{ opacity }}>
            <Text
              testID={`${testID}.monogram`}
              allowFontScaling={false}
              accessible={false}
              importantForAccessibility="no"
              style={[textAlignStyles.center, textStyle(tokens, 'label', script, 'primary')]}
            >
              {letter}
            </Text>
          </Animated.View>
        ) : (
          <Icon name="person" size="s" tone="secondary" testID={`${testID}.glyph`} />
        )}
      </View>
      <FocusRing visible={focused} radius={target / 2} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
});
