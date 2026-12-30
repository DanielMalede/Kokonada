// Small parts that live in time: the skeleton of a screen that is loading (.skel :102) and of a list of cards (:573), the late
// fade of a legal screen (.efade :102) and the coach mark (.coach :167-172).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { rgbaString } from '../color/colour';
import { EnterMotionContext, GlassPanel } from '../glass/GlassPanel';
import type { GlassEnterLink } from '../glass/glassModel';
import { easingOf, popStyle, useMountProgress } from '../motion/anim';
import { Entrance } from '../motion/Enter';
import { EASE, LINEAR } from '../motion/motion';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { COACH_BORDER, COACH_SHADOW, SKELETON_LIGHT } from './paint';
import { BORDER_DP, GAP_DP, PILL, SPACE } from './metrics';

/** A band of light crosses the block every 1.6 s, on the UI thread. Still under reduced motion. Put it over a glass card. */
export function Shimmer({ radius = 0, testID = 'shimmer' }: { radius?: number; testID?: string }) {
  const { motion, theme } = usePG();
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const still = motion.skeletonMs === 0;
  useEffect(() => {
    if (still || width === 0) return undefined;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: motion.skeletonMs, easing: easingOf(LINEAR), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, width, motion.skeletonMs, x]);
  const light = SKELETON_LIGHT[theme];
  // The prototype's gradient is three widths wide and moves by three: the band passes each point once a period.
  const span = width * SKELETON_SPAN;
  return (
    <View testID={testID} pointerEvents="none" onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius }]}>
      {still || width === 0 ? null : (
        <Animated.View testID={`${testID}.band`} style={[styles.band, { width: span, experimental_backgroundImage: `linear-gradient(100deg, transparent 30%, ${light} 50%, transparent 70%)`, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-span + width / 2, width / 2] }) }] }]} />
      )}
    </View>
  );
}
const SKELETON_SPAN = 3;

/**
 * A block of something that is loading. The prototype has two: a screen's tiles, with the light passing over them (.skel :919), and,
 * with `pulse`, the archive's list of cards (:573): plain glass that fades in and out, card `pulse` (from 1) a tenth of a second
 * after the one before it and resting 15% fainter.
 */
export function Skeleton({ pulse, ...block }: SkeletonProps & { pulse?: number }) {
  return pulse === undefined ? <LitBlock {...block} /> : <PulsingCard {...block} at={pulse} />;
}
type SkeletonProps = { heightDp: number; radius?: number; style?: StyleProp<ViewStyle>; testID?: string };
const PULSE_FAINTER = 0.15;

/** All the pulsing cards on a screen are one entrance to the canvas, so one blur lies behind them and not one for each. */
const PULSE_ID = 'pulse';

/**
 * It runs on Reanimated, so the blur the ink's canvas draws behind the card fades with it (EnterMotionContext). It stands still under
 * reduced motion and while the phone saves battery.
 */
function PulsingCard({ heightDp, radius = PEBBLE.radius.tile, style, testID = 'skeleton', at }: SkeletonProps & { at: number }) {
  const { motion, lowPower } = usePG();
  const { durationMs, stepMs } = motion.pulse;
  const still = durationMs === 0 || lowPower;
  const rest = 1 - at * PULSE_FAINTER;
  const progress = useSharedValue(rest);
  useEffect(() => {
    if (still) { progress.value = rest; return undefined; }
    const [a, b, c, d] = EASE;
    const there = withTiming(1, { duration: durationMs, easing: Easing.bezier(a, b, c, d) });
    progress.value = withDelay(at * stepMs, withSequence(withTiming(0, { duration: 0 }), withRepeat(there, FOR_EVER, true)));
    return () => cancelAnimation(progress);
  }, [still, durationMs, stepMs, at, rest, progress]);
  const shown = useAnimatedStyle(() => ({ opacity: progress.value }));
  const link = useMemo<GlassEnterLink>(() => ({ id: PULSE_ID, progress, fromTranslateYDp: 0, toJSON: () => PULSE_ID }), [progress]);
  return (
    <EnterMotionContext.Provider value={link}>
      <Reanimated.View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[style, shown]}>
        <GlassPanel usage="tiles" radius={radius} style={{ height: heightDp }} />
      </Reanimated.View>
    </EnterMotionContext.Provider>
  );
}
const FOR_EVER = -1;

function LitBlock({ heightDp, radius = PEBBLE.radius.tile, style, testID = 'skeleton' }: SkeletonProps) {
  const { t } = usePG();
  return (
    <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.skeleton, { height: heightDp, borderRadius: radius, borderColor: rgbaString(t.glass.border), backgroundColor: rgbaString(t.hairline) }, style]}>
      <Shimmer radius={radius} />
    </View>
  );
}

/**
 * The bar of a wait whose length nobody knows (.bar :75, 5 high). The prototype's stands at 60% for the whole wait (:658), which
 * claims a progress there is no measure of; here a light crosses the track instead, and under reduced motion the track is bare.
 */
export function BusyBar({ testID = 'busy-bar' }: { testID?: string }) {
  const { t, motion } = usePG();
  const x = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const still = motion.skeletonMs === 0;
  useEffect(() => {
    if (still || width === 0) return undefined;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: motion.skeletonMs, easing: easingOf(LINEAR), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, width, motion.skeletonMs, x]);
  const part = width * BUSY_PART;
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.busyBar, styles.clip, { backgroundColor: rgbaString(t.hairline) }]}>
      {still || width === 0 ? null : <Animated.View testID={`${testID}.light`} style={[styles.busyPart, { width: part, backgroundColor: rgbaString(t.text[2]), transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-part, width] }) }] }]} />}
    </View>
  );
}
const BUSY_PART = 0.4;

