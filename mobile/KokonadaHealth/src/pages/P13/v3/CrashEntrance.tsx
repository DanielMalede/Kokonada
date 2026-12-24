// The crash screen's entrance (prototype :87 .enter, :93: .45 s, a rise of 10 and a fade; .rm :99 shows the screen still).
// The crash screen stands on react-native alone (it is drawn when the app itself failed), so this is plain `Animated`, not
// the app's EnterView, and every step is guarded: if the animation cannot be built or started, or the phone's motion setting
// cannot be read, the screen is simply there. It never hides the screen behind an answer that may not come: the entrance
// starts at once and ends by itself, and the setting only cuts it short. Touches are never blocked (opacity does not stop
// them), so the report button works from the first frame.
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';

const ENTER = PEBBLE.motion.enter;

type Moving = { opacity: Animated.Value; rise: Animated.AnimatedInterpolation<number> };

function build(): Moving | null {
  try {
    const opacity = new Animated.Value(0);
    return { opacity, rise: opacity.interpolate({ inputRange: [0, 1], outputRange: [ENTER.fromTranslateYDp, 0] }) };
  } catch {
    return null;
  }
}

const systemReducedMotion = (): Promise<boolean> => AccessibilityInfo.isReduceMotionEnabled();

export function CrashEntrance({ children, readReducedMotion = systemReducedMotion }: { children: React.ReactNode; readReducedMotion?: () => Promise<boolean> }) {
  const [moving] = useState(build);
  useEffect(() => {
    if (!moving) return undefined;
    let alive = true;
    let running: Animated.CompositeAnimation | null = null;
    const showAtOnce = () => {
      try {
        running?.stop();
        moving.opacity.setValue(1);
      } catch {
        // nothing left to guard: the value is the screen's own
      }
    };
    try {
      const [a, b, c, d] = ENTER.easing;
      running = Animated.timing(moving.opacity, { toValue: 1, duration: ENTER.durationMs, easing: Easing.bezier(a, b, c, d), useNativeDriver: true });
      running.start();
    } catch {
      showAtOnce();
    }
    try {
      Promise.resolve(readReducedMotion())
        .then((reduced) => { if (alive && reduced) showAtOnce(); })
        .catch(() => { if (alive) showAtOnce(); });
    } catch {
      showAtOnce();
    }
    return () => {
      alive = false;
      try { running?.stop(); } catch { /* leaving */ }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one entrance per mount
  }, []);
  if (!moving) return <View style={styles.fill}>{children}</View>;
  return (
    <Animated.View testID="crash-enter" style={[styles.fill, { opacity: moving.opacity, transform: [{ translateY: moving.rise }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
