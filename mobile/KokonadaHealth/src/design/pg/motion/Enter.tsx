// The screen entrance (prototype :89 .enter, :93): a new screen fades in while it rises 10 dp, .45 s. With reduced motion it
// is the contract's 200 ms cross-fade and nothing moves. It runs on Reanimated, not on the native driver, because the glass
// behind a tile is drawn by the ink's Skia canvas, which can only follow a shared value: EnterMotionContext carries
// that value to the tiles (GlassPanel) until the entrance is over.
import React, { useContext, useEffect, useId, useMemo, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EnterMotionContext, GlassScrollNotifyContext } from '../glass/GlassPanel';
import type { GlassEnterLink } from '../glass/glassModel';
import { usePG } from '../theme/PGProvider';
import { LINEAR } from './motion';

export function EnterView({ children, style, testID, covered = false, pointerEvents }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string; /** A dialog is open over it: TalkBack skips it. */ covered?: boolean; pointerEvents?: 'box-none' }) {
  const { motion } = usePG();
  const remeasure = useContext(GlassScrollNotifyContext);
  const { kind, durationMs } = motion.screenTransition;
  const rise = kind === 'enter' ? motion.enter.fromTranslateYDp : 0;
  const id = useId();
  const progress = useSharedValue(0);
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const [a, b, c, d] = kind === 'enter' ? motion.enter.easing : LINEAR;
    const settled = () => {
      setEntering(false);
      remeasure?.(); // a tile measured in the window was still low then: measure it where it rests
    };
    progress.value = withTiming(1, { duration: durationMs, easing: Easing.bezier(a, b, c, d) }, (finished) => {
      'worklet';
      if (finished) runOnJS(settled)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one entrance per mount of a screen
  }, []);
  const moving = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: rise * (1 - progress.value) }] }));
  const ctx = useMemo<GlassEnterLink>(() => ({ id, progress, fromTranslateYDp: rise, toJSON: () => id }), [id, progress, rise]);
  return (
    <EnterMotionContext.Provider value={entering ? ctx : null}>
      <Animated.View testID={testID} pointerEvents={pointerEvents} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered} style={[styles.fill, style, moving]}>{children}</Animated.View>
    </EnterMotionContext.Provider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
