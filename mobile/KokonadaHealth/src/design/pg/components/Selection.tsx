// "Selected" in one place (R-03, T-04): a 1.5dp ring plus a translucent fill, bold (600), never the primary fill. Chip,
// segmented control (set length, direction) draw it through selectionLook; the five-step diversity bar is
// the prototype's own stepped track, a filled line and a dot that grows.
import React from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { useFollow } from '../motion/anim';
import { usePG, type PGEnv } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { ChosenFill } from './ChosenFill';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { STEP_OFF } from './paint';
import { BORDER_DP, HIT_DP, OFF_OPACITY, PILL, RING_DP, VISUAL_PAD_Y, WEIGHT_MEDIUM, WEIGHT_STRONG } from './metrics';

/** The mark on a chosen chip of a multi-select group (the prototype's ::before, a gap of 6 before the label). */
const CHECK = '\u2713';
const NO = '\u2298';

/** A chip that cannot be chosen (:1232); the other controls that are off keep the shared 0.45. */
const CHIP_OFF_OPACITY = 0.4;

type Kind = 'chip' | 'segment';
type ThemeTokens = PGEnv['t'];

export type SelectionLook = {
  borderWidth: number;
  borderColor: string;
  backgroundColor: string;
  fontWeight: number | undefined;
};

/** The chosen fill, whether or not it is chosen now: ChosenFill fades it. */
const chosenFill = (t: ThemeTokens, kind: Kind): string => rgbaString(t.selected[kind === 'chip' ? 'chipFill' : 'segmentFill']);
/** The ring and nothing else: the fill is ChosenFill's. */
const ringOf = (look: SelectionLook) => ({ borderWidth: look.borderWidth, borderColor: look.borderColor });

