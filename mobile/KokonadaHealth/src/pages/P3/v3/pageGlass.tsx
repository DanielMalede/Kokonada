// The glass pieces of the four pages, as the prototype draws them: `.pill.gs` (40dp, 14sp 500, a gap of 6, padding 0 16), the
// round transport button, the 18dp-corner row card (`.ab.gs`, `.row.gs`, `.note`) and the segmented pill. Every one is a
// GlassPanel (the blurred glass over the ink, or the fallback fill) inside a 48dp pressable, so the glass is the prototype's
// and the touch target is on the view bounds (R-05); the control edge is the control border token, not the panel's.
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { rgbaString } from '../../../design/pg/color/colour';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { PILL } from '../../../design/pg/components/metrics';
import { GlassButton, Row, RowGroup } from '../../../app/ui/primitives';

/** `.grp.gs` and `.row` are the components lane's `RowGroup` and `Row`. */
export const GlassGroup = RowGroup;
export function GlassRow({ title, sub, lead, trail, onPress, accessibilityLabel, testID }: {
  title: string; sub?: string; lead?: React.ReactNode; trail?: React.ReactNode; first?: boolean; onPress?: () => void; accessibilityLabel?: string; testID?: string;
}) {
  return <Row testID={testID} title={title} sub={sub} leading={lead} trailing={trail} onPress={onPress} accessibilityLabel={accessibilityLabel} />;
}

export const PILL_HEIGHT = 40;
/** The radius of the prototype's row cards, notes and the why row (L178: 16 for a note, 18 for a row and the why row). */
export const CARD_RADIUS = 18;

export function useControlBorder(): string {
  return rgbaString(usePG().t.controlBorder);
}

type PillProps = {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
  /** Drawn before / after the label, in reading order. */
  before?: React.ReactNode;
  after?: React.ReactNode;
  /** Replaces the label's step (a 12sp letter-spaced pill). */
  size?: number;
  weight?: number;
  letterSpacing?: number;
  disabled?: boolean;
  /** The gap between the parts (default 6) and the padding before the first (default 16): the back pill is 2 and 10. */
  gap?: number;
  padStart?: number;
  style?: StyleProp<ViewStyle>;
};

/** A glass pill: 40dp drawn inside the 48dp pressable. */
export function GlassPill({ label, onPress, accessibilityLabel, testID, before, after, size, weight = 500, letterSpacing, disabled, gap = 6, padStart = 16, style }: PillProps) {
  const border = useControlBorder();
  return (
    <Pressable48 testID={testID} onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel ?? label} style={style}>
      <GlassPanel usage="secondaryCta" radius={PILL} style={{ height: PILL_HEIGHT, paddingEnd: 16, paddingStart: padStart, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap, borderColor: border }}>
        {before}
        <PGText step="label" weight={weight} style={{ ...(size ? { fontSize: size, lineHeight: size * 1.45 } : null), ...(letterSpacing ? { letterSpacing } : null) }}>{label}</PGText>
        {after}
      </GlassPanel>
    </Pressable48>
  );
}

/** A card on tile glass (`.gs.tile`, `.row.gs`, `.note.gs`, `.ab.gs`): the glass behind the group of text it holds. */
export function GlassCard({ children, radius = CARD_RADIUS, style, testID }: { children?: React.ReactNode; radius?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <GlassPanel usage="tiles" radius={radius} testID={testID} style={style}>{children}</GlassPanel>;
}

/** A pressable card: a glass tile inside a pressable of at least 48dp. */
export function GlassCardButton({ children, radius = CARD_RADIUS, style, onPress, accessibilityLabel, testID }: { children: React.ReactNode; radius?: number; style?: StyleProp<ViewStyle>; onPress: () => void; accessibilityLabel: string; testID?: string }) {
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={accessibilityLabel} style={{ alignSelf: 'stretch' }} visualStyle={{ alignSelf: 'stretch' }}>
      <GlassPanel usage="tiles" radius={radius} style={[{ minHeight: 48 }, style]}>{children}</GlassPanel>
    </Pressable48>
  );
}


/** `.cta.gs`: a full-width glass pill of 50dp whose label may carry a quieter second part ("ואיך עכשיו? · לסמן על הלוח, לא חובה"). */
export function GlassCta({ label, sub, onPress, testID }: { label: string; sub?: string; onPress: () => void; testID?: string }) {
  const border = useControlBorder();
  if (!sub) return <GlassButton size="cta" testID={testID} label={label} onPress={onPress} />;
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={label} style={{ alignSelf: 'stretch' }} visualStyle={{ alignSelf: 'stretch' }}>
      <GlassPanel usage="secondaryCta" radius={PILL} style={{ minHeight: 50, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, borderColor: border }}>
        <PGText step="label" weight={500} style={{ fontSize: 16, lineHeight: 22 }}>{label}</PGText>
        {sub ? <PGText step="label" tone={2} weight={400}>{sub}</PGText> : null}
      </GlassPanel>
    </Pressable48>
  );
}

export function useHairline(): string {
  return rgbaString(usePG().t.hairline);
}
