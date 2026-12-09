// Checkbox (F10, the legal group; P1 A.1 item 9, P11 S.1 item 4): a box and its label as one row and one target.
//
//   · The row: at least target.min tall, as wide as its column; the checkbox role with its checked state, named by its
//     label. The box at the start, spacing 4 (12), the label at flex 1 in ui.body, text.primary: at every font scale the
//     label wraps beside the box, never under it, and the box is never pushed to another line.
//   · The box is centred on the label's first line as the platform lays that line out (FirstLineSlot's ui.body strut,
//     D352-1), never by token × font scale, which Android 14 and later do not draw.
//   · The box: icon.m with an input.field.keyline keyline in input.keyline, radius.xs, input.fill. Checked: a text.primary
//     fill over the keyline with the check glyph (icon.s) in text.onInk, faded in and out over motion.press, instant at
//     the still tier. checkbox.* tokens are owed by LB (P1 §8); until then the box reads the tokens P1 A.1 names.
//   · Controlled: it never ticks itself, so it is never pre-ticked; a press asks the page for the other state. busy (P11's
//     latch) ignores toggles and tells TalkBack, with nothing disabled and nothing looking different (R9).
//   · Ink only, never tinted: a legal surface. No haptic (haptics.consent is empty in Abyss).
//   · The label is the caller's string, drawn verbatim and never capped (P1 A.5: it is in the consent hash).
//   · Keyboard or D-pad focus draws the focus ring around the whole row. It mirrors with the page.
//   · ref reaches the pressable target's host view, so a page can chain nextFocusForward through it.

import React, { type Ref, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { FirstLineSlot } from '../LineStrut/LineStrut.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface CheckboxProps {
  readonly checked: boolean;
  /** Asked with the state a press requests; the page decides. */
  readonly onChange: (next: boolean) => void;
  /** The label, resolved by the caller; it is also the checkbox's accessible name. */
  readonly label: string;
  readonly script: TextScript;
  /** The motion tier (useMotionPolicy): the still tier is reduced motion. */
  readonly tier: MotionTier;
  /** P11's latch: toggles ignored, TalkBack hears busy, nothing looks different. */
  readonly busy?: boolean;
  /** The pressable target's host view (a page's nextFocusForward chain). */
  readonly ref?: Ref<React.ComponentRef<typeof View>>;
  readonly testID?: string;
}

export function Checkbox({ checked, onChange, label, script, tier, busy = false, ref, testID = 'checkbox' }: CheckboxProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();

  const opacity = useSharedValue(checked ? 1 : 0);
  const shown = useRef(checked);
  useEffect(() => {
    if (shown.current === checked) return;
    shown.current = checked;
    const press = base.motion.press;
    const [x1, y1, x2, y2] = press.easing;
    opacity.value = withTiming(checked ? 1 : 0, { duration: tier === 'still' ? 0 : press.duration, easing: Easing.bezier(x1, y1, x2, y2) });
  }, [checked, tier, base, opacity]);
  const tick = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const box = base.icon.m;
  const keyline = direction.input.field.keyline;
  const radius = direction.radius.xs;
  const body = textStyle(tokens, 'body', script, 'primary');

  return (
    <Pressable
      ref={ref}
      testID={testID}
      onPress={() => {
        if (!busy) onChange(!checked);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={busy ? { checked, busy: true } : { checked }}
      style={[styles.target, { minHeight: base.target.min }]}
    >
      <View testID={`${testID}.row`} style={styles.row}>
        <FirstLineSlot role="body" script={script} testID={`${testID}.boxLine`}>
        <View
          testID={`${testID}.box`}
          style={{
            width: box,
            height: box,
            borderWidth: keyline,
            borderColor: color.input.keyline.hex,
            borderRadius: radius,
            backgroundColor: color.input.fill.hex,
          }}
        >
          <Animated.View
            testID={`${testID}.tick`}
            style={[styles.tick, { top: -keyline, bottom: -keyline, left: -keyline, right: -keyline, borderRadius: radius, backgroundColor: color.text.primary.hex }, tick]}
          >
            <Icon name="check" size="s" tone="onInk" testID={`${testID}.tick.check`} />
          </Animated.View>
        </View>
        </FirstLineSlot>
        <Text testID={`${testID}.label`} style={[textAlignStyles.start, styles.label, { marginStart: base.spacing['4'] }, body]}>
          {label}
        </Text>
      </View>
      <FocusRing visible={focused} radius={radius} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { alignSelf: 'stretch', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  tick: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1 },
});
