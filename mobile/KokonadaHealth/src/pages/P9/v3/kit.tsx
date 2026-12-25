// The "אישי" area's glass vocabulary, drawn from the prototype's own classes (prototype.html lines 29-45, 168, 305): the
// glass group (.grp.gs: radius 21, a hairline between rows), the row (.row: 17/12 padding, 52 high, a press colour), the
// chevron and the logo tile (.gtile), the cards, the glass and outline buttons, the page scroll. Every screen of this area
// builds from these, so a list looks the same on every page of it. The shared parts (BackBar, SheetHead, SectionHead,
// ToggleRow, Segmented, Glyph, the switch track) come from app/ui/primitives; this file only draws what they do not.
import React, { useContext } from 'react';
import { FlatList, View, type ListRenderItem, type StyleProp, type ViewStyle } from 'react-native';
import { GlassPanel, useGlassScroll } from '../../../design/pg/glass/GlassPanel';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { PGText } from '../../../design/pg/components/PGText';
import { PGGlyph } from '../../../design/pg/components/PGGlyph';
import { EnterView } from '../../../design/pg/motion/Enter';
import { SecondaryButton, WidePill } from '../../../design/pg/components/Buttons';
import { HUGE_TEXT, LARGE_TEXT } from '../../../design/pg/components/metrics';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { layout, radius, rgba, space, spacing, stroke, type } from '../../../app/theme/pebble';
import { PLAIN_BOTTOM, PLAIN_END_FADE, PLAIN_SIDE, SCROLL_TOP_CLEAR, SCROLL_TOP_FADE, CHIP_CAPTION_SIZE, DOT_RADIUS, DOT_SIZE, SWITCH_DIM, TILE_TEXT_LEADING, TILE_TEXT_SIZE } from './metrics';
import { Row as PGRow } from '../../../design/pg/components/Rows';
import { SwitchTrack, toggleValueText } from '../../../design/pg/components/Toggle';
import { useUi } from '../../../app/ui/primitives';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { BannerContext } from '../../../app/ui/surfaceScreen';
import { useQuietFoot } from '../../../design/pg/surface/quietText';

/** The row title is 16/500 (the prototype's `.row b`); its sub line is 13/1.4 (`.row small`). */
export const ROW_TITLE = { size: PEBBLE.typography.scale.body.sizeSp['100%'], weight: PEBBLE.typography.scale.label.weights[1] };
export const ROW_SUB = { size: PEBBLE.typography.extra.rowCaption, line: 1.4 };

/** Plain text at the logical start of the page's direction. */
const START = { textAlign: 'left' } as const;

/**
 * One glass group: its rows, with a hairline between each pair. Inside a sheet or a dialog the shared GlassPanel paints the full
 * glass and asks the canvas for nothing, so the same group serves there.
 */
export function Group({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const { c } = useUi();
  const rows = React.Children.toArray(children).filter(Boolean);
  const inner = rows.map((row, i) => (
    <View key={i} style={i > 0 ? { borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline) } : null}>{row}</View>
  ));
  return (
    <GlassPanel usage="tiles" radius={radius.group} testID={testID ?? 'group'} style={{ alignSelf: 'stretch' }}>
      {inner}
    </GlassPanel>
  );
}

/** I.chev: the trailing arrow of a row, 18dp at 55% (the shared glyph; it points to the end of the page's direction). */
export function Chevron() {
  return <PGGlyph name="chevron" sizeDp={18} opacity={0.55} testID="chev" />;
}

/**
 * A row of a group (`.row`): its text block at the start, `trailing` (a chevron, a switch, a pill) at the end. With
 * `onPress` the whole row is one pressable that takes the press colour; without it, it is a plain row. `lead` is drawn
 * before the text (a logo tile). The accessibility label is the title and its sub line, so a screen reader says what the eye reads (the shared row does the same).
 */