/**
 * The parts that appear together start and end together, so they are one entrance to the canvas and one blur lies behind them all. A
 * part that mounts in a later pass has a time, and so a name, of its own.
 */
let batch = 0;
let batchOpen = false;
function lateBatch(): string {
  if (!batchOpen) {
    batch += 1;
    batchOpen = true;
    queueMicrotask(() => { batchOpen = false; });
  }
  return `late-${batch}`;
}

/** Each part of a legal screen fades in once the pebble has left (.35 s after .45 s), its glass with it. */
export function LateFade({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { motion } = usePG();
  const [together] = useState(lateBatch);
  return <Entrance together={together} style={style} durationMs={motion.lateFade.durationMs} delayMs={motion.lateFade.delayMs} easing={EASE}>{children}</Entrance>;
}

export type CoachAction = { label: string; onPress: () => void; strong?: boolean };
export type CoachMarkProps = {
  title: string; body?: string; step: number; steps: number; stepsLabel: string; actions: readonly CoachAction[];
  /** Which way it points: at what is under it, at what is above it, at nothing. */
  arrow?: 'down' | 'up' | 'none'; style?: StyleProp<ViewStyle>; testID?: string;
};
/** The first run's hint. It pops in once a step; a step change is a new key. */
export function CoachMark({ title, body, step, steps, stepsLabel, actions, arrow = 'none', style, testID = 'coach' }: CoachMarkProps) {
  const { t, theme, motion } = usePG();
  const p = useMountProgress(motion.dialog.popMs, motion.dialog.easing);
  const fill = rgbaString(t.coach.fill);
  const border = COACH_BORDER[theme];
  return (
    <Animated.View testID={testID} accessibilityLiveRegion="polite" style={[styles.coach, { backgroundColor: fill, borderColor: border }, style, popStyle(p, motion.popFrom)]}>
      {arrow === 'none' ? null : <View testID={`${testID}.arrow`} pointerEvents="none" style={[styles.arrow, { backgroundColor: fill, borderColor: border }, arrow === 'up' ? styles.arrowUp : styles.arrowDown]} />}
      <PGText step="label" weight={600} style={styles.start}>{title}</PGText>
      {body ? <PGText step="label" tone={2} style={styles.start}>{body}</PGText> : null}
      <View style={styles.coachBar}>
        <View accessible accessibilityLabel={stepsLabel} style={styles.dots}>
          {Array.from({ length: steps }, (_, i) => <View key={i} style={[styles.dot, { backgroundColor: rgbaString(t.text[1]) }, i + 1 === step ? styles.dotOn : styles.dotOff]} />)}
        </View>
        <View style={styles.coachActions}>
          {actions.map((a) => (
            <Pressable48 key={a.label} testID={`${testID}.action`} onPress={a.onPress} accessibilityLabel={a.label} visualStyle={styles.coachAction}>
              <PGText step="label" tone={a.strong ? 1 : 2} weight={a.strong ? 600 : 400}>{a.label}</PGText>
            </Pressable48>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const D = PEBBLE.motion.coachDots;
const ARROW_DP = 16;
/** .bar 5 high (:75), 6 under the sentence above it (:658); .coach ends 6 under its buttons (:167). */
const BAR_DP = 5;
const BAR_TOP_DP = 6;
const COACH_FOOT_DP = 6;
const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  busyBar: { height: BAR_DP, borderRadius: PILL, marginTop: BAR_TOP_DP, alignSelf: 'stretch', direction: 'ltr' },
  busyPart: { height: BAR_DP, borderRadius: PILL },
  band: { position: 'absolute', left: 0, top: 0, bottom: 0, direction: 'ltr' },
  skeleton: { borderWidth: BORDER_DP, overflow: 'hidden' },
  coach: { borderRadius: PEBBLE.radius.coach, borderWidth: BORDER_DP, paddingTop: SPACE.s12, paddingHorizontal: SPACE.s16, paddingBottom: COACH_FOOT_DP, gap: SPACE.s4, boxShadow: COACH_SHADOW },
  // Which two edges are drawn is by physical side (:170-171), turned 45 degrees: never mirrored with the language. An
  // absolute position and its margin resolve by the parent's direction, the borders by this node's.
  arrow: { direction: 'ltr', position: 'absolute', left: '50%', marginLeft: -ARROW_DP / 2, width: ARROW_DP, height: ARROW_DP, transform: [{ rotate: '45deg' }] },
  arrowUp: { top: -ARROW_DP / 2, borderTopWidth: BORDER_DP, borderLeftWidth: BORDER_DP },
  arrowDown: { bottom: -ARROW_DP / 2, borderBottomWidth: BORDER_DP, borderRightWidth: BORDER_DP },
  start: { textAlign: 'left' },
  coachBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SPACE.s8, marginTop: SPACE.s2 },
  coachActions: { flexDirection: 'row', gap: SPACE.s2 },
  coachAction: { minHeight: 40, paddingHorizontal: GAP_DP, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: D.gapDp },
  dot: { height: D.dotDp, borderRadius: PILL },
  dotOn: { width: D.activeWidthDp },
  dotOff: { width: D.dotDp, opacity: 0.3 },
});
