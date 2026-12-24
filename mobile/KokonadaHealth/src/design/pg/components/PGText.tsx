// Text in a Pebble & Glass step: face, size and line height from the scale, the theme's text colour, scaling always on.
import React from 'react';
import { Text, type TextProps } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { STEPS, fontStyleFor, lineHeightFor, sizeSp, tabularNumbers, textProps, type Step } from '../type/typeScale';

export type PGTextProps = Omit<TextProps, 'allowFontScaling' | 'maxFontSizeMultiplier'> & {
  step: Step;
  /** The text level: 1 (full), 2, 3. */
  tone?: 1 | 2 | 3;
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

export function PGText({ step, tone = 1, weight, numeric = true, caps = false, color, style, children, ...rest }: PGTextProps) {
  const { t, direction, theme } = usePG();
  if (!STEPS.includes(step)) throw new Error(`unknown type step ${step}`);
  const face = fontStyleFor(step, caps ? weight ?? PEBBLE.typography.extra.weight600 : weight);
  return (
    <Text
      {...rest}
      {...textProps(step)}
      style={[
        face.style,
        { fontSize: sizeSp(step, AT_REST), lineHeight: lineHeightFor(step, AT_REST), color: color ?? rgbaString(t.text[tone]), writingDirection: direction },
        theme === 'night' ? NIGHT_SHADOW : null,
        numeric ? tabularNumbers : null,
        caps ? { letterSpacing: sizeSp(step, AT_REST) * CAPS_TRACKING_EM } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
