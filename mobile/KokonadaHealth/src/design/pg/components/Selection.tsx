// "Selected" in one place (R-03, T-04): a 1.5dp ring plus a translucent fill, bold (600), never the primary fill. Chip,
// segmented control (set length, direction) and the five-step diversity bar all draw it through selectionLook.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG, type PGEnv } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { BORDER_DP, PILL, RING_DP, VISUAL_PAD_Y, WEIGHT_STRONG } from './metrics';

/** The mark on a chosen chip of a multi-select group (the prototype's ::before, a gap of 6 before the label). */
const CHECK = '\u2713';

type Kind = 'chip' | 'segment';
type ThemeTokens = PGEnv['t'];

export type SelectionLook = {
  borderWidth: number;
  borderColor: string;
  backgroundColor: string;
  fontWeight: number | undefined;
};

export function selectionLook(t: ThemeTokens, kind: Kind, selected: boolean): SelectionLook {
  if (selected) {
    return {
      borderWidth: RING_DP,
      borderColor: rgbaString(t.selected.ring),
      backgroundColor: rgbaString(t.selected[kind === 'chip' ? 'chipFill' : 'segmentFill']),
      fontWeight: WEIGHT_STRONG,
    };
  }
  return {
    borderWidth: BORDER_DP,
    // A chip keeps its hairline when it is not chosen; a segment sits in its track with no outline of its own.
    borderColor: kind === 'chip' ? rgbaString(t.hairline) : 'transparent',
    backgroundColor: 'transparent',
    fontWeight: undefined,
  };
}

export type ChipProps = { label: string; selected: boolean; onPress: () => void; testID?: string; /** One of several that can be chosen together: the chosen ones carry a check. */ multi?: boolean };

export function Chip({ label, selected, onPress, testID = 'chip', multi = false }: ChipProps) {
  const { t } = usePG();
  const look = selectionLook(t, 'chip', selected);
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={label} accessibilityState={{ selected }} visualStyle={[styles.chip, look]}>
      <View style={styles.chipRow}>
        {multi && selected ? <PGText testID={`${testID}.check`} step="label" weight={look.fontWeight} importantForAccessibility="no" accessibilityElementsHidden>{CHECK}</PGText> : null}
        <PGText step="label" weight={look.fontWeight}>{label}</PGText>
      </View>
    </Pressable48>
  );
}

export type SegmentItem = { id: string; label: string };
export type SegmentedProps = { items: readonly SegmentItem[]; value: string; onChange: (id: string) => void; testID?: string };

const SEGMENT_PAD = PEBBLE.components.segmented.padDp;

export function Segmented({ items, value, onChange, testID = 'segmented' }: SegmentedProps) {
  const { t, direction, fontScale } = usePG();
  if (items.length < 2 || items.length > 3) throw new Error('a segmented control has two or three columns');
  // At 200% text the segments stack as a column (radius 16, each at least 48dp), so the labels never clip.
  const column = fontScale >= PEBBLE.typography.scale.body.sizeSp['200%'] / PEBBLE.typography.scale.body.sizeSp['100%'];
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      style={[
        styles.track,
        { direction, borderColor: rgbaString(t.hairline), flexDirection: column ? 'column' : 'row', borderRadius: column ? PEBBLE.radius.input : PILL },
      ]}
    >
      {items.map((item) => {
        const selected = item.id === value;
        const look = selectionLook(t, 'segment', selected);
        return (
          <View key={item.id} style={column ? undefined : styles.flex}>
            <Pressable48
              testID={`${testID}.${item.id}`}
              onPress={() => onChange(item.id)}
              accessibilityRole="radio"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              visualStyle={[styles.segment, look, { borderRadius: column ? PEBBLE.radius.input : PILL }]}
            >
              <PGText step="label" weight={look.fontWeight}>{item.label}</PGText>
            </Pressable48>
          </View>
        );
      })}
    </View>
  );
}

export type StepBarProps = { steps: number; value: number; onChange: (step: number) => void; accessibilityLabel: string; testID?: string };

/** The five-step bar (diversity): one pressable per step, the chosen one drawn as a selected segment. */
export function StepBar({ steps, value, onChange, accessibilityLabel, testID = 'stepBar' }: StepBarProps) {
  const { t, direction } = usePG();
  return (
    <View testID={testID} accessibilityRole="adjustable" accessibilityLabel={accessibilityLabel} accessibilityValue={{ min: 0, max: steps - 1, now: value }} style={[styles.bar, { direction }]}>
      {Array.from({ length: steps }, (_, i) => {
        const selected = i === value;
        const look = selectionLook(t, 'segment', selected);
        return (
          <View key={i} style={styles.flex}>
            <Pressable48 testID={`${testID}.${i}`} onPress={() => onChange(i)} accessibilityLabel={`${i + 1}/${steps}`} accessibilityState={{ selected }} visualStyle={[styles.step, look]}>
              <PGText step="label" numeric weight={look.fontWeight}>{String(i + 1)}</PGText>
            </Pressable48>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: PEBBLE.spacing.chip.gapBetweenDp },
  chip: { minHeight: PEBBLE.components.chip.heightDp, paddingVertical: VISUAL_PAD_Y, borderRadius: PILL, paddingHorizontal: PEBBLE.components.chip.padXDp, alignItems: 'center', justifyContent: 'center' },
  track: { minHeight: PEBBLE.components.segmented.heightDp, paddingHorizontal: SEGMENT_PAD, borderWidth: BORDER_DP, alignItems: 'stretch' },
  segment: { minHeight: PEBBLE.components.segmented.heightDp - 2 * SEGMENT_PAD, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row' },
  step: { minHeight: PEBBLE.components.segmented.heightDp - 2 * SEGMENT_PAD, paddingVertical: VISUAL_PAD_Y, borderRadius: PILL, alignItems: 'center', justifyContent: 'center' },
});