export function Row({ title, sub, onPress, lead, trailing, chevron, testID, role = 'button', state, children, stack, minHeight }: {
  title: string; sub?: string; onPress?: () => void; lead?: React.ReactNode; trailing?: React.ReactNode; chevron?: boolean;
  testID?: string; role?: 'button' | 'switch' | 'radio'; state?: { checked?: boolean; selected?: boolean; disabled?: boolean };
  /** Content under the title block (a segmented control), the row then stacks. */
  children?: React.ReactNode; stack?: boolean; minHeight?: number;
}) {
  // From 130% text a row with a tile and something at its end stands in two lines: the words, then the pill as wide as the row and 48 high;
  // at 200% the tile goes over the words too (prototype .fsL / .fs2 .row:has(.gtile), :209; the same rule as the connect rows, MG-493).
  const scale = usePG().fontScale;
  const big = scale >= LARGE_TEXT && !!lead && !!trailing && !chevron;
  const huge = big && scale >= HUGE_TEXT;
  const body = (
    <>
      <View testID={`${testID ?? 'row'}.head`} style={{ flex: big ? undefined : 1, flexDirection: huge ? 'column' : 'row', alignItems: huge ? 'flex-start' : 'center', gap: space.s12 - space.s2 }}>
        {lead}
        <View style={{ flex: 1 }}>
          <PGText step="label" weight={ROW_TITLE.weight} style={[START, { fontSize: ROW_TITLE.size, lineHeight: ROW_TITLE.size * 1.45 }]}>{title}</PGText>
          {sub ? <PGText step="caption" tone={2} style={[START, { fontSize: ROW_SUB.size, lineHeight: ROW_SUB.size * ROW_SUB.line }]}>{sub}</PGText> : null}
        </View>
      </View>
      {chevron ? <Chevron /> : big ? <WidePill.Provider value>{trailing}</WidePill.Provider> : trailing}
    </>
  );
  const base: ViewStyle = { minHeight: minHeight ?? spacing.row.minHeight, paddingHorizontal: spacing.row.padX, paddingVertical: spacing.row.padY, flexDirection: big ? 'column' : 'row', alignItems: big ? 'stretch' : 'center', justifyContent: 'space-between', gap: spacing.row.gap };
  if (stack) {
    const stacked: ViewStyle = { ...base, flexDirection: 'column', alignItems: 'stretch', gap: space.s8 };
    return <View testID={testID ?? 'row'} style={stacked}><PGText step="label" weight={ROW_TITLE.weight} style={[START, { fontSize: ROW_TITLE.size, lineHeight: ROW_TITLE.size * 1.45 }]}>{title}</PGText>{children}</View>;
  }
  if (!onPress) return <View testID={testID ?? 'row'} style={base}>{body}</View>;
  // The whole row is one 48dp-or-more press that washes while it is held (prototype .row:active, 100 ms; shared Pressable48).
  return (
    <Pressable48 testID={testID ?? 'row'} accessibilityRole={role} accessibilityLabel={sub ? `${title}, ${sub}` : title} accessibilityState={state}
      disabled={state?.disabled} onPress={onPress} scaleOnPress={false} colourOnPress style={{ alignSelf: 'stretch', minHeight: base.minHeight }} visualStyle={base}>
      {body}
    </Pressable48>
  );
}

/** A row of its own on glass (`.row.gs` at radius 20, the vault's Health Connect and strap rows): a tile that is one row. */
export function TileRow({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return <GlassPanel usage="tiles" radius={radius.tile} testID={testID} style={{ alignSelf: 'stretch' }}>{children}</GlassPanel>;
}

/** The glass pill at the end of a row (`.pill.gs`): 40dp drawn inside a 48dp press area. */
export function Pill({ label, onPress, testID, disabled }: { label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  return <SecondaryButton label={label} onPress={onPress} testID={testID} disabled={disabled} />;
}

/** The logo tile (`.gtile`): 36dp, a 1dp dashed edge at text.3, 9px two-line text. `children` replaces the text (the strap's icon). */
export function Tile({ top, bottom, solid, children }: { top?: string; bottom?: string; solid?: boolean; children?: React.ReactNode }) {
  const { c } = useUi();
  return (
    <View testID="tile" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: 36, height: 36, borderRadius: PEBBLE.radius.genreTile, borderWidth: stroke.hairline, borderStyle: solid ? 'solid' : 'dashed', borderColor: rgba(c.text3), alignItems: 'center', justifyContent: 'center' }}>
      {children ?? (
        <>
          <PGText step="caption" tone={3} style={{ fontSize: TILE_TEXT_SIZE, lineHeight: TILE_TEXT_LEADING, textAlign: 'center' }}>{top}</PGText>
          <PGText step="caption" tone={3} style={{ fontSize: TILE_TEXT_SIZE, lineHeight: TILE_TEXT_LEADING, textAlign: 'center' }}>{bottom}</PGText>
        </>
      )}
    </View>
  );
}


