// AttainmentBar (P4 spec §2, page-specific): one aim of the set, a solid text.primary fill from the declared origin
// (the start edge) over a keyline track, with no number.
//
//   · Positions use start/width, so the bar mirrors with the page in RTL.
//   · One a11y node: "label, low word, high word" (or the label alone, for brightness).
//   · Fail closed: a value outside [0, 1] draws nothing (RA-81), never a NaN width.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, type TextScript } from '../../../design/v2/components/Text/Text.tsx';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';

export interface AttainmentBarProps {
  readonly label: string;
  readonly lowWord?: string;
  readonly highWord?: string;
  /** The aim, in [0, 1]. */
  readonly value: number;
  readonly script: TextScript;
  readonly testID?: string;
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export function AttainmentBar({ label, lowWord, highWord, value, script, testID = 'attainmentBar' }: AttainmentBarProps) {
  const tokens = useTokens();
  if (!Number.isFinite(value) || value < 0 || value > 1) return null;
  const keyline = tokens.direction.button.keyline;
  const ends = lowWord !== undefined && highWord !== undefined;
  return (
    <View testID={testID} accessible accessibilityLabel={ends ? `${label}, ${lowWord}, ${highWord}` : label} style={styles.column}>
      <Text role="label" script={script} testID={`${testID}.label`}>{label}</Text>
      <View
        testID={`${testID}.track`}
        style={[styles.track, { height: tokens.base.spacing['4'], marginTop: tokens.base.spacing['3'], borderWidth: keyline, borderColor: tokens.color.line.control.hex }]}
      >
        <View testID={`${testID}.fill`} style={[styles.fill, { width: pct(value), backgroundColor: tokens.color.text.primary.hex }]} />
      </View>
      {ends && (
        <View style={[styles.ends, { marginTop: tokens.base.spacing['2'] }]}>
          <Text role="caption" script={script} tone="secondary" testID={`${testID}.low`}>{lowWord}</Text>
          <Text role="caption" script={script} tone="secondary" testID={`${testID}.high`}>{highWord}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
  track: { alignSelf: 'stretch', position: 'relative', overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
