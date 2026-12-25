// Numbers: tabular figures, English ranges isolated left to right, and the progress bar that runs left to right in Hebrew (T-23).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { bidiIsolate } from '../type/typeScale';
import { PGText } from './PGText';
import { PILL } from './metrics';

const BAR_HEIGHT_DP = 6;

/** A range such as "60-80": tabular, and isolated so a Hebrew line does not reorder it. */
export function RangeText({ range, tone = 2 }: { range: string; tone?: 1 | 2 | 3 }) {
  return <PGText step="label" tone={tone} numeric>{bidiIsolate(range)}</PGText>;
}

export type ProgressBarProps = { fraction: number; label: string; testID?: string };

export function ProgressBar({ fraction, label, testID = 'progress' }: ProgressBarProps) {
  const { t } = usePG();
  const clamped = Math.min(1, Math.max(0, fraction));
  const percent = Math.round(clamped * 100);
  return (
    <View style={styles.row}>
      <View
        testID={testID}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent, text: label }}
        style={[styles.track, { direction: 'ltr', backgroundColor: rgbaString(t.hairline) }]}
      >
        <View testID={`${testID}.fill`} style={[styles.fill, { width: `${percent}%`, backgroundColor: rgbaString(t.text[1]) }]} />
      </View>
      <PGText step="label" tone={2} numeric>{label}</PGText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: PEBBLE.layout.screenPadding.gap },
  track: { flex: 1, height: BAR_HEIGHT_DP, borderRadius: PILL, overflow: 'hidden' },
  fill: { height: BAR_HEIGHT_DP, borderRadius: PILL },
});
