// The list of the prototype: a section head (.lbl :147), a glass group (.grp.gs :48) and its rows (.row :49-51, :118), with a
// hairline between two rows and none around them. A row is one press of at least 52dp that colours while it is held (:117).
import React, { createContext, useContext } from 'react';
import { StyleSheet, View, type AccessibilityRole, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';
import { rgbaString } from '../color/colour';
import { GlassPanel } from '../glass/GlassPanel';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGGlyph } from './PGGlyph';
import { PGText } from './PGText';
import { Pressable48 } from './Pressable48';
import { SwitchTrack, toggleValueText } from './Toggle';
import { BORDER_DP, HUGE_TEXT, LARGE_TEXT, OFF_OPACITY, RING_DP, SPACE, WEIGHT_MEDIUM } from './metrics';

const R = PEBBLE.spacing.row;
const EXTRA = PEBBLE.typography.extra;
/** .lbl: 12.5/500, .03em, 6 above and beside it, 4 closer to its group than the screen's gap. */
const HEAD = { sizeSp: 12.5, lineHeight: 12.5 * 1.45, letterSpacing: 12.5 * 0.03, inset: 6, pull: -4 };
/** .row small: 13 on 1.4. */
const SUB = { fontSize: EXTRA.rowCaption, lineHeight: EXTRA.rowCaption * 1.4 };
const CHEVRON = { sizeDp: 18, opacity: 0.55 };
/** The archive's cards, which are rows of their own (radius 18). */
const CARD_RADIUS_DP = 18;

const InGroup = createContext(false);
/** True under a RowGroup: the group draws the hairlines. */
export const useInRowGroup = () => useContext(InGroup);

export function SectionHead({ children, style, testID }: { children: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[styles.head, style]}>
      <PGText step="caption" tone={3} weight={WEIGHT_MEDIUM} testID={testID} accessibilityRole="header" style={styles.headText}>{children}</PGText>
    </View>
  );
}

export function Hairline({ style }: { style?: StyleProp<ViewStyle> }) {
  const { t } = usePG();
  return <View testID="hairline" pointerEvents="none" style={[styles.hairline, { backgroundColor: rgbaString(t.hairline) }, style]} />;
}

