// The switch (T-17): 46 by 28dp, a 22dp thumb, neutral colours (never the mood). On Android's Hebrew layout the thumb
// moves toward the logical end, so in Hebrew "on" is the thumb at the left edge and a thumb at the right is off. The
// state is announced as "פועל" or "כבוי". The row is a 48dp pressable; the label and description are the page's copy.
import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { useFollow } from '../motion/anim';
import { usePG, type Direction } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { THUMB_SHADOW } from './paint';
import { PILL, RING_DP, WEIGHT_MEDIUM } from './metrics';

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

/** What TalkBack reads after the row's name: "פועל" or "כבוי". */
export const toggleValueText = (value: boolean): string => (value ? ANNOUNCE_ON : ANNOUNCE_OFF);

/** The switch itself, drawn only: the row it sits in is the control. The thumb slides and the track changes colour in .3 s (:66-68). */
export function SwitchTrack({ value, testID = 'toggle' }: { value: boolean; testID?: string }) {
  const { t, direction, motion } = usePG();
  const tk = t.toggle;
  const p = useFollow(value, motion.toggleSlideMs);
  const on = rgbaString(tk.trackOn);
  return (
    <View testID={`${testID}.track`} style={[styles.track, { backgroundColor: rgbaString(tk.trackOff), borderColor: rgbaString(tk.trackOffRing) }]}>
      <Animated.View testID={`${testID}.track.on`} style={[styles.trackOn, { backgroundColor: on, opacity: p }]} />
      <Animated.View
        testID={`${testID}.thumb`}
        style={[styles.thumb, value ? null : styles.thumbShadow, { start: T.insetDp - RING_DP, backgroundColor: rgbaString(value ? tk.thumbOn : tk.thumbOff), transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, thumbTravel(true, direction)] }) }] }]}
      />
    </View>
  );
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
  const { direction } = usePG();

  return (
    <Pressable48
      testID={testID}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      accessibilityValue={{ text: toggleValueText(value) }}
      scaleOnPress={false}
      colourOnPress
      style={styles.rowHit}
      visualStyle={[styles.row, { direction }]}
    >
      <View style={styles.text}>
        <PGText step="body" weight={WEIGHT_MEDIUM}>{label}</PGText>
        {description ? <PGText step="label" tone={2} style={styles.description}>{description}</PGText> : null}
      </View>
      <SwitchTrack value={value} testID={testID} />
    </Pressable48>
  );
}

const styles = StyleSheet.create({
  // The row presses as one 48dp-or-more target; the switch is drawn at its contract size at the end of it.
  rowHit: { alignSelf: 'stretch', minHeight: T.rowPressableMinDp },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: T.rowPressableMinDp, gap: PEBBLE.spacing.row.gapDp },
  text: { flex: 1 },
  /** .row small (:122): 13 on 1.4. */
  description: { fontSize: PEBBLE.typography.extra.rowCaption, lineHeight: PEBBLE.typography.extra.rowCaption * 1.4 },
  track: { width: T.widthDp, height: T.heightDp, borderRadius: PILL, borderWidth: RING_DP, justifyContent: 'center' },
  // Over the ring too: a switch that is on has no edge (:69).
  trackOn: { position: 'absolute', left: -RING_DP, right: -RING_DP, top: -RING_DP, bottom: -RING_DP, borderRadius: PILL },
  thumbShadow: { boxShadow: THUMB_SHADOW },
  thumb: { position: 'absolute', top: (T.heightDp - T.thumbDp) / 2 - RING_DP, width: T.thumbDp, height: T.thumbDp, borderRadius: PILL },
});
