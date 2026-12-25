// The one pressable every control is built on (R-05, T-06). Its view is at least 48 by 48dp, measured on the view's own
// bounds: a small visual (the 40dp glass pill) is drawn inside it, never made reachable by hitSlop, which the contract
// does not accept as the way to reach 48. Press feedback is a 100 ms scale to 0.98 (OPEN-2); with reduced motion on, no
// animation starts. A row has a colour instead of a scale (prototype :117, :119): white at 5% over .2 s, kept without the fade
// under reduced motion. No haptic, no sound (R-06).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, type AccessibilityRole, type AccessibilityState, type StyleProp, type View, type ViewStyle } from 'react-native';
import { run } from '../motion/anim';
import { GlassPanel } from '../glass/GlassPanel';
import { noteGone, notePressed } from '../surface/layerFocus';
import { usePG } from '../theme/PGProvider';
import { rgbaString } from '../color/colour';
import { PRESS_WASH } from './paint';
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
  /** The drawn shape is a glass button of this corner: the ink canvas blurs behind it where it lies over the ink. */
  glassRadius?: number;
  /** Styles the 48dp view (alignment, a stretch to the column). Its minimum size cannot be lowered: it is applied after this. */
  style?: StyleProp<ViewStyle>;
  /** Scale on press. Default on; a row that is not a button face may turn it off. */
  scaleOnPress?: boolean;
  /** Colour the whole view while it is pressed (a row). */
  colourOnPress?: boolean;
  children?: React.ReactNode;
};

const MIN = PEBBLE.layout.touchTargetMin;

export function Pressable48(props: Pressable48Props) {
  if ('hitSlop' in props) throw new Error('hitSlop is not a way to reach 48dp: draw the control inside a 48dp Pressable');
  const { onPress, accessibilityLabel, accessibilityRole = 'button', accessibilityState, accessibilityHint, accessibilityValue, disabled, testID, visualTestID, visualStyle, glassRadius, style, scaleOnPress = true, colourOnPress = false, children } = props;
  const { motion, theme, t } = usePG();
  const [focused, setFocused] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  // A sheet or a dialog this press opens gives a screen reader back to this control when it closes.
  const node = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => { const mine = node.current; return () => noteGone(mine); }, []);
  const press = onPress ? () => { notePressed(node.current); onPress(); } : undefined;

  /** It shrank under this press: it comes back even if it stopped scaling meanwhile (a button that turned busy). */
  const shrunk = useRef(false);
  const wash = useRef(new Animated.Value(0)).current;

  const animate = (pressed: boolean) => {
    if (colourOnPress) run(wash, pressed ? 1 : 0, motion.rowPressMs, motion.press.easing);
    if ((pressed ? scaleOnPress : shrunk.current) && motion.press.durationMs > 0) {
      shrunk.current = pressed;
      run(scale, pressed ? motion.press.scale : 1, motion.press.durationMs, motion.press.easing);
    }
  };

  // A caller may ask for a taller or a wider view (the 50dp primary, Google's image), never for one under 48.
  const asked = StyleSheet.flatten(style);
  const atLeast = (dp: unknown) => (typeof dp === 'number' ? Math.max(MIN, dp) : MIN);

  return (
    <Pressable
      ref={node}
      testID={testID}
      onPress={press}
      onPressIn={() => animate(true)}
      onPressOut={() => animate(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityValue={accessibilityValue}
      accessibilityState={{ ...accessibilityState, ...(disabled ? { disabled: true } : null) }}
      style={[styles.hit, style, { minWidth: atLeast(asked?.minWidth), minHeight: atLeast(asked?.minHeight) }, focused ? [styles.focus, { outlineColor: rgbaString(t.focusRing) }] : null]}
    >
      {colourOnPress ? <Animated.View testID={testID ? `${testID}.wash` : undefined} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: wash, backgroundColor: PRESS_WASH[theme] }]} /> : null}
      {glassRadius === undefined
        ? <Animated.View testID={visualTestID} style={[visualStyle, { transform: [{ scale }] }]}>{children}</Animated.View>
        : <Animated.View style={{ transform: [{ scale }] }}><GlassPanel usage="secondaryCta" kind="button" radius={glassRadius} testID={visualTestID} style={visualStyle}>{children}</GlassPanel></Animated.View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { justifyContent: 'center' },
  // A keyboard's or a switch's focus (:35): 2dp, 2 off the view. A touch never gives a view focus, so it never shows on a press.
  focus: { outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid', borderRadius: PEBBLE.radius.focusRing },
});
