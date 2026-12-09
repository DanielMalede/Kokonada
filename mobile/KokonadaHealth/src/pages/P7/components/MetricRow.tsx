// MetricRow (P7 spec §2 "MetricRow"; r3, E-P7-1): one reading of the ledger, one accessibility node.
//   · The label at the start; the value with its unit at the end (NumberText: tabular, LTR-isolated, wraps under
//     itself while it does not fit); the source and age under the row in ui.caption (the spec's ui.meta, which the
//     tokens do not carry). Min 72.
//   · Honest-empty: the value slot shows a sentence, never a dash, a 0 or a %. While that sentence is held or
//     missing in the catalogs, the slot holds its line (a heldCopy ReservedSlot), so nothing moves when it lands.
//   · No value colour, no gauge, no count-up, never a live region (the live HR included).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NumberText, ReservedSlot, Text, type TextScript } from '../../../design/v2/components/index.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';

/** The row's floor (spec §2: min 72). */
export const METRIC_ROW_MIN_HEIGHT = 72;

export interface MetricRowProps {
  readonly label: string;
  readonly value: number | null;
  readonly unit?: string;
  /** The honest-empty sentence, or null while the catalogs do not carry it yet. */
  readonly emptyText: string | null;
  /** The source and the age, each resolved, drawn in reading order; empty draws no meta line. */
  readonly meta: readonly string[];
  readonly script: TextScript;
  /** The lab's marker on a held slot, drawn only in the lab. */
  readonly labTag?: string;
  readonly testID: string;
}

export function MetricRow({ label, value, unit, emptyText, meta, script, labTag, testID }: MetricRowProps) {
  const tokens = useTokens();
  const spoken = value === null ? emptyText : unit === undefined ? String(value) : `${value} ${unit}`;
  const a11y = [label, spoken, ...meta].filter((s): s is string => typeof s === 'string' && s !== '').join(', ');
  return (
    <View testID={testID} accessible accessibilityLabel={a11y} style={[styles.row, { minHeight: METRIC_ROW_MIN_HEIGHT, paddingVertical: tokens.base.spacing['3'] }]}>
      <View style={styles.line}>
        <View style={styles.label}>
          <Text role="body" script={script} testID={`${testID}.label`}>{label}</Text>
        </View>
        <View style={styles.value}>
          {value !== null ? (
            // direction ltr: the value and its unit read "51 bpm" in a right-to-left page too; the row never mirrors them.
            <View testID={`${testID}.ltr`} style={styles.ltr}>
              <NumberText value={value} unit={unit} script={script} testID={`${testID}.value`} />
            </View>
          ) : emptyText !== null ? (
            <Text role="body" script={script} tone="secondary" testID={`${testID}.empty`}>{emptyText}</Text>
          ) : (
            <ReservedSlot kind="heldCopy" id={`${testID}.empty`} role="body" script={script} lines={1} lines2x={2} tag={labTag} testID={`${testID}.empty.held`} />
          )}
        </View>
      </View>
      {meta.length === 0 ? null : (
        <View testID={`${testID}.meta`} style={styles.meta}>
          {meta.map((part, i) => (
            <View key={i} style={i === 0 ? null : { marginStart: tokens.base.spacing['3'] }}>
              <Text role="caption" script={script} tone="secondary" testID={`${testID}.meta.${i}`}>{part}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  label: { flexGrow: 1, flexShrink: 1 },
  value: { flexShrink: 1, alignItems: 'flex-end' },
  ltr: { direction: 'ltr' },
  meta: { flexDirection: 'row', flexWrap: 'wrap' },
});
