// Toggle (F10; P2 spec §2 Options item 4, the Live row): a labelled switch, one row and one target.
//
//   · The row: at least row.min (56), as wide as its column. The label in ui.body, text.primary, and under it the caller's
//     explanation (session.live.explain) in the meta role (ui.caption until ui.meta exists, UI-454), text.secondary, at
//     flex 1, wrapping and never capped; the switch at the end, spacing 4 (12) after the text.
//   · The switch: toggle.width × toggle.height (52 × 32), a pill. Off: no fill and a button.keyline keyline in
//     line.control, the toggle.thumb (24) thumb in line.control at the start. On: a text.primary fill and keyline, the
//     thumb in text.onInk at the end. Ink only, never tinted. The thumb travels over motion.press, at once at the still
//     tier, toward the end of the page's direction: a translateX is not mirrored by React Native, so in RTL it runs
//     negative (toggleTravel).
//   · The switch role with its checked state, named by the label. Controlled: a press asks the page for the other state,
//     never sets it. busy (a page latch) ignores presses and tells TalkBack, with nothing looking different. No haptic
//     (P2 §5). Keyboard or D-pad focus draws the focus ring around the row. The row mirrors with the page.

import React, { useEffect, useRef } from 'react';
import { I18nManager, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens, type Tokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

/** How far the thumb travels from off to on: the track's inside less the thumb and its inset on both sides; negative in RTL. */
export function toggleTravel(toggle: Tokens['base']['toggle'], keyline: number, rtl: boolean): number {
  const inset = (toggle.height - 2 * keyline - toggle.thumb) / 2;
  const travel = toggle.width - 2 * keyline - toggle.thumb - 2 * inset;
  return rtl ? -travel : travel;
}

export interface ToggleProps {
  readonly value: boolean;
  /** Asked with the state a press requests; the page decides. */
  readonly onChange: (next: boolean) => void;
  readonly label: string;
  /** The explanation under the label, resolved by the caller. */
  readonly description?: string;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly busy?: boolean;
  readonly testID?: string;
}

export function Toggle({ value, onChange, label, description, script, tier, busy = false, testID = 'toggle' }: ToggleProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const keyline = direction.button.keyline;
  const travel = toggleTravel(base.toggle, keyline, I18nManager.isRTL);
  const inset = (base.toggle.height - 2 * keyline - base.toggle.thumb) / 2;

  const x = useSharedValue(value ? travel : 0);
  const shown = useRef(value);
  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    const press = base.motion.press;
    const [x1, y1, x2, y2] = press.easing;
    x.value = withTiming(value ? travel : 0, { duration: tier === 'still' ? 0 : press.duration, easing: Easing.bezier(x1, y1, x2, y2) });
  }, [value, tier, base, travel, x]);
  const thumbMotion = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const ink = value ? color.text.primary.hex : color.line.control.hex;
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        if (!busy) onChange(!value);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={busy ? { checked: value, busy: true } : { checked: value }}
      style={[styles.row, { minHeight: base.row.min }]}
    >
      <View testID={`${testID}.text`} style={styles.text}>
        <Text testID={`${testID}.label`} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'primary')]}>
          {label}
        </Text>
        {description === undefined ? null : (
          <Text testID={`${testID}.description`} style={[textAlignStyles.start, textStyle(tokens, 'caption', script, 'secondary')]}>
            {description}
          </Text>
        )}
      </View>
      <View
        testID={`${testID}.track`}
        style={[
          styles.track,
          {
            marginStart: base.spacing['4'],
            width: base.toggle.width,
            height: base.toggle.height,
            borderRadius: base.toggle.height / 2,
            borderWidth: keyline,
            borderColor: ink,
            backgroundColor: value ? color.text.primary.hex : 'transparent',
            paddingHorizontal: inset,
          },
        ]}
      >
        <Animated.View
          testID={`${testID}.thumb`}
          style={[{ width: base.toggle.thumb, height: base.toggle.thumb, borderRadius: base.toggle.thumb / 2, backgroundColor: value ? color.text.onInk.hex : color.line.control.hex }, thumbMotion]}
        />
      </View>
      <FocusRing visible={focused} radius={direction.radius.xs} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  track: { justifyContent: 'center' },
});
