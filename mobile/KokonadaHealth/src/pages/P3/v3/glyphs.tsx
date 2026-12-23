// The four pages' icons are the components lane's drawn glyphs (PGGlyph): this file only keeps the names the pages use
// (chevronStart / chevronEnd follow the reading direction by themselves; the skips are `prev` / `next`; `chevronUp` is the
// down chevron turned over). No text character is ever used as an icon.
import React from 'react';
import { View } from 'react-native';
import { PGGlyph, type GlyphName } from '../../../design/pg/components/PGGlyph';

export type PageGlyph = 'chevronStart' | 'chevronEnd' | 'chevronUp' | 'skipBack' | 'skipForward' | 'play' | 'pause' | 'close' | 'refresh' | 'cloudOff';
const MAP: Record<Exclude<PageGlyph, 'chevronUp'>, GlyphName> = {
  chevronStart: 'back', chevronEnd: 'chevron', skipBack: 'prev', skipForward: 'next', play: 'play', pause: 'pause', close: 'close', refresh: 'refresh', cloudOff: 'cloudOff',
};
export const ICO_STROKE = 1.6;

export function Glyph({ name, size = 22, color, testID }: { name: PageGlyph; size?: number; color?: string; testID?: string }) {
  if (name === 'chevronUp') {
    return <View testID={testID ?? 'glyph.chevronUp'} style={{ transform: [{ rotate: '180deg' }] }}><PGGlyph name="chevronDown" sizeDp={size} color={color} /></View>;
  }
  return <PGGlyph name={MAP[name]} sizeDp={size} color={color} testID={testID ?? `glyph.${name}`} />;
}
