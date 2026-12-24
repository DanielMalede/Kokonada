// Small parts that live in time: the skeleton of a list that is loading (.skel :102), the late fade of a legal screen
// (.efade :102), the ring under a finger (.touchfx :91) and the coach mark (.coach :167-172).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { easingOf, popStyle, useMountProgress } from '../motion/anim';
import { Entrance } from '../motion/Enter';
import { EASE, EASE_OUT, LINEAR } from '../motion/motion';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { COACH_BORDER, COACH_SHADOW, SKELETON_LIGHT, TOUCH_RING } from './paint';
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

/** One card of a list that is loading: the glass look of a row's card with the light passing over it. */
export function Skeleton({ heightDp, radius = PEBBLE.radius.tile, style, testID = 'skeleton' }: { heightDp: number; radius?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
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

/** Each part of a legal screen fades in once the pebble has left (.35 s after .45 s), its glass with it. */
export function LateFade({ children, style }: { children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { motion } = usePG();
  return <Entrance style={style} durationMs={motion.lateFade.durationMs} delayMs={motion.lateFade.delayMs} easing={EASE}>{children}</Entrance>;
}

export type TouchPoint = { x: number; y: number };
/** The ring where a finger landed. `at` is in the coordinates of the view this is drawn in; a new key replays it. */
export function TouchRing({ at, onDone }: { at: TouchPoint; onDone?: () => void }) {
  const { motion } = usePG();
  const { durationMs, fromScale, toScale, sizeDp } = motion.touch;
  const p = useMountProgress(durationMs, EASE_OUT);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = setTimeout(() => done.current?.(), durationMs);
    return () => clearTimeout(id);
  }, [durationMs]);
  if (durationMs === 0) return null;
  return (
    <Animated.View testID="touch-ring" pointerEvents="none" style={[styles.ring, {
      width: sizeDp, height: sizeDp, borderRadius: sizeDp / 2, left: at.x - sizeDp / 2, top: at.y - sizeDp / 2,
      opacity: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [fromScale, toScale] }) }],
    }]} />
  );
}

/** The rings of a surface: spread `show` on its press, draw `rings` inside it. */
export function useTouchRing(): { show: (at: TouchPoint) => void; rings: React.ReactNode } {
  const [rings, setRings] = useState<Array<TouchPoint & { id: number }>>([]);
  const next = useRef(0);
  const show = useRef((at: TouchPoint) => { next.current += 1; const id = next.current; setRings((r) => [...r, { ...at, id }]); }).current;
  return { show, rings: rings.map((r) => <TouchRing key={r.id} at={r} onDone={() => setRings((all) => all.filter((o) => o.id !== r.id))} />) };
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
  ring: { position: 'absolute', backgroundColor: TOUCH_RING.fill, borderWidth: BORDER_DP, borderColor: TOUCH_RING.edge },
  coach: { borderRadius: PEBBLE.radius.coach, borderWidth: BORDER_DP, paddingTop: SPACE.s12, paddingHorizontal: SPACE.s16, paddingBottom: COACH_FOOT_DP, gap: SPACE.s4, boxShadow: COACH_SHADOW },
  arrow: { position: 'absolute', left: '50%', marginLeft: -ARROW_DP / 2, width: ARROW_DP, height: ARROW_DP, transform: [{ rotate: '45deg' }] },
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
