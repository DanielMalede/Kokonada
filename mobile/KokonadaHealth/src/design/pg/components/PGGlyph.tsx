// The prototype's icons (its I table, :349-359), as white masks tinted with the ink they are given (scripts/icons/renderGlyphs.mjs
// draws them from glyphs/glyphs.json). Decorative: hidden from TalkBack and from touch, the control they sit in has the name.
// The drawings are the Hebrew ones; a directional glyph is mirrored in English, as the prototype does (:165).
import React, { useEffect, useRef } from 'react';
import { Animated, Image, type ImageSourcePropType } from 'react-native';
import { rgbaString } from '../color/colour';
import { run } from '../motion/anim';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';

const SOURCES = {
  back: require('./glyphs/png/back.png'),
  chevron: require('./glyphs/png/chevron.png'),
  download: require('./glyphs/png/download.png'),
  shield: require('./glyphs/png/shield.png'),
  close: require('./glyphs/png/close.png'),
  cloudOff: require('./glyphs/png/cloudOff.png'),
  refresh: require('./glyphs/png/refresh.png'),
  eye: require('./glyphs/png/eye.png'),
  eyeOff: require('./glyphs/png/eyeOff.png'),
  strap: require('./glyphs/png/strap.png'),
  tabNow: require('./glyphs/png/tabNow.png'),
  tabBody: require('./glyphs/png/tabBody.png'),
  tabArchive: require('./glyphs/png/tabArchive.png'),
  pause: require('./glyphs/png/pause.png'),
  play: require('./glyphs/png/play.png'),
  next: require('./glyphs/png/next.png'),
  prev: require('./glyphs/png/prev.png'),
  check: require('./glyphs/png/check.png'),
  chevronDown: require('./glyphs/png/chevronDown.png'),
  music: require('./glyphs/png/music.png'),
  heart: require('./glyphs/png/heart.png'),
} as const satisfies Record<string, ImageSourcePropType>;
export type GlyphName = keyof typeof SOURCES;
export const GLYPH_NAMES = Object.keys(SOURCES) as GlyphName[];
/** Drawn for right to left, so mirrored left to right. The transport's glyphs are not: its row runs left to right in both. */
export const DIRECTIONAL: readonly GlyphName[] = ['back', 'chevron'];
/** .ico: 22. */
export const GLYPH_DP = PEBBLE.layout.tabBar.iconDp;

export type PGGlyphProps = { name: GlyphName; sizeDp?: number; /** The text level it takes its ink from. */ tone?: 1 | 2 | 3; color?: string; opacity?: number; testID?: string };

export function PGGlyph({ name, sizeDp = GLYPH_DP, tone = 1, color, opacity, testID }: PGGlyphProps) {
  const { t, isRTL } = usePG();
  return (
    <Image
      testID={testID}
      source={SOURCES[name]}
      fadeDuration={0}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: sizeDp, height: sizeDp, tintColor: color ?? rgbaString(t.text[tone]), opacity, transform: DIRECTIONAL.includes(name) && !isRTL ? [{ scaleX: -1 }] : undefined }}
    />
  );
}

const DIRECTIONS = {
  upsoft: require('./glyphs/png/dir-upsoft.png'),
  auto: require('./glyphs/png/dir-auto.png'),
  stay: require('./glyphs/png/dir-stay.png'),
  down: require('./glyphs/png/dir-down.png'),
  up: require('./glyphs/png/dir-up.png'),
} as const satisfies Record<string, ImageSourcePropType>;
export type DirectionName = keyof typeof DIRECTIONS;
export const DIRECTION_NAMES = Object.keys(DIRECTIONS) as DirectionName[];
const DIRECTION_BOX = { width: 40, height: 24 };

/** The line a set's direction draws (DGLY :1246): 40 by 24, .8, from its first song to its last, so it runs the other way in English. */
export function DirectionGlyph({ name, testID }: { name: DirectionName; testID?: string }) {
  const { t, isRTL } = usePG();
  return (
    <Image testID={testID} source={DIRECTIONS[name]} fadeDuration={0} accessible={false} accessibilityElementsHidden importantForAccessibility="no"
      style={{ ...DIRECTION_BOX, tintColor: rgbaString(t.text[1]), opacity: 0.8, transform: isRTL ? undefined : [{ scaleX: -1 }] }} />
  );
}

/** The arrow of a line that opens what is under it: it turns over in .3 s (:512). */
export function ExpandGlyph({ open, sizeDp = 16, testID }: { open: boolean; sizeDp?: number; testID?: string }) {
  const { motion } = usePG();
  const p = useRef(new Animated.Value(open ? 1 : 0)).current;
  const shown = useRef(open);
  useEffect(() => {
    if (shown.current === open) return;
    shown.current = open;
    run(p, open ? 1 : 0, motion.toggleSlideMs);
  }, [open, motion.toggleSlideMs, p]);
  return (
    <Animated.View testID={testID} style={{ transform: [{ rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
      <PGGlyph name="chevronDown" sizeDp={sizeDp} />
    </Animated.View>
  );
}
