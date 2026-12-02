// NumberText (F10; P7 §1, §2 MetricRow, §4; P4 charter §1): a value and its unit, as a ledger shows them.
//
//   · The value in ui.title with tabular figures, text.primary; the unit in ui.body, text.secondary, spacing 2 (4) after
//     it. Each LTR-isolated, so a Hebrew page never reorders a number or its unit (P7 §4).
//   · On one row while it fits; when it does not, the unit wraps under the value (flexWrap). Never capped or scaled down.
//   · The figures are the value at the caller's fractionDigits (default 0), Latin digits, no grouping; a new value swaps
//     in at once, with no count-up (P7 §4).
//   · A value that is not finite draws nothing: the honest-empty sentence is the MetricRow's, never a dash or a 0 (P7 §2).
//   · The unit's words are the caller's (body units, resolved).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { LRI, PDI } from '../LegalReader/legalDocument.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface NumberTextProps {
  readonly value: number;
  readonly unit?: string;
  readonly fractionDigits?: number;
  readonly script: TextScript;
  readonly testID?: string;
}

export function NumberText({ value, unit, fractionDigits = 0, script, testID = 'number' }: NumberTextProps) {
  const tokens = useTokens();
  if (!Number.isFinite(value)) return null;
  return (
    <View testID={testID} style={styles.row}>
      <Text testID={`${testID}.value`} style={[textStyle(tokens, 'title', script, 'primary'), styles.tabular]}>
        {`${LRI}${value.toFixed(fractionDigits)}${PDI}`}
      </Text>
      {unit === undefined ? null : (
        <Text testID={`${testID}.unit`} style={[textStyle(tokens, 'body', script, 'secondary'), { marginStart: tokens.base.spacing['2'] }]}>
          {`${LRI}${unit}${PDI}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  tabular: { fontVariant: ['tabular-nums'] },
});