/**
 * A page of this area: the screen padding over a clear background (the surface behind it shows through), the glass groups
 * following the scroll. `covered`: a dialog of the page is open over it, so a screen reader does not read what is behind it.
 * `footer` (a page's one primary button) is pinned under the scroll, above where a tab bar would be.
 */
export function PageScroll({ children, testID, covered = false, top, footer, gap = layout.gap, plain = false, pinned = false }: {
  children: React.ReactNode; testID?: string; covered?: boolean; top?: number; footer?: React.ReactNode; gap?: number;
  /** A plain message screen (prototype PLAIN): only the last 24dp of the text fade, above the buttons; nothing at the top. */
  plain?: boolean;
  /** A screen whose one button is pinned at the bottom with the message screens' margins (the app lock, prototype L1041): 30 from the sides, 48 from the bottom. */
  pinned?: boolean;
}) {
  // Under the connection's bar a screen starts lower (.isoff .scr, prototype :44), as the shared ScreenFrame does.
  const banner = useContext(BannerContext);
  const start = top ?? (banner ? UNDER_BANNER_DP : layout.screenTop);
  // The masks of .scr.scroll (:103-107) as ScreenFrame draws them: the list starts 34 down and fades 50 once scrolled; nothing fades at the bottom
  // (these pages have neither a tab bar nor a mini player under them, :104-107). The message screens fade only their last 24.
  const message = plain || pinned;
  const clear = message ? 0 : Math.min(SCROLL_TOP_CLEAR, start);
  const side = message ? PLAIN_SIDE : layout.screenX;
  const footLaidOut = useQuietFoot(!!footer);
  return (
    <EnterView testID={testID} covered={covered}>
      <GlassScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1, marginTop: clear }}
        fadeTop={message ? 0 : SCROLL_TOP_FADE} fadeBottom={plain ? PLAIN_END_FADE : 0}
        contentContainerStyle={{ paddingTop: start - clear, paddingHorizontal: side, paddingBottom: footer ? layout.gap : space.s40, gap }}>
        {children}
      </GlassScrollView>
      {footer ? <View testID="screen-footer" onLayout={footLaidOut} style={{ paddingHorizontal: side, paddingTop: layout.gap, paddingBottom: message ? PLAIN_BOTTOM : space.s24 }}>{footer}</View> : null}
    </EnterView>
  );
}

/**
 * The same page as PageScroll for a long list that must open fast (the open-source licences): a virtualised FlatList with the
 * page's start, edges, fade and gap; `header` is drawn first (the back bar, the title, what comes before the rows), `footer` last.
 */
export function PageList<T>({ data, renderItem, keyExtractor, header, footer, testID, gap = layout.gap }: {
  data: readonly T[]; renderItem: ListRenderItem<T>; keyExtractor: (item: T, index: number) => string;
  header?: React.ReactElement; footer?: React.ReactElement; testID?: string; gap?: number;
}) {
  const glassScroll = useGlassScroll();
  const banner = useContext(BannerContext);
  const start = banner ? UNDER_BANNER_DP : layout.screenTop;
  return (
    <EnterView testID={testID}>
      <FlatList
        {...glassScroll} data={data} renderItem={renderItem} keyExtractor={keyExtractor}
        ListHeaderComponent={header} ListFooterComponent={footer}
        initialNumToRender={8} maxToRenderPerBatch={8} updateCellsBatchingPeriod={32} windowSize={5} removeClippedSubviews
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1, marginTop: SCROLL_TOP_CLEAR }}
        fadingEdgeLength={{ start: SCROLL_TOP_FADE, end: 0 }}
        contentContainerStyle={{ paddingTop: start - SCROLL_TOP_CLEAR, paddingHorizontal: layout.screenX, paddingBottom: space.s40, gap }}
      />
    </EnterView>
  );
}

