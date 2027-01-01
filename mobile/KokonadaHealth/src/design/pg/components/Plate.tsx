// The plate (לוח): the board the user taps their mood on (T-19). At least 220dp across (at most 236), at most three dots,
// the fourth tap evicting the first, announced as "n מתוך 3 נקודות", and a list alternative that is always there so the
// board is never the only way to say how you feel.
import React from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { QuietButton } from './Buttons';
import { BORDER_DP } from './metrics';

const P = PEBBLE.layout.plate;

export type PlateDot = { valence: number; arousal: number };

export function addDot(dots: readonly PlateDot[], dot: PlateDot): PlateDot[] {
  const next = [...dots, dot];
  return next.slice(Math.max(0, next.length - P.maxDots));
}

/** The board's diameter given the room: never under 220, never over 236. */
export function plateDiameter(availableDp: number): number {
  return Math.min(P.maxDiameterDp, Math.max(P.minDiameterDp, availableDp));
}

export function plateLabel(count: number): string {
  return P.accessibilityLabel.replace('n', String(count));
}

/** A point on the board (from its top-left, in dp) as valence (right is pleasant) and arousal (up is more energy), on the board's circle. */
export function plateToMood(point: { x: number; y: number }, diameter: number): PlateDot {
  const r = diameter / 2;
  let v = (point.x - r) / r;
  let a = (r - point.y) / r;
  const len = Math.hypot(v, a);
  if (len > 1) { v /= len; a /= len; }
  return { valence: v + 0, arousal: a + 0 };
}

export type PlateProps = {
  dots: readonly PlateDot[];
  onChange: (dots: PlateDot[]) => void;
  /** The way to pick a mood from a list: required, always shown. */
  listAlternative: { label: string; onPress: () => void };
  testID?: string;
};

export function Plate({ dots, onChange, listAlternative, testID = 'plate' }: PlateProps) {
  if (!listAlternative) throw new Error('the plate needs its list alternative: it is always shown');
  const { t, widthDp, direction } = usePG();
  // The board is physical: a touch point is measured from the left, and the dots are placed by left and top, which React Native
  // would mirror under a right-to-left device. Only the wrapper (the list button under it) follows the language.
  const diameter = plateDiameter(widthDp - 2 * PEBBLE.layout.screenPadding.x);
  const r = diameter / 2;

  const onPress = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    onChange(addDot(dots, plateToMood({ x: locationX, y: locationY }, diameter)));
  };

  return (
    <View style={[styles.wrap, { direction }]}>
      <View
        testID={`${testID}.board`}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={plateLabel(dots.length)}
        style={[styles.board, { direction: 'ltr', width: diameter, height: diameter, borderRadius: r, borderColor: rgbaString(t.hairline), backgroundColor: rgbaString(t.glass.fallbackFill.gradient.to) }]}
      >
        <Pressable testID={`${testID}.press`} onPress={onPress} accessible={false} style={StyleSheet.absoluteFill} />
        {dots.map((d, i) => (
          <View
            key={i}
            testID={`${testID}.dot.${i}`}
            pointerEvents="none"
            style={[styles.dot, {
              left: r + d.valence * r - P.dotSizeDp / 2,
              top: r - d.arousal * r - P.dotSizeDp / 2,
              backgroundColor: rgbaString(t.toggle.thumbOff),
              shadowColor: rgbaString(t.toggle.thumbOff),
            }]}
          />
        ))}
      </View>
      <QuietButton testID={`${testID}.list`} label={listAlternative.label} onPress={listAlternative.onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: PEBBLE.layout.screenPadding.gap },
  board: { borderWidth: BORDER_DP, overflow: 'hidden' },
  dot: { position: 'absolute', width: P.dotSizeDp, height: P.dotSizeDp, borderRadius: P.dotSizeDp, shadowOpacity: 0.9, shadowRadius: P.dotSizeDp, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
});