export function selectionLook(t: ThemeTokens, kind: Kind, selected: boolean): SelectionLook {
  if (selected) {
    return {
      borderWidth: RING_DP,
      borderColor: rgbaString(t.selected.ring),
      backgroundColor: chosenFill(t, kind),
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

export type ChipProps = { label: string; selected: boolean; onPress: () => void; testID?: string; disabled?: boolean; accessibilityLabel?: string; style?: StyleProp<ViewStyle>; /** One of several that can be chosen together: the chosen ones carry a check. */ multi?: boolean; /** A style to leave out (.chip.nox :75): a struck circle, faint until it is chosen. */ exclude?: boolean };

export function Chip({ label, selected, onPress, testID = 'chip', multi = false, exclude = false, disabled, accessibilityLabel, style }: ChipProps) {
  const { t } = usePG();
  const look = selectionLook(t, 'chip', selected);
  /** One of several that may stand together is a checkbox (:1232, :1265); a single choice is a pressed button (:948). */
  const several = multi || exclude;
  const mark = exclude ? NO : multi && selected ? CHECK : null;
  return (
    <Pressable48 testID={testID} onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel ?? label} accessibilityRole={several ? 'checkbox' : 'button'} accessibilityState={several ? { checked: selected } : { selected }} style={style} visualStyle={[styles.chip, ringOf(look), disabled ? styles.chipOff : null]}>
      <ChosenFill testID={`${testID}.fill`} on={selected} color={chosenFill(t, 'chip')} radius={PILL} borderWidth={look.borderWidth} />
      <View style={styles.chipRow}>
        {mark ? <PGText testID={`${testID}.check`} step="label" weight={look.fontWeight} importantForAccessibility="no" accessibilityElementsHidden style={exclude && !selected ? styles.faint : null}>{mark}</PGText> : null}
        <PGText step="label" weight={look.fontWeight} style={styles.centred}>{label}</PGText>
      </View>
    </Pressable48>
  );
}

export type SegmentItem = { id: string; label: string; /** A second, smaller line (the steer's "next song"). */ sub?: string; disabled?: boolean; accessibilityLabel?: string };
export type SegmentedProps = {
  items: readonly SegmentItem[];
  /** The chosen item, or null when none is (the steer at rest). */
  value: string | null;
  onChange: (id: string) => void;
  /** steer: the playing screen's two-way control (:124-131), 56 high, 15/500. */
  kind?: 'choice' | 'steer';
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

const SEGMENT_PAD = PEBBLE.components.segmented.padDp;

export function Segmented({ items, value, onChange, kind = 'choice', disabled, accessibilityLabel, testID = 'segmented' }: SegmentedProps) {
  const { t, direction, fontScale } = usePG();
  if (items.length < 2 || items.length > 3) throw new Error('a segmented control has two or three columns');
  const steer = kind === 'steer';
  // At 200% text the segments stack as a column (radius 16, each at least 48dp), so the labels never clip.
  const column = fontScale >= PEBBLE.typography.scale.body.sizeSp['200%'] / PEBBLE.typography.scale.body.sizeSp['100%'];
  const corner = column ? PEBBLE.radius.input : PILL;
  const trackCorner = column ? COLUMN_TRACK_RADIUS_DP : PILL;
  return (
    <View
      testID={testID}
      accessibilityRole={steer ? undefined : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      style={disabled ? styles.off : null}
    >
      <GlassPanel usage="tiles" radius={trackCorner} testID={`${testID}.track`} style={[styles.track, steer ? styles.steerTrack : null, column ? styles.columnTrack : null, { direction, flexDirection: column ? 'column' : 'row' }]}>
      {items.map((item) => {
        const selected = item.id === value;
        const look = selectionLook(t, 'segment', selected);
        const off = disabled || item.disabled;
        return (
          <View key={item.id} style={column ? undefined : styles.flex}>
            <Pressable48
              testID={`${testID}.${item.id}`}
              onPress={() => onChange(item.id)}
              accessibilityRole={steer ? 'button' : 'radio'}
              accessibilityLabel={item.accessibilityLabel ?? (item.sub ? `${item.label}, ${item.sub}` : item.label)}
              accessibilityState={{ selected }}
              disabled={off}
              visualStyle={[steer ? styles.steer : styles.segment, ringOf(look), { borderRadius: corner }, item.disabled ? styles.off : null]}
            >
              <ChosenFill testID={`${testID}.${item.id}.fill`} on={selected} color={chosenFill(t, 'segment')} radius={corner} borderWidth={look.borderWidth} />
              <PGText step="label" tone={selected || steer ? 1 : 2} weight={look.fontWeight ?? (steer ? WEIGHT_MEDIUM : undefined)} style={[styles.centred, steer ? styles.steerText : null]}>{item.label}</PGText>
              {item.sub ? <PGText step="caption" tone={steer ? 1 : 2} style={[styles.centred, steer ? styles.steerSub : null]}>{item.sub}</PGText> : null}
            </Pressable48>
          </View>
        );
      })}
      </GlassPanel>
    </View>
  );
}

export type StepBarProps = { steps: number; value: number; onChange: (step: number) => void; accessibilityLabel: string; /** What each step is called; without it, its number. */ stepLabels?: readonly string[]; disabled?: boolean; testID?: string };

/** The stepped track (diversity, .step5 :133-141): a line, filled up to the chosen step, and a 12dp dot on each step, the chosen one 24 and full. */
export function StepBar({ steps, value, onChange, accessibilityLabel, stepLabels, disabled, testID = 'stepBar' }: StepBarProps) {
  const { t, direction } = usePG();
  const inset = `${50 / steps}%` as const; // the line runs from the middle of the first step to the middle of the last
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.bar, { direction }, disabled ? styles.off : null]}>
      <View pointerEvents="none" style={[styles.line, { start: inset, end: inset, backgroundColor: rgbaString(t.hairline) }]}>
        <View testID={`${testID}.fill`} style={[styles.lineFill, { width: `${(100 * value) / (steps - 1)}%`, backgroundColor: rgbaString(t.text[2]) }]} />
      </View>
      {Array.from({ length: steps }, (_, i) => (
        <View key={i} style={styles.flex}>
          <Pressable48 testID={`${testID}.${i}`} onPress={() => onChange(i)} disabled={disabled} accessibilityRole="radio" accessibilityLabel={stepLabels?.[i] ?? `${i + 1}/${steps}`} accessibilityState={{ selected: i === value }} visualStyle={styles.step}>
            <StepDot on={i === value} testID={`${testID}.${i}.dot`} offFill={STEP_OFF} ring={rgbaString(t.text[3])} full={rgbaString({ hex: t.selected.ring.hex })} />
          </Pressable48>
        </View>
      ))}
    </View>
  );
}

/** The chosen dot grows out of the small one in .2 s, and shrinks back into it when another is chosen. */
function StepDot({ on, offFill, ring, full, testID }: { on: boolean; offFill: string; ring: string; full: string; testID: string }) {
  const { motion } = usePG();
  const p = useFollow(on, motion.stepDotMs);
  return (
    <View testID={testID} style={styles.dotBox}>
      <View style={[styles.smallDot, { backgroundColor: offFill, borderColor: ring }]} />
      <Animated.View testID={`${testID}.on`} style={[styles.bigDot, { backgroundColor: full, opacity: p, transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [STEP_SMALL_DP / STEP_BIG_DP, 1] }) }] }]} />
    </View>
  );
}

