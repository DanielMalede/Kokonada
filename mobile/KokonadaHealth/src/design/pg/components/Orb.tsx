// The small pebbles that are plain views: the avatar (AV :443) and a moment's pebble (miniPeb :446). The prototype fills both
// with one radial gradient (:702), at 35% 30%, from the palette's accent through its dark second colour to its dark first.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { hexToRgb255, srgbToHex } from '../color/colour';
import { moodPalette, type MoodPoint, type Palette, type Theme } from '../color/mood';
import { usePG } from '../theme/PGProvider';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { AVATAR_DAY_RING, AVATAR_LETTER_HALO, AVATAR_LETTER_SHADOW, DOT_GLOW, EMPTY_ORB, INK, WHITE } from './paint';
import { PILL } from './metrics';

const hexOf = (rgb: number[]) => srgbToHex(rgb.map((v) => Math.min(255, Math.max(0, v)) / 255) as [number, number, number]);
const toWhite = (hex: string, k: number) => hexOf(hexToRgb255(hex).map((v) => v + (255 - v) * k));
const dim = (hex: string, k: number, add: number) => hexOf(hexToRgb255(hex).map((v) => Math.round(v * k + add)));

export function orbStops(p: Pick<Palette, 'p' | 's' | 'a'>, theme: Theme): [string, string, string] {
  return theme === 'day' ? [WHITE, toWhite(p.a, 0.4), toWhite(p.p, 0.3)] : [toWhite(p.a, 0.25), dim(p.s, 0.55, 10), dim(p.p, 0.3, 6)];
}
const fillOf = ([a, b, c]: [string, string, string]) => ({ backgroundColor: b, experimental_backgroundImage: `radial-gradient(circle at 35% 30%, ${a}, ${b} 60%, ${c})` });

/** 36 across in a 48dp press: the way to "אישי", in the colour of the screen behind it. */
export const AVATAR_DP = 36;
export function Avatar({ initial, accessibilityLabel, onPress, sizeDp = AVATAR_DP, testID = 'avatar' }: { initial: string; accessibilityLabel?: string; onPress?: () => void; sizeDp?: number; testID?: string }) {
  const { palette, theme } = usePG();
  const large = sizeDp > AVATAR_DP;
  const day = theme === 'day';
  const lit = !large && !day;
  const orb = (
    <View testID={`${testID}.orb`} style={[styles.orb, { width: sizeDp, height: sizeDp }, fillOf(orbStops(palette, theme)), day ? styles.dayRing : null]}>
      {/* React Native draws one shadow to a text, the prototype has two: the wide one is under a letter of its own. */}
      {lit ? <PGText step="label" weight={600} color={WHITE} testID={`${testID}.halo`} importantForAccessibility="no" accessibilityElementsHidden style={styles.halo}>{initial}</PGText> : null}
      <PGText step={large ? 'voice.m' : 'label'} weight={large ? undefined : 600} color={lit ? WHITE : INK} style={lit ? styles.lit : styles.flat}>{initial}</PGText>
    </View>
  );
  if (!onPress) return <View testID={testID} style={styles.self} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{orb}</View>;
  return <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={accessibilityLabel ?? initial} visualStyle={styles.self}>{orb}</Pressable48>;
}

const MINI_DP = 44;
const MINI_REACH = 0.32;
const MINI_FRESH = 0.8;
const DOT_DP = 8;
/** A moment's pebble with its dots, in the colour of what was tapped; clear when nothing was, faint when it was erased. */
export function MiniPebble({ points, sizeDp = MINI_DP, erased, testID = 'mini-pebble' }: { points: readonly MoodPoint[]; sizeDp?: number; erased?: boolean; testID?: string }) {
  const { theme } = usePG();
  const n = points.length;
  const v = points.reduce((s, p) => s + p.valence / n, 0);
  const a = points.reduce((s, p) => s + p.arousal / n, 0);
  const fill = n ? fillOf(orbStops(moodPalette(v, a, MINI_FRESH, theme), theme)) : { backgroundColor: EMPTY_ORB[theme] };
  return (
    <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.mini, { width: sizeDp, height: sizeDp }, fill, erased ? styles.erased : null]}>
      {points.map((p, i) => (
        <View key={i} testID={`${testID}.dot`} style={[styles.dot, { left: sizeDp * (0.5 + p.valence * MINI_REACH) - DOT_DP / 2, top: sizeDp * (0.5 - p.arousal * MINI_REACH) - DOT_DP / 2 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  self: { alignSelf: 'center' },
  orb: { borderRadius: PILL, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dayRing: { boxShadow: AVATAR_DAY_RING },
  // A CSS blur is twice the radius Android takes, as in PGText.
  lit: { textAlign: 'center', textShadowColor: AVATAR_LETTER_SHADOW, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
  halo: { position: 'absolute', textAlign: 'center', textShadowColor: AVATAR_LETTER_HALO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
  flat: { textAlign: 'center', textShadowRadius: 0 },
  // A tap is physical (right is pleasant): its dots never mirror with the language.
  mini: { direction: 'ltr', borderRadius: PILL },
  erased: { opacity: 0.4 },
  dot: { position: 'absolute', width: DOT_DP, height: DOT_DP, borderRadius: DOT_DP / 2, backgroundColor: WHITE, boxShadow: DOT_GLOW },
});
