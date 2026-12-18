// The switch (T-17): 46 by 28dp, a 22dp thumb, neutral colours (never the mood). On Android's Hebrew layout the thumb
// moves toward the logical end, so in Hebrew "on" is the thumb at the left edge and a thumb at the right is off. The
// state is announced as "פועל" or "כבוי". The row is a 48dp pressable; the label and description are the page's copy.
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG, type Direction } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { PILL, RING_DP } from './metrics';

const T = PEBBLE.components.toggle;
const [ANNOUNCE_ON, ANNOUNCE_OFF] = T.stateAnnounced;

/** The thumb's physical left edge (from the track's outer left edge) at rest on its start side: the left in English, the right in Hebrew. (The component places it with `start`, which React Native resolves by the device's direction; this is where that lands.) */
export function thumbBase(direction: Direction): number {
  return direction === 'rtl' ? T.widthDp - T.insetDp - T.thumbDp : T.insetDp;
}

/** How far the thumb has travelled from its base: toward the logical end, so to the left (negative) in Hebrew. */
export function thumbTravel(on: boolean, direction: Direction): number {
  if (!on) return 0;
  return direction === 'rtl' ? -T.travelDp : T.travelDp;
}

/** Where the thumb rests: its base plus its travel. In Hebrew the thumb at the left edge is on. */
export function thumbLeft(on: boolean, direction: Direction): number {
  return thumbBase(direction) + thumbTravel(on, direction);
}

export type ToggleProps = {
  value: boolean;
  /** Asked with the state a press requests; the page decides. */
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  testID?: string;
};

export function Toggle({ value, onChange, label, description, testID = 'toggle' }: ToggleProps) {
  const { t, direction, motion } = usePG();
  const tk = t.toggle;
  const x = useRef(new Animated.Value(thumbTravel(value, direction))).current;
  const shown = useRef(value);
  useEffect(() => {
    const target = thumbTravel(value, direction);
    if (shown.current === value) { x.setValue(target); return; }
    shown.current = value;
    if (motion.toggleSlideMs === 0) { x.setValue(target); return; }
    Animated.timing(x, { toValue: target, duration: motion.toggleSlideMs, useNativeDriver: true }).start();
  }, [value, direction, motion.toggleSlideMs, x]);

  return (
    <Pressable48
      testID={testID}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      accessibilityValue={{ text: value ? ANNOUNCE_ON : ANNOUNCE_OFF }}
      scaleOnPress={false}
      style={styles.rowHit}
      visualStyle={[styles.row, { direction }]}
    >
      <View style={styles.text}>
        <PGText step="body">{label}</PGText>
        {description ? <PGText step="label" tone={2}>{description}</PGText> : null}
      </View>
      <View
        testID={`${testID}.track`}
        style={[styles.track, value ? { backgroundColor: rgbaString(tk.trackOn), borderColor: rgbaString(tk.trackOn) } : { backgroundColor: rgbaString(tk.trackOff), borderColor: rgbaString(tk.trackOffRing) }]}
      >
        <Animated.View
          testID={`${testID}.thumb`}
          style={[styles.thumb, { start: T.insetDp - RING_DP, backgroundColor: rgbaString(value ? tk.thumbOn : tk.thumbOff), transform: [{ translateX: x }] }]}
        />
      </View>
    </Pressable48>
  );
}

const styles = StyleSheet.create({
  // The row presses as one 48dp-or-more target; the switch is drawn at its contract size at the end of it.
  rowHit: { alignSelf: 'stretch', minHeight: T.rowPressableMinDp },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: T.rowPressableMinDp, gap: PEBBLE.spacing.row.gapDp },
  text: { flex: 1 },
  track: { width: T.widthDp, height: T.heightDp, borderRadius: PILL, borderWidth: RING_DP, justifyContent: 'center' },
  thumb: { position: 'absolute', top: (T.heightDp - T.thumbDp) / 2 - RING_DP, width: T.thumbDp, height: T.thumbDp, borderRadius: PILL },
});
