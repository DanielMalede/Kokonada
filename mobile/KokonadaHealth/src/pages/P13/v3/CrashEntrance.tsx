// The crash screen's entrance (prototype :87 .enter, :93: .45 s, a rise of 10 and a fade; .rm :99 shows the screen still).
// The crash screen stands on react-native alone (it is drawn when the app itself failed), so this is plain `Animated`, not
// the app's EnterView, and every step is guarded: if the animation cannot be built or started, or the phone's motion setting
// cannot be read, the screen is simply there. It never hides the screen behind an answer that may not come: the entrance
// starts at once and ends by itself, and the setting only cuts it short. Touches are never blocked (opacity does not stop
// them), so the report button works from the first frame.
//
// Visible whatever happens: the animation runs on the JS driver (no native module is needed on a screen shown after a
// failure), an animation that ends unfinished shows the screen, and a timer shows it when the animation has not ended at
// twice its own length (a driver that never calls back leaves the value at 0 for good: found by CI r18, where the native
// driver's value never moved in the test renderer).
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';

const ENTER = PEBBLE.motion.enter;
/** The screen is on by this time at the latest, whatever the animation did. */
const VISIBLE_BY_MS = ENTER.durationMs * 2;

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
    let backstop: ReturnType<typeof setTimeout> | null = null;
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
      running = Animated.timing(moving.opacity, { toValue: 1, duration: ENTER.durationMs, easing: Easing.bezier(a, b, c, d), useNativeDriver: false });
      running.start(({ finished }) => { if (alive && !finished) showAtOnce(); });
    } catch {
      showAtOnce();
    }
    backstop = setTimeout(() => { if (alive) showAtOnce(); }, VISIBLE_BY_MS);
    try {
      Promise.resolve(readReducedMotion())
        .then((reduced) => { if (alive && reduced) showAtOnce(); })
        .catch(() => { if (alive) showAtOnce(); });
    } catch {
      showAtOnce();
    }
    return () => {
      alive = false;
      if (backstop) clearTimeout(backstop);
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
