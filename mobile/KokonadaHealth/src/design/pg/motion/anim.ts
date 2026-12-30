// The motion plan played by React Native's native driver: every value here is animated on the UI thread and never through
// React state. A hook starts its run once, when its component mounts, so a re-render of an open sheet or dialog replays
// nothing (the prototype's `.still`), and a duration of 0 (reduced motion) starts no animation at all.
import { useEffect, useRef } from 'react';
import { Animated, Easing, type EasingFunction, type ViewStyle } from 'react-native';
import { EASE, type Curve } from './motion';

const cache = new Map<string, EasingFunction>();
/** The curve as an easing function, made once per curve. */
export function easingOf(curve: Curve): EasingFunction {
  const key = curve.join();
  let fn = cache.get(key);
  if (!fn) { fn = Easing.bezier(curve[0], curve[1], curve[2], curve[3]); cache.set(key, fn); }
  return fn;
}

/** Drives `value` to `toValue` on the UI thread; at once when there is no time to take. */
export function run(value: Animated.Value, toValue: number, durationMs: number, curve: Curve = EASE, delayMs = 0, done?: (finished: boolean) => void): void {
  if (durationMs === 0) { value.setValue(toValue); done?.(true); return; }
  Animated.timing(value, { toValue, duration: durationMs, delay: delayMs, easing: easingOf(curve), useNativeDriver: true }).start(({ finished }) => done?.(finished));
}

/**
 * Frames of the display until what a commit put on the screen, or took off it, has been drawn: the first may be the one before React
 * Native mounts it, the second mounts and lays it out, and the third comes only when that one is done, however long it took. They are the
 * UI thread's own frames, and in each of them mounting comes before this callback (ReactChoreographer), so it is no guess of a time.
 */
export const DRAWN_FRAMES = 3;

/** Runs `go` once what this commit put on the screen has been drawn, so a motion's clock does not run while the screen stands still. */
export function onceDrawn(go: () => void): () => void {
  let left = DRAWN_FRAMES;
  let over = false;
  const frame = () => {
    if (over) return;
    left -= 1;
    if (left === 0) go();
    else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { over = true; };
}

/** 0 to 1, once, from the moment the component mounts. */
export function useMountProgress(durationMs: number, curve: Curve = EASE, delayMs = 0): Animated.Value {
  const p = useRef(new Animated.Value(durationMs === 0 ? 1 : 0)).current;
  useEffect(() => {
    if (durationMs > 0) run(p, 1, durationMs, curve, delayMs);
    return () => p.stopAnimation();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per mount: a later change of the plan replays nothing
  }, []);
  return p;
}

/** 1 while `on`, 0 while not: it starts where it is and runs only when `on` changes. */
export function useFollow(on: boolean, durationMs: number): Animated.Value {
  const p = useRef(new Animated.Value(on ? 1 : 0)).current;
  const shown = useRef(on);
  useEffect(() => {
    if (shown.current === on) return;
    shown.current = on;
    run(p, on ? 1 : 0, durationMs);
  }, [on, durationMs, p]);
  return p;
}

/** The prototype's `pop`: it fades in while it rises 8 dp and grows from .97. */
export function popStyle(p: Animated.Value, from: { translateYDp: number; scale: number }): Animated.WithAnimatedValue<ViewStyle> {
  return {
    opacity: p,
    transform: [
      { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [from.translateYDp, 0] }) },
      { scale: p.interpolate({ inputRange: [0, 1], outputRange: [from.scale, 1] }) },
    ],
  };
}
