// Text in a Pebble & Glass step: face, size and line height from the scale, the theme's text colour, scaling always on.
import React from 'react';
import { Text, type TextProps } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { STEPS, fontStyleFor, lineHeightFor, sizeSp, tabularNumbers, textProps, type Step } from '../type/typeScale';

export type PGTextProps = Omit<TextProps, 'allowFontScaling' | 'maxFontSizeMultiplier'> & {
  step: Step;
  /** The text level: 1 (full), 2, 3. */
  tone?: 1 | 2 | 3;
  weight?: number;
  /** Tabular figures: heart rate, HRV, times and percentages (T-23). */
  numeric?: boolean;
  /** An explicit colour (a primary button's text), overriding the tone. */
  color?: string;
};

const AT_REST = 1;

export function PGText({ step, tone = 1, weight, numeric, color, style, children, ...rest }: PGTextProps) {
  const { t, direction } = usePG();
  if (!STEPS.includes(step)) throw new Error(`unknown type step ${step}`);
  const face = fontStyleFor(step, weight);
  return (
    <Text
      {...rest}
      {...textProps(step)}
      style={[
        face.style,
        { fontSize: sizeSp(step, AT_REST), lineHeight: lineHeightFor(step, AT_REST), color: color ?? rgbaString(t.text[tone]), writingDirection: direction },
        numeric ? tabularNumbers : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