/** A glass panel of rows. Falsy children take no hairline; a child that may render nothing should be left out by its parent. */
export function RowGroup({ children, radius = PEBBLE.radius.group, style, testID }: { children?: React.ReactNode; radius?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const rows = React.Children.toArray(children);
  return (
    <GlassPanel usage="tiles" radius={radius} testID={testID} style={style}>
      <InGroup.Provider value>
        {rows.map((row, i) => <React.Fragment key={i}>{i > 0 ? <Hairline /> : null}{row}</React.Fragment>)}
      </InGroup.Provider>
    </GlassPanel>
  );
}

export type RowProps = {
  /** `leading` is a 40dp cover: from 130% text the end part takes a line of its own, under the words (.fsL .row:has(>.art) :210). */
  cover?: boolean;
  /** At 200% text the end part goes under the text (.t200 .row:has(.sw) :204). */
  wrapEnd?: boolean;
  title: string;
  sub?: string;
  /** Text at the row's end (.t2, 14), under the title from 130% text. */
  value?: string;
  /** Before the text: a pebble, a tile, a picture. */
  leading?: React.ReactNode;
  /** After the text: a switch, a glass pill, a mark. */
  trailing?: React.ReactNode;
  /** The arrow of a row that opens something. Default: on when it is pressed and has nothing else at its end. */
  chevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** A row on glass of its own (the archive's moments), not in a group. */
  card?: boolean;
  /** Under the sub line, inside the text column. */
  children?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  accessibilityValue?: { text?: string };
};

export function Row({ cover, wrapEnd, title, sub, value, leading, trailing, chevron, onPress, disabled, card, children, testID, accessibilityLabel, accessibilityRole, accessibilityState, accessibilityValue }: RowProps) {
  const { fontScale } = usePG();
  const wrap = fontScale >= HUGE_TEXT && wrapEnd;
  const under = fontScale >= LARGE_TEXT && !!cover && (trailing !== undefined || value !== undefined);
  const stack = fontScale >= LARGE_TEXT && value !== undefined && !under;
  const arrow = chevron ?? (!!onPress && trailing === undefined && value === undefined);
  const end = (
    <>
      {value !== undefined ? <PGText step="label" tone={2} style={stack || under ? styles.start : styles.value}>{value}</PGText> : null}
      {trailing}
      {arrow ? <PGGlyph name="chevron" sizeDp={CHEVRON.sizeDp} opacity={CHEVRON.opacity} testID={testID ? `${testID}.chevron` : undefined} /> : null}
    </>
  );
  const inner = (
    <>
      {leading}
      <View style={[styles.text, wrap ? styles.textWrap : null, stack ? styles.textStack : null]}>
        <PGText step="body" weight={WEIGHT_MEDIUM} style={styles.start}>{title}</PGText>
        {sub ? <PGText step="label" tone={2} style={[styles.start, SUB]}>{sub}</PGText> : null}
        {children}
      </View>
      {under ? <View testID={testID ? `${testID}.end` : undefined} style={styles.coverEnd}>{end}</View> : end}
    </>
  );
  const look = [styles.row, wrap || under ? styles.wrap : null, stack ? styles.stack : null, disabled ? styles.off : null];
  const row = onPress ? (
    <Pressable48 testID={testID} onPress={onPress} disabled={disabled} scaleOnPress={false} colourOnPress accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? (sub ? `${title}, ${sub}` : title)} accessibilityState={accessibilityState} accessibilityValue={accessibilityValue} style={styles.stretch} visualStyle={look}>
      {inner}
    </Pressable48>
  ) : <View testID={testID} style={look}>{inner}</View>;
  return card ? <GlassPanel usage="tiles" radius={CARD_RADIUS_DP}>{row}</GlassPanel> : row;
}

/** A row whose whole width is the switch (role switch, "פועל" / "כבוי"). */
export function ToggleRow({ title, sub, value, onChange, disabled, card, testID = 'toggle-row', children }: {
  title: string; sub?: string; value: boolean; onChange: (next: boolean) => void; disabled?: boolean; card?: boolean; testID?: string; children?: React.ReactNode;
}) {
  return (
    <Row wrapEnd title={title} sub={sub} testID={testID} card={card} disabled={disabled} onPress={() => onChange(!value)} trailing={<SwitchTrack value={value} testID={testID} />}
      accessibilityLabel={sub ? `${title}, ${sub}` : title} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityValue={{ text: toggleValueText(value) }}>
      {children}
    </Row>
  );
}

/** A choice of one: the ring, and a dot in it when it is the one. */
export function RadioMark({ on }: { on: boolean }) {
  const { t } = usePG();
  return (
    <View pointerEvents="none" style={[styles.radio, { borderColor: rgbaString(t.text[on ? 1 : 2]) }]}>
      {on ? <View testID="radio-dot" style={[styles.radioDot, { backgroundColor: rgbaString(t.text[1]) }]} /> : null}
    </View>
  );
}

/** A cover in a row (.art :640). */
const COVER_DP = 40;
const RADIO_DP = 22;
const RADIO_DOT_DP = 10;
const styles = StyleSheet.create({
  head: { marginTop: HEAD.inset, marginHorizontal: HEAD.inset, marginBottom: HEAD.pull },
  headText: { fontSize: HEAD.sizeSp, lineHeight: HEAD.lineHeight, letterSpacing: HEAD.letterSpacing, textAlign: 'left' },
  hairline: { height: BORDER_DP, alignSelf: 'stretch' },
  stretch: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: R.gapDp, minHeight: R.minHeightDp, paddingHorizontal: R.padXDp, paddingVertical: R.padYDp },
  off: { opacity: OFF_OPACITY },
  text: { flex: 1 },
  textWrap: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  wrap: { flexWrap: 'wrap' },
  coverEnd: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: R.gapDp, paddingStart: COVER_DP + R.gapDp },
  textStack: { flex: 0 },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: SPACE.s4 },
  start: { textAlign: 'left' },
  value: { flexShrink: 1, textAlign: 'right' },
  radio: { width: RADIO_DP, height: RADIO_DP, borderRadius: RADIO_DP / 2, borderWidth: RING_DP, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: RADIO_DOT_DP, height: RADIO_DOT_DP, borderRadius: RADIO_DOT_DP / 2 },
});
