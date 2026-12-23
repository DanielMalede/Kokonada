// The screen entrance (prototype :89 .enter, :93): a new screen fades in while it rises 10 dp, .45 s. With reduced motion it
// is the contract's 200 ms cross-fade and nothing moves. It runs on Reanimated, not on the native driver, because the glass
// behind a tile is drawn by the ink's Skia canvas, which can only follow a shared value: EnterMotionContext carries that value to it.
import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { GlassScrollNotifyContext } from '../glass/GlassPanel';
import { usePG } from '../theme/PGProvider';
import { LINEAR } from './motion';

/** Where the screen's entrance stands: `progress` runs 0 to 1, the content sits `fromTranslateYDp * (1 - progress)` lower. */
export type EnterMotion = { readonly progress: SharedValue<number>; readonly fromTranslateYDp: number };
export const EnterMotionContext = createContext<EnterMotion | null>(null);

export function EnterView({ children, style, testID, covered = false, pointerEvents }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string; /** A dialog is open over it: TalkBack skips it. */ covered?: boolean; pointerEvents?: 'box-none' }) {
  const { motion } = usePG();
  const remeasure = useContext(GlassScrollNotifyContext);
  const { kind, durationMs } = motion.screenTransition;
  const rise = kind === 'enter' ? motion.enter.fromTranslateYDp : 0;
  const progress = useSharedValue(0);
  useEffect(() => {
    const [a, b, c, d] = kind === 'enter' ? motion.enter.easing : LINEAR;
    const settled = () => remeasure?.(); // the tiles were measured while they were still low: measure them where they rest
    progress.value = withTiming(1, { duration: durationMs, easing: Easing.bezier(a, b, c, d) }, (finished) => {
      'worklet';
      if (finished) runOnJS(settled)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one entrance per mount of a screen
  }, []);
  const moving = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: rise * (1 - progress.value) }] }));
  const ctx = useMemo<EnterMotion>(() => ({ progress, fromTranslateYDp: rise }), [progress, rise]);
  return (
    <EnterMotionContext.Provider value={ctx}>
      <Animated.View testID={testID} pointerEvents={pointerEvents} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered} style={[styles.fill, style, moving]}>{children}</Animated.View>
    </EnterMotionContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
