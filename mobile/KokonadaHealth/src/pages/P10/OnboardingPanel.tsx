// OnboardingPanel (P10 spec §1 item 3, §3 "Step change"; charter §5 "Components"): the step line, in voice.m, centred,
// text.primary. It changes in place: a step change crossfades it over motion.respond (fadeReduced at the still tier),
// on the native driver, while the plate stays put.
//
//   · The step lines are R (T11; step 3 truth-gated at M4, DAN-135): while a line is held it is a voice-role strut, the
//     budget's line count (2 at 1.0, 4 at 2.0, spec §6) of zero-width lines in the voice role's own style, so the line's
//     place never collapses and the plate's centre never moves when the words land (ruling 6b). ReservedSlot's heldCopy
//     reserves ui roles only, so the strut is the page's own, set exactly as LineStrut sets one.
//   · The reservation is the same on every step: the tallest of the three lines, at least 2 (ruling 6b). The text, once
//     approved, is drawn over the strut and never capped (QA-013).

import React, { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { VoiceText } from '../../design/v2/components/VoiceText/VoiceText.tsx';
import type { TextScript } from '../../design/v2/components/Text/Text.tsx';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import type { OnboardingStep } from './onboardingModel.ts';

/** The step line's budget in voice.m lines (spec §6): 2 at 1.0, 4 at 2.0. */
export const STEP_LINES = 2;
export const STEP_LINES_2X = 4;

/** The held line count at font scale s, rounded up between 1.0 and 2.0 (as ReservedSlot holds a budget, UI-433). */
export function stepLinesAt(scale: number): number {
  if (!(scale > 1)) return STEP_LINES;
  if (scale >= 2) return STEP_LINES_2X;
  return Math.ceil(STEP_LINES + (STEP_LINES_2X - STEP_LINES) * (scale - 1) - 1e-9);
}

export interface OnboardingPanelProps {
  readonly step: OnboardingStep;
  /** The step's approved line, or null while it is held. */
  readonly line: string | null;
  readonly script: TextScript;
  readonly tier: MotionTier;
}

export function OnboardingPanel({ step, line, script, tier }: OnboardingPanelProps) {
  const { base } = useTokens();
  const { fontScale } = useWindowDimensions();
  const [opacity] = useState(() => new Animated.Value(1));
  const shown = useRef(step);
  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true }).start();
  }, [step, tier, base.motion, opacity]);

  const strut = Array.from({ length: stepLinesAt(fontScale) }, () => '\u200B').join('\n');
  const held = line === null || line.trim() === '';
  return (
    <Animated.View
      testID="hero.voiceLine"
      accessible={!held}
      accessibilityLabel={held ? undefined : line}
      importantForAccessibility={held ? 'no-hide-descendants' : 'yes'}
      accessibilityElementsHidden={held}
      style={[styles.root, { opacity }]}
    >
      <View testID={held ? 'hero.voiceLine.held' : 'hero.voiceLine.strut'} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <VoiceText script={script} testID="hero.voiceLine.strutText">{strut}</VoiceText>
      </View>
      {held ? null : (
        <View style={styles.over}>
          <VoiceText script={script} testID="hero.voiceLine.text">{line}</VoiceText>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
});
