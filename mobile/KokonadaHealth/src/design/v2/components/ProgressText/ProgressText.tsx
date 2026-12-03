// ProgressText (F10 group E): the words that stand for a wait, never a spinner (R5).
//
//   · From mount its line is reserved: the words are laid out at opacity 0 and hidden from TalkBack, so nothing jumps
//     when they show (the designer's UI-432). For feedback.progressDelay a quick answer draws and says nothing (P1 §1
//     boot.ending; P11 busy: after 400 ms, never before). The page mounts it when the wait starts and unmounts it when it
//     ends.
//   · Then the caller's words in ui.body, text.secondary, faded in over motion.respond, or motion.fadeReduced at the still
//     tier (P1 §4), and spoken politely once through the Announcer; new words while shown are shown and spoken once.
//   · inline (the designer's 1k): no delay, no fade and no announcement. Its host (ConnectionBanner) fades in with the
//     words and the page's Announcer speaks the transition, so the wait is said once and the box never shows empty.
//   · Centred by default (boot.ending), or at the start (P11's status slot, the banner). Never capped (R6).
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
  /** Inside a host that fades in and is spoken by the page: no delay, no fade, no announcement (1k). */
  readonly inline?: boolean;
  readonly testID?: string;
}

export function ProgressText({ label, script, tier, align = 'center', inline = false, testID = 'progressText' }: ProgressTextProps) {
  const tokens = useTokens();
  const { motion, feedback } = tokens.base;
  const [shown, setShown] = useState(inline);
  useEffect(() => {
    if (inline) return;
    const handle = setTimeout(() => setShown(true), feedback.progressDelay);
    return () => clearTimeout(handle);
  }, [inline, feedback.progressDelay]);

  // inline is read on every render, not only at mount: a caller that turns it on mid-delay shows its words at once
  // (#334's RA-5).
  const visible = inline || shown;
  const opacity = useSharedValue(inline ? 1 : 0);
  useEffect(() => {
    if (inline) {
      opacity.value = 1;
      return;
    }
    if (!shown) return;
    const fade = tier === 'still' ? motion.fadeReduced : motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    opacity.value = withTiming(1, { duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2) });
  }, [shown, inline, tier, motion, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      testID={`${testID}.fade`}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[styles.self, fade]}
    >
      <Text testID={testID} style={[align === 'center' ? textAlignStyles.center : textAlignStyles.start, textStyle(tokens, 'body', script, 'secondary')]}>
        {label}
      </Text>
      {visible && !inline && <Announcer message={label} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  self: { alignSelf: 'stretch' },
});
