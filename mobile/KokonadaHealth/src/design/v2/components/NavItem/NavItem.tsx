// NavItem (F10 group A; P1 §2 Nav, §4, §6): one tab of the bare nav (NavBar holds three).
//
//   · A column a third of the bar wide (flex 1) and at least nav.height (64) tall: the icon at nav.iconSize (24), 4, the
//     label in ui.nav, then a dot zone of 8. Heights are minimums (R6): at font 2.0 the label wraps and the item grows.
//   · Active: the label at the nav role's active weight in nav.activeLabel, the icon in nav.activeLabel, and a dot of
//     nav.active.dot.size in nav.activeFill, nav.active.dot.offset below the label. Inactive: the role's own weight in
//     nav.inactive, and no dot. The weight and the dot carry the state, never the ink alone (R8). Never tinted.
//   · The tab role with its selected state, named by its label (NavBar is the tablist).
//   · Becoming active: the weight switches at once and the dot fades in over motion.respond, on the native driver; at the
//     still tier the dot is there at once (P1 §4). No haptic (haptics.nav is empty in Abyss).
//   · Keyboard or D-pad focus draws the focus ring. Its icon and label are the caller's.

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon, type IconName } from '../Icon/Icon.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface NavItemProps {
  readonly icon: IconName;
  /** The tab's name, resolved by the caller (shell.nav.session, .body, .archive). */
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID?: string;
}

export function NavItem({ icon, label, selected, onPress, script, tier, testID = 'navItem' }: NavItemProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [dotOpacity] = useState(() => new Animated.Value(selected ? 1 : 0));
  const was = useRef(selected);
  useEffect(() => {
    const became = selected && !was.current;
    was.current = selected;
    if (!selected) {
      dotOpacity.setValue(0);
      return;
    }
    if (!became) return;
    if (tier === 'still') {
      dotOpacity.setValue(1);
      return;
    }
    const [x1, y1, x2, y2] = base.motion.respond.easing;
    dotOpacity.setValue(0);
    Animated.timing(dotOpacity, { toValue: 1, duration: base.motion.respond.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true }).start();
  }, [selected, tier, base.motion, dotOpacity]);

  const ink = selected ? color.nav.activeLabel : color.nav.inactive;
  const dot = direction.nav.active.dot;
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.item, { minHeight: base.nav.height }]}
    >
      <Icon name={icon} size="m" color={ink} testID={`${testID}.icon`} />
      <Text testID={`${testID}.label`} style={[textAlignStyles.center, textStyle(tokens, 'nav', script, 'primary', selected ? 'active' : 'regular'), { color: ink.hex, marginTop: base.spacing['2'] }]}>
        {label}
      </Text>
      <View testID={`${testID}.dotZone`} style={[styles.dotZone, { height: base.spacing['3'] }]}>
        {selected && (
          <Animated.View
            testID={`${testID}.dot`}
            style={{ width: dot.size, height: dot.size, borderRadius: dot.size / 2, marginTop: dot.offset, backgroundColor: color.nav.activeFill.hex, opacity: dotOpacity }}
          />
        )}
      </View>
      <FocusRing visible={focused} radius={direction.radius.xs} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dotZone: { alignItems: 'center' },
});
