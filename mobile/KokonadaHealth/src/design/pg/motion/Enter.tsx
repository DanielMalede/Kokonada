// The screen entrance (prototype :89 .enter, :93): a new screen fades in while it rises 10 dp, .45 s. With reduced motion it
// is the contract's 200 ms cross-fade and nothing moves. It runs on Reanimated, not on the native driver, because the glass
// behind a tile is drawn by the ink's Skia canvas, which can only follow a shared value: EnterMotionContext carries
// that value to the tiles (GlassPanel) until the entrance is over.
import React, { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { EnterMotionContext, GlassScrollNotifyContext } from '../glass/GlassPanel';
import type { GlassEnterLink } from '../glass/glassModel';
import { usePG } from '../theme/PGProvider';
import { LINEAR, type Curve } from './motion';

type EntranceProps = {
  children?: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
  /** A dialog is open over it: TalkBack skips it. */
  covered?: boolean; pointerEvents?: 'box-none';
  /** 0: it is there at once. */
  durationMs: number; delayMs?: number; easing: Curve; riseDp?: number;
  /** One that is already on a screen that is coming in comes with it, instead of rising twice. */
  joins?: boolean;
  /** The name shared by entrances that start and end together: the canvas draws one blur behind all of them. */
  together?: string;
};

/** What every entrance is made of: a View that fades and may rise once, when it mounts, and the glass behind its tiles with it. */
export function Entrance({ children, style, testID, covered = false, pointerEvents, durationMs, delayMs = 0, easing, riseDp = 0, joins = false, together }: EntranceProps) {
  const remeasure = useContext(GlassScrollNotifyContext);
  const around = useContext(EnterMotionContext);
  const still = useRef(durationMs === 0 || (joins && around !== null)).current;
  const own = useId();
  const id = together ?? own;
  const progress = useSharedValue(still ? 1 : 0);
  const [entering, setEntering] = useState(!still);
  useEffect(() => {
    if (still) return;
    const [a, b, c, d] = easing;
    const settled = () => {
      setEntering(false);
      remeasure?.(); // a tile measured in the window was still low then: measure it where it rests
    };
    const run = withTiming(1, { duration: durationMs, easing: Easing.bezier(a, b, c, d) }, (finished) => {
      'worklet';
      if (finished) runOnJS(settled)();
    });
    progress.value = delayMs > 0 ? withDelay(delayMs, run) : run;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one entrance per mount
  }, []);
  const moving = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: riseDp * (1 - progress.value) }] }));
  const ctx = useMemo<GlassEnterLink>(() => ({ id, progress, fromTranslateYDp: riseDp, toJSON: () => id }), [id, progress, riseDp]);
  return (
    <EnterMotionContext.Provider value={entering ? ctx : around}>
      <Animated.View testID={testID} pointerEvents={pointerEvents} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered} style={[style, moving]}>{children}</Animated.View>
    </EnterMotionContext.Provider>
  );
}

/** The entrance of a whole screen. */
export function EnterView({ style, ...rest }: Pick<EntranceProps, 'children' | 'style' | 'testID' | 'covered' | 'pointerEvents' | 'joins'>) {
  const { motion } = usePG();
  const { kind, durationMs } = motion.screenTransition;
  const rises = kind === 'enter';
  return <Entrance {...rest} style={[styles.fill, style]} durationMs={durationMs} easing={rises ? motion.enter.easing : LINEAR} riseDp={rises ? motion.enter.fromTranslateYDp : 0} />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
