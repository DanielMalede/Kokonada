// The prototype's `.enter` (L87, L93): a card that appears rises 10dp and fades in over 450 ms on (0.2, 0.8, 0.2, 1); with
// reduced motion (`.rm .enter`, L99) it appears in place at once. The values are the plan's (motion.enter), never typed here.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { usePG } from '../../../design/pg/theme/PGProvider';

export function Enter({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { motion } = usePG();
  const { durationMs, fromTranslateYDp, easing } = motion.enter;
  const p = useRef(new Animated.Value(durationMs === 0 ? 1 : 0)).current;
  useEffect(() => {
    if (durationMs === 0) return undefined;
    const run = Animated.timing(p, { toValue: 1, duration: durationMs, easing: Easing.bezier(easing[0], easing[1], easing[2], easing[3]), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [p, durationMs, easing]);
  return (
    <Animated.View testID={testID} style={[style, { opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [fromTranslateYDp, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}