const STEP_SMALL_DP = 12;
const STEP_BIG_DP = 24;
const STEER_SP = 15;
/** .steer button (:130): both of its lines stand on 1.1. */
const STEER_LINE = 1.1;
const STEER_SUB_SP = 12;
const STEER_SUB_OPACITY = 0.8;
/** .t200 .seg3 (:204): the track turns into a column of its own corner. */
const COLUMN_TRACK_RADIUS_DP = 20;

/** The line between two steps and the edge of a step not reached. */
const LINE_DP = 2;
const styles = StyleSheet.create({
  flex: { flex: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: PEBBLE.spacing.chip.gapBetweenDp },
  chip: { minHeight: PEBBLE.components.chip.heightDp, paddingVertical: VISUAL_PAD_Y, borderRadius: PILL, paddingHorizontal: PEBBLE.components.chip.padXDp, alignItems: 'center', justifyContent: 'center' },
  /** The panel clips to its corner; a segment's focus ring stands outside it. */
  track: { overflow: 'visible', minHeight: PEBBLE.components.segmented.heightDp, paddingHorizontal: SEGMENT_PAD, alignItems: 'stretch', flexShrink: 0 },
  columnTrack: { paddingVertical: SEGMENT_PAD, gap: SEGMENT_PAD },
  steerTrack: { minHeight: PEBBLE.components.segmented.steerHeightDp, gap: SEGMENT_PAD, alignItems: 'center' },
  segment: { minHeight: PEBBLE.components.segmented.heightDp - 2 * SEGMENT_PAD, paddingVertical: VISUAL_PAD_Y, alignItems: 'center', justifyContent: 'center' },
  steer: { minHeight: PEBBLE.components.segmented.steerHeightDp - 2 * SEGMENT_PAD - 2 * BORDER_DP, paddingVertical: SEGMENT_PAD, alignItems: 'center', justifyContent: 'center' },
  steerText: { fontSize: STEER_SP, lineHeight: STEER_SP * STEER_LINE },
  /** .steer button small (:132): 12 at .8 of the button's own text. */
  steerSub: { lineHeight: STEER_SUB_SP * STEER_LINE, opacity: STEER_SUB_OPACITY },
  centred: { textAlign: 'center', flexShrink: 1 },
  off: { opacity: OFF_OPACITY },
  chipOff: { opacity: CHIP_OFF_OPACITY },
  faint: { opacity: 0.5 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: HIT_DP },
  line: { position: 'absolute', height: LINE_DP, borderRadius: LINE_DP },
  lineFill: { height: LINE_DP, borderRadius: LINE_DP },
  step: { minHeight: HIT_DP, alignItems: 'center', justifyContent: 'center' },
  dotBox: { width: STEP_BIG_DP, height: STEP_BIG_DP, alignItems: 'center', justifyContent: 'center' },
  smallDot: { width: STEP_SMALL_DP, height: STEP_SMALL_DP, borderRadius: STEP_SMALL_DP / 2, borderWidth: LINE_DP },
  bigDot: { position: 'absolute', width: STEP_BIG_DP, height: STEP_BIG_DP, borderRadius: STEP_BIG_DP / 2 },
});