/** .isoff .scr (:44): the page starts under the connection's bar. */
const UNDER_BANNER_DP = 112;
/** The full-width glass button (`.cta.gs`): 50 high, a pill, 16/500; the secondary of its page. */
export function GlassCta({ label, onPress, disabled, testID, icon, small = false }: { label: string; onPress: () => void; disabled?: boolean; testID?: string; icon?: React.ReactNode; /** The button inside a card: the shared small cta, without an icon (prototype L604, L608, L1028). */ small?: boolean }) {
  if (small) return <SecondaryButton size="small" testID={testID ?? 'glass-cta'} label={label} onPress={onPress} disabled={disabled} />;
  return (
    <Pressable48 testID={testID ?? 'glass-cta'} accessibilityLabel={label} onPress={onPress} disabled={disabled} style={{ alignSelf: 'stretch' }} glassRadius={radius.pill}
      visualStyle={[{ minHeight: layout.ctaMinHeight, flexDirection: 'row', gap: space.s12 - space.s2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s24, opacity: disabled ? 0.45 : 1 }]}>
      <PGText step="label" weight={ROW_TITLE.weight} style={{ fontSize: type.body, lineHeight: type.body * 1.45, textAlign: 'center' }}>{label}</PGText>
      {icon}
    </Pressable48>
  );
}

/** A glass tile (`.gs.tile`: radius 20, 15 by 13 padding): a note, a status card or a block of text with its buttons. */
export function Card({ children, testID, gap = space.s8 }: { children: React.ReactNode; testID?: string; gap?: number }) {
  const pad = { alignSelf: 'stretch' as const, paddingHorizontal: PEBBLE.spacing.tile.padXDp, paddingVertical: PEBBLE.spacing.tile.padYDp, gap };
  return (
    <GlassPanel usage="tiles" radius={radius.tile} testID={testID} style={pad}>
      {children}
    </GlassPanel>
  );
}

/** Body text of a card or page: 14 at text.2 with the prototype's 1.5 line (`font-size:14px;line-height:1.5`). */
export function Para({ children, tone = 2, size = 14, line = 1.5, live, testID, style }: {
  children: React.ReactNode; tone?: 1 | 2 | 3; size?: number; line?: number; live?: boolean; testID?: string; style?: StyleProp<import('react-native').TextStyle>;
}) {
  return (
    <PGText step={size <= 12 ? 'caption' : 'label'} tone={tone} testID={testID} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[START, { fontSize: size, lineHeight: size * line }, style]}>
      {children}
    </PGText>
  );
}

/** A bold line of a card (`<b style="font-weight:500">`): 16/500. */
export function CardTitle({ children, testID }: { children: string; testID?: string }) {
  return <PGText step="label" weight={ROW_TITLE.weight} testID={testID} style={[START, { fontSize: ROW_TITLE.size, lineHeight: ROW_TITLE.size * 1.45 }]}>{children}</PGText>;
}

/** A text link (`.link`: 14 at text.2, underlined, a 48dp press area), at the start of its column. */
export function LinkButton({ label, onPress, testID, centered = false }: { label: string; onPress: () => void; testID?: string; /** In a centred column (the deletion wait): the link stands in the middle. */ centered?: boolean }) {
  const where = centered ? 'center' : 'flex-start';
  return (
    <View style={{ alignItems: where }}>
      <Pressable48 testID={testID ?? 'link'} accessibilityLabel={label} onPress={onPress} scaleOnPress={false} style={{ alignItems: where }} visualStyle={{ minHeight: layout.touchTargetMin, justifyContent: 'center' }}>
        <PGText step="label" tone={2} style={[START, { textDecorationLine: 'underline' }]}>{label}</PGText>
      </Pressable48>
    </View>
  );
}

