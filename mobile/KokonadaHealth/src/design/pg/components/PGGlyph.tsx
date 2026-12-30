// The prototype's icons (its I table, :349-359), as white masks tinted with the ink they are given (scripts/icons/renderGlyphs.mjs
// draws them from scripts/icons/glyphs.json into assets/glyphs/). Decorative: hidden from TalkBack and from touch, the control they sit in has the name.
// The drawings are the Hebrew ones; a directional glyph is mirrored in English, as the prototype does (:165).
import React, { useEffect, useRef } from 'react';
import { Animated, Image, type ImageSourcePropType } from 'react-native';
import { rgbaString } from '../color/colour';
import { run } from '../motion/anim';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';

const SOURCES = {
  back: require('../../../../assets/glyphs/back.png'),
  chevron: require('../../../../assets/glyphs/chevron.png'),
  download: require('../../../../assets/glyphs/download.png'),
  shield: require('../../../../assets/glyphs/shield.png'),
  close: require('../../../../assets/glyphs/close.png'),
  cloudOff: require('../../../../assets/glyphs/cloudOff.png'),
  refresh: require('../../../../assets/glyphs/refresh.png'),
  eye: require('../../../../assets/glyphs/eye.png'),
  eyeOff: require('../../../../assets/glyphs/eyeOff.png'),
  strap: require('../../../../assets/glyphs/strap.png'),
  tabNow: require('../../../../assets/glyphs/tabNow.png'),
  tabBody: require('../../../../assets/glyphs/tabBody.png'),
  tabArchive: require('../../../../assets/glyphs/tabArchive.png'),
  pause: require('../../../../assets/glyphs/pause.png'),
  play: require('../../../../assets/glyphs/play.png'),
  next: require('../../../../assets/glyphs/next.png'),
  prev: require('../../../../assets/glyphs/prev.png'),
  check: require('../../../../assets/glyphs/check.png'),
  chevronDown: require('../../../../assets/glyphs/chevronDown.png'),
  music: require('../../../../assets/glyphs/music.png'),
  heart: require('../../../../assets/glyphs/heart.png'),
  no: require('../../../../assets/glyphs/no.png'),
} as const satisfies Record<string, ImageSourcePropType>;
export type GlyphName = keyof typeof SOURCES;
export const GLYPH_NAMES = Object.keys(SOURCES) as GlyphName[];
/** Drawn for right to left, so mirrored left to right. The transport's glyphs are not: its row runs left to right in both. */
export const DIRECTIONAL: readonly GlyphName[] = ['back', 'chevron'];
/** .ico: 22. */
export const GLYPH_DP = PEBBLE.layout.tabBar.iconDp;

/** Both directions are an array: a `transform` taken away (`undefined`) after an array reaches React Native as null, and its check calls forEach on it (a crash on the phone). */
const MIRRORED = [{ scaleX: -1 }];
const AS_DRAWN = [{ scaleX: 1 }];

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
      style={{ width: sizeDp, height: sizeDp, tintColor: color ?? rgbaString(t.text[tone]), opacity, transform: DIRECTIONAL.includes(name) && !isRTL ? MIRRORED : AS_DRAWN }}
    />
  );
}

const DIRECTIONS = {
  upsoft: require('../../../../assets/glyphs/dir-upsoft.png'),
  auto: require('../../../../assets/glyphs/dir-auto.png'),
  stay: require('../../../../assets/glyphs/dir-stay.png'),
  down: require('../../../../assets/glyphs/dir-down.png'),
  up: require('../../../../assets/glyphs/dir-up.png'),
} as const satisfies Record<string, ImageSourcePropType>;
export type DirectionName = keyof typeof DIRECTIONS;
/** Every picture these components draw, for the app to have them decoded before a page asks (pages/P3/v3/PictureCache). */
export const PICTURE_SOURCES: readonly ImageSourcePropType[] = [...Object.values(SOURCES), ...Object.values(DIRECTIONS)];
export const DIRECTION_NAMES = Object.keys(DIRECTIONS) as DirectionName[];
const DIRECTION_BOX = { width: 40, height: 24 };

/** The line a set's direction draws (DGLY :1246): 40 by 24, .8, from its first song to its last, so it runs the other way in English. */
export function DirectionGlyph({ name, testID }: { name: DirectionName; testID?: string }) {
  const { t, isRTL } = usePG();
  return (
    <Image testID={testID} source={DIRECTIONS[name]} fadeDuration={0} accessible={false} accessibilityElementsHidden importantForAccessibility="no"
      style={{ ...DIRECTION_BOX, tintColor: rgbaString(t.text[1]), opacity: 0.8, transform: isRTL ? AS_DRAWN : MIRRORED }} />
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
