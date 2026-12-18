// The one pressable every control is built on (R-05, T-06). Its view is at least 48 by 48dp, measured on the view's own
// bounds: a small visual (the 40dp glass pill) is drawn inside it, never made reachable by hitSlop, which the contract
// does not accept as the way to reach 48. Press feedback is a 100 ms scale to 0.98 (OPEN-2); with reduced motion on, no
// animation starts. No haptic, no sound (R-06).
import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, type AccessibilityRole, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';

export type Pressable48Props = {
  onPress?: () => void;
  accessibilityLabel: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  accessibilityHint?: string;
  accessibilityValue?: { text?: string; min?: number; max?: number; now?: number };
  disabled?: boolean;
  testID?: string;
  /** testID of the drawn shape (a test measures it; the 48dp view carries testID). */
  visualTestID?: string;
  /** The drawn shape, inside the 48dp view. */
  visualStyle?: StyleProp<ViewStyle>;
  /** Styles the 48dp view (alignment, a stretch to the column). Its minimum size cannot be lowered: it is applied after this. */
  style?: StyleProp<ViewStyle>;
  /** Scale on press. Default on; a row that is not a button face may turn it off. */
  scaleOnPress?: boolean;
  children?: React.ReactNode;
};

const MIN = PEBBLE.layout.touchTargetMin;

export function Pressable48(props: Pressable48Props) {
  if ('hitSlop' in props) throw new Error('hitSlop is not a way to reach 48dp: draw the control inside a 48dp Pressable');
  const { onPress, accessibilityLabel, accessibilityRole = 'button', accessibilityState, accessibilityHint, accessibilityValue, disabled, testID, visualTestID, visualStyle, style, scaleOnPress = true, children } = props;
  const { motion } = usePG();
  const scale = useRef(new Animated.Value(1)).current;

  const animate = (toValue: number) => {
    if (!scaleOnPress || motion.press.durationMs === 0) return;
    Animated.timing(scale, { toValue, duration: motion.press.durationMs, useNativeDriver: true }).start();
  };

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => animate(motion.press.scale)}
      onPressOut={() => animate(1)}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityValue={accessibilityValue}
      accessibilityState={{ ...accessibilityState, ...(disabled ? { disabled: true } : null) }}
      style={[styles.hit, style, styles.min]}
    >
      <Animated.View testID={visualTestID} style={[visualStyle, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { justifyContent: 'center' },
  // Last, so a caller's style (a stretch, an alignment) can never take the view below 48 by 48dp.
  min: { minWidth: MIN, minHeight: MIN },
});