/** The full-width outlined button of the page's end (`.cta` with a text.3 edge): 50 high, 16/500, no glass fill. */
export function OutlineCta({ label, onPress, testID, disabled }: { label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  const { c } = useUi();
  return (
    <Pressable48 testID={testID ?? 'outline-cta'} accessibilityLabel={label} onPress={onPress} disabled={disabled} style={{ alignSelf: 'stretch' }}
      visualStyle={{ minHeight: layout.ctaMinHeight, borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: rgba(c.text3), alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s24, opacity: disabled ? 0.45 : 1 }}>
      <PGText step="label" weight={ROW_TITLE.weight} style={{ fontSize: type.body, lineHeight: type.body * 1.45, textAlign: 'center' }}>{label}</PGText>
    </Pressable48>
  );
}

/** A two-column line of a card (`display:grid;grid-template-columns:1fr auto`): a label and its value at the end. */
export function PairRow({ label, value, sub, testID, valueWidth, past }: { label: string; /** What is over: the prototype's quieter ink (`.t3`, L609). */ past?: boolean; value?: string; sub?: string; testID?: string; /** A column of its own for the values, so they all start at one edge (the prototype's grid). */ valueWidth?: `${number}%` }) {
  return (
    <View testID={testID} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s12, alignItems: 'flex-start' }}>
      <View style={{ flex: 1 }}>
        <PGText step="label" tone={past ? 3 : undefined} style={START}>{label}</PGText>
        {sub ? <PGText step="caption" tone={2} style={START}>{sub}</PGText> : null}
      </View>
      {value ? <View style={valueWidth ? { width: valueWidth } : { flexShrink: 1, maxWidth: '55%' }}><PGText step="label" tone={past ? 3 : 2} style={START}>{value}</PGText></View> : null}
    </View>
  );
}

/** A status chip (`.pill.gs` at 28 high, 12px): the consent card's state. */
export function StatusChip({ text, dot, testID }: { text: string; dot?: boolean; testID?: string }) {
  // The dot is the pebble's own accent colour (prototype `data-acc`, L699): the mood's, or the neutral palette's on a legal surface.
  const { palette } = usePG();
  return (
    <GlassPanel usage="secondaryCta" kind="button" radius={radius.pill} style={{ height: 28, paddingHorizontal: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s4 + space.s2, justifyContent: 'center' }}>
      {dot ? <View testID={testID ? `${testID}.dot` : undefined} accessibilityElementsHidden importantForAccessibility="no" style={{ width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_RADIUS, backgroundColor: palette.a }} /> : null}
      <PGText step="caption" weight={400} testID={testID} style={{ fontSize: CHIP_CAPTION_SIZE, lineHeight: CHIP_CAPTION_SIZE * 1.45, textAlign: 'center' }}>{text}</PGText>
    </GlassPanel>
  );
}

/**
 * The shared ToggleRow with one difference the prototype has (`SWR(on, dis)`, L1018 and `.sw[aria-disabled=true]{opacity:.4}`, L163): while
 * `dim` the switch is drawn at 40% but the row stays pressable, because pressing it is how the person is asked for the permission again.
 */
export function DimToggleRow({ title, sub, value, dim, onChange, testID = 'toggle-row' }: {
  title: string; sub?: string; value: boolean; dim: boolean; onChange: () => void; testID?: string;
}) {
  const track = <SwitchTrack value={value} testID={testID} />;
  return (
    <PGRow wrapEnd title={title} sub={sub} testID={testID} onPress={onChange} trailing={dim ? <View testID={`${testID}.dim`} style={{ opacity: SWITCH_DIM }}>{track}</View> : track}
      accessibilityLabel={sub ? `${title}, ${sub}` : title} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityValue={{ text: toggleValueText(value) }} />
  );
}

/** A glass note inside a card (`.gs.note`, min-height 0, 12/1.5): the new-phone warning of the vault (prototype L609). */
export function Note({ children, testID }: { children: string; testID?: string }) {
  return (
    <GlassPanel usage="tiles" radius={radius.note} testID={testID} style={{ paddingVertical: space.s8, paddingHorizontal: space.s12 + space.s2 }}>
      <Para size={12} line={1.5} live>{children}</Para>
    </GlassPanel>
  );
}
