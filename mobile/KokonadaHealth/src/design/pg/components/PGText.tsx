// Text in a Pebble & Glass step: face, size and line height from the scale, the theme's text colour, scaling always on.
import React, { useContext, useLayoutEffect, useRef } from 'react';
import { StyleSheet, Text, type LayoutChangeEvent, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { LayerHeadingContext } from '../surface/layerFocus';
import { useQuietTitle } from '../surface/quietText';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { withRtlLeads } from '../type/paragraphDirection';
import { STEPS, fontStyleFor, lineHeightFor, nearestWeight, sizeSp, tabularNumbers, textProps, weightAsked, type Step } from '../type/typeScale';

export type PGTextProps = Omit<TextProps, 'allowFontScaling' | 'maxFontSizeMultiplier'> & {
  step: Step;
  /** The text level: 1 (full), 2, 3. */
  tone?: 1 | 2 | 3;
  /** 400, 500 or 600. A `fontWeight` in `style` says the same thing and, as any style, wins over it. */
  weight?: number;
  /** Tabular figures: on for all text (.app font-variant-numeric :109), so a number that changes never shifts its line (T-23). */
  numeric?: boolean;
  /** A label in capitals (PLAY ON SPOTIFY :548): 600 with .05em between the letters. */
  caps?: boolean;
  /** An explicit colour (a primary button's text), overriding the tone. */
  color?: string;
};

const AT_REST = 1;
const CAPS_TRACKING_EM = 0.05;

// Night text sits on the ink: a soft dark shadow under it keeps it readable where the field is bright (T-10, textShadowNight).
const SHADOW = PEBBLE.elevation.textShadowNight;
const NIGHT_SHADOW = { textShadowColor: rgbaString(SHADOW.color), textShadowOffset: { width: SHADOW.offsetX, height: SHADOW.offsetY }, textShadowRadius: SHADOW.blur / 2 } as const;

/**
 * A weight is a font file here, and React Native's Android picks a file by its name alone: a `fontWeight` left on the text draws the
 * regular file whatever it says under 700, and looks for a file the app does not hold from there. So the weight is taken out of the
 * style and chooses the file. A style that names its own face (Android's, in the system sheet) keeps its weight.
 */
function takeWeight(style: StyleProp<TextStyle>): { asked?: number; style: StyleProp<TextStyle> } {
  const flat = StyleSheet.flatten(style);
  if (!flat || flat.fontWeight === undefined || flat.fontFamily !== undefined) return { style };
  const { fontWeight, ...rest } = flat;
  return { asked: weightAsked(fontWeight), style: rest };
}

export function PGText({ step, tone = 1, weight, numeric = true, caps = false, color, style, children, ...rest }: PGTextProps) {
  const { t, direction, theme } = usePG();
  if (!STEPS.includes(step)) throw new Error(`unknown type step ${step}`);
  const own = takeWeight(style);
  // A heading in a sheet or a dialog tells its layer where a screen reader is to stand.
  const layer = useContext(LayerHeadingContext);
  const node = useRef<React.ComponentRef<typeof Text>>(null);
  const heading = rest.accessibilityRole === 'header';
  useLayoutEffect(() => (heading && layer && node.current ? layer(node.current) : undefined), [heading, layer]);
  // A screen's title says where it ends, where the ink's quiet band follows it (UI-714); a layer's does not.
  const titled = useQuietTitle(heading && !layer);
  const onLayout = titled ? (e: LayoutChangeEvent) => { rest.onLayout?.(e); titled(node.current); } : rest.onLayout;
  // Android takes each paragraph's direction from its first strong character, never from `writingDirection` (UI-1174): a Hebrew
  // paragraph that starts with a Latin word gets a right-to-left mark in front, so it reads from the right as the app does. A line
  // its caller sets left to right on purpose (a song and its artist, a time) keeps its own order (RA-A28).
  const ownLtr = StyleSheet.flatten(own.style)?.writingDirection === 'ltr';
  const drawn = direction === 'rtl' && !ownLtr ? withRtlLeads(children) : children;
  const face = fontStyleFor(step, own.asked !== undefined ? nearestWeight(step, own.asked) : caps ? weight ?? PEBBLE.typography.extra.weight600 : weight);
  return (
    <Text
      ref={node}
      {...rest}
      {...textProps(step)}
      onLayout={onLayout}
      style={[
        face.style,
        { fontSize: sizeSp(step, AT_REST), lineHeight: lineHeightFor(step, AT_REST), color: color ?? rgbaString(t.text[tone]), writingDirection: direction },
        theme === 'night' ? NIGHT_SHADOW : null,
        numeric ? tabularNumbers : null,
        caps ? { letterSpacing: sizeSp(step, AT_REST) * CAPS_TRACKING_EM } : null,
        own.style,
      ]}
    >
      {drawn}
    </Text>
  );
}
