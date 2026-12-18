// The pebble and the plate. The pebble's colour comes from the face (pebbleFace.ts): the mood anchor after a
// tap, the body state (an estimate) before one, the neutral palette when empty or on a legal screen (rule R-07).
// The plate turns a touch into a point in the unit circle: x = pleasant (right), y = more energy (up).
import React from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import { bodyColors, layout, moodColors, rgba, stroke } from '../theme/pebble';
import { useUi } from './primitives';
import type { PebbleFace } from '../../state/v3/pebbleFace';
import type { Tap } from '../../net/wire';

export function pebbleColors(face: PebbleFace, theme: 'night' | 'day', legal: boolean, neutral: { p: string; s: string; a: string }) {
  if (legal || face.kind === 'empty') return neutral;
  if (face.kind === 'body') return bodyColors[theme][face.bodyState];
  return moodColors[theme][face.anchor];
}

export function Pebble({ face, size, legal }: { face: PebbleFace; size: number; legal?: boolean }) {
  const { theme, c } = useUi();
  const col = pebbleColors(face, theme, !!legal, c.neutral);
  return (
    <View testID="pebble" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size * 0.86, borderRadius: size / 2, backgroundColor: col.p, borderColor: col.a, borderWidth: stroke.pebble, alignSelf: 'center' }} />
  );
}

/** Location inside a square plate of `size` → a unit-circle point. */
export function pointOf(locationX: number, locationY: number, size: number): Tap {
  const r = size / 2;
  return { x: (locationX - r) / r, y: (r - locationY) / r };
}

export function Plate({ taps, onTap, label, size = layout.plateMax }: { taps: readonly Tap[]; onTap: (t: Tap) => void; label: string; size?: number }) {
  const { c } = useUi();
  const r = size / 2;
  return (
    <Pressable testID="plate" accessibilityRole="adjustable" accessibilityLabel={label}
      onPress={(e: GestureResponderEvent) => onTap(pointOf(e.nativeEvent.locationX, e.nativeEvent.locationY, size))}
      style={{ width: size, height: size, minWidth: layout.touchTargetMin, minHeight: layout.touchTargetMin, borderRadius: r, borderWidth: stroke.hairline, borderColor: rgba(c.hairline), alignSelf: 'center' }}>
      {taps.map((t, i) => (
        <View key={`${i}-${t.x}-${t.y}`} testID="plate-dot"
          style={{ position: 'absolute', width: layout.dotSize, height: layout.dotSize, borderRadius: layout.dotSize / 2, backgroundColor: rgba(c.text1), left: r + t.x * r - layout.dotSize / 2, top: r - t.y * r - layout.dotSize / 2 }} />
      ))}
    </Pressable>
  );
}
