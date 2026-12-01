// ProgressText (F10 group E): the words that stand for a wait, never a spinner (R5).
//
//   · Nothing for feedback.progressDelay after it mounts, so a quick answer draws and says nothing (P1 §1 boot.ending;
//     P11 busy: after 400 ms, never before). The page mounts it when the wait starts and unmounts it when it ends.
//   · Then the caller's words in ui.body, text.secondary, faded in over motion.respond, or motion.fadeReduced at the still
//     tier (P1 §4), and spoken politely once through the Announcer; new words while shown are shown and spoken once.
//   · Centred by default (boot.ending), or at the start (the banner, P11's status slot). Never capped (R6).
//   · Never the alert role or a live region; its words are the caller's.

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { Announcer } from '../Announcer/Announcer.tsx';
import { textAlignStyles, textStyle, type TextAlign, type TextScript } from '../Text/Text.tsx';

export interface ProgressTextProps {
  readonly label: string;
  readonly script: TextScript;
  /** The motion tier (useMotionPolicy): the still tier is reduced motion. */
  readonly tier: MotionTier;
  readonly align?: TextAlign;
  readonly testID?: string;
}

export function ProgressText({ label, script, tier, align = 'center', testID = 'progressText' }: ProgressTextProps) {
  const tokens = useTokens();
  const { motion, feedback } = tokens.base;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const handle = setTimeout(() => setShown(true), feedback.progressDelay);
    return () => clearTimeout(handle);
  }, [feedback.progressDelay]);

  const opacity = useSharedValue(0);
  useEffect(() => {
    if (!shown) return;
    const fade = tier === 'still' ? motion.fadeReduced : motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    opacity.value = withTiming(1, { duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2) });
  }, [shown, tier, motion, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!shown) return null;
  return (
    <Animated.View testID={`${testID}.fade`} style={[styles.self, fade]}>
      <Text testID={testID} style={[align === 'center' ? textAlignStyles.center : textAlignStyles.start, textStyle(tokens, 'body', script, 'secondary')]}>
        {label}
      </Text>
      <Announcer message={label} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  self: { alignSelf: 'stretch' },
});
