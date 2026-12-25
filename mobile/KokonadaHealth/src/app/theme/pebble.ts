// Pebble & Glass tokens for the v3 screens, read from track 1's generated module (src/design/pg/tokens/pebble.generated.ts,
// generated from design-tokens/pebble.tokens.json, the token contract). This file holds no value of its own (MB-412): it
// gives the screens the flat names they were built against, each one a token, so the module and the contract cannot drift.
import { rgbaString } from '../../design/pg/color/colour';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import type { BodyState } from '../../net/wire';
import type { MoodAnchor } from '../../state/v3/pebbleFace';

export type Rgba = string | { hex: string; alpha: number };
export type ThemeName = 'night' | 'day';
export type Tri = { p: string; s: string; a: string };

type Colour = { readonly hex: string; readonly alpha?: number };
/** A token colour as the screens read it: '#RRGGBB' when opaque, {hex, alpha} when not. */
const col = (c: Colour): Rgba => (c.alpha === undefined ? c.hex : { hex: c.hex, alpha: c.alpha });
const hexOf = (c: Colour): string => c.hex;

function themeOf(name: ThemeName) {
  const t = PEBBLE.themes[name];
  return {
    ground: hexOf(t.ground),
    text1: col(t.text[1]),
    text2: col(t.text[2]),
    text3: col(t.text[3]),
    hairline: col(t.hairline),
    scrim: col(t.scrim),
    glassBorder: col(t.glass.border),
    sheetFill: col(t.glass.fallbackSheetFill),
    controlBorder: col(t.controlBorder),
    focusRing: col(t.focusRing),
    primaryFill: col(t.primary.fill),
    primaryText: col(t.primary.text),
    primaryDisabledBorder: col(t.primary.disabled.border),
    primaryDisabledText: col(t.primary.disabled.text),
    chipFill: col(t.selected.chipFill),
    selectedRing: col(t.selected.ring),
    noticeFill: col(t.disclosureNotice.fill),
    noticeText: col(t.disclosureNotice.text),
    noticeBorder: col(t.disclosureNotice.border),
    coachFill: col(t.coach.fill),
    neutral: { p: hexOf(t.neutralPalette.p), s: hexOf(t.neutralPalette.s), a: hexOf(t.neutralPalette.a) },
  };
}

export const themes = { night: themeOf('night'), day: themeOf('day') } as const;

function trisOf<K extends string>(table: Record<K, Record<ThemeName, Tri>>, theme: ThemeName): Record<K, Tri> {
  const out = {} as Record<K, Tri>;
  for (const k of Object.keys(table) as K[]) out[k] = table[k][theme];
  return out;
}
const ANCHORS = PEBBLE.color.mood.anchors as unknown as Record<MoodAnchor, Record<ThemeName, Tri>>;
const BODY = PEBBLE.color.mood.body as unknown as Record<BodyState, Record<ThemeName, Tri>>;

export const moodColors: Record<ThemeName, Record<MoodAnchor, Tri>> = { night: trisOf(ANCHORS, 'night'), day: trisOf(ANCHORS, 'day') };
export const bodyColors: Record<ThemeName, Record<BodyState, Tri>> = { night: trisOf(BODY, 'night'), day: trisOf(BODY, 'day') };

const L = PEBBLE.layout;
const SP = PEBBLE.spacing;
const R = PEBBLE.radius;
const SCALE = SP.scale;
const TYPE = PEBBLE.typography;
const size = (step: keyof typeof TYPE.scale) => TYPE.scale[step].sizeSp['100%'];

export const layout = {
  touchTargetMin: L.touchTargetMin, ctaMinHeight: L.cta.minHeightDp, screenTop: L.screenPadding.top, screenX: L.screenPadding.x,
  screenXSmall: L.screenPadding.xSmall, gap: L.screenPadding.gap, plateMin: L.plate.minDiameterDp, plateMax: L.plate.maxDiameterDp,
  dotSize: L.plate.dotSizeDp, tabBarBottom: L.tabBar.bottomDp, tabBarWidth: L.tabBar.widthDp, tabBarHeight: L.tabBar.heightDp,
} as const;
export const spacing = {
  row: { padX: SP.row.padXDp, padY: SP.row.padYDp, minHeight: SP.row.minHeightDp, gap: SP.row.gapDp },
  sheet: { padTop: SP.sheet.padTopDp, padX: SP.sheet.padXDp, padBottom: SP.sheet.padBottomDp, gap: SP.sheet.gapDp },
  dialog: { pad: SP.dialog.padDp, marginX: SP.dialog.marginXDp, gap: SP.dialog.gapDp },
  chip: { padX: SP.chip.padXDp, gap: SP.chip.gapBetweenDp },
} as const;
export const radius = {
  pill: R.pill, sheetTop: R.sheetTop, dialog: R.dialog, group: R.group, tile: R.tile, toast: R.toast, note: R.note,
  banner: R.offlineBanner, notice: R.disclosureNotice, focusRing: R.focusRing, checkbox: R.checkbox,
} as const;
/** spacing.scale [0,2,4,8,12,16,20,24,32,40,48,64,80], by value. */
export const space = {
  s2: SCALE[1], s4: SCALE[2], s8: SCALE[3], s12: SCALE[4], s16: SCALE[5], s20: SCALE[6], s24: SCALE[7], s32: SCALE[8],
  s40: SCALE[9], s48: SCALE[10], s64: SCALE[11], s80: SCALE[12],
} as const;
/** Line widths: a hairline and a glass edge (the chip border's 1px), the selected ring. */
export const stroke = { hairline: parseFloat(PEBBLE.components.chip.border), ring: PEBBLE.components.selectedState.ringWidthDp } as const;
/** The bottom inset a scrolling screen keeps clear of the tab bar: tabBar.bottomDp + heightDp + a 40dp gap (spacing.scale). */
export const tabBarClearance = L.tabBar.bottomDp + L.tabBar.heightDp + SCALE[9];
export const type = {
  caption: size('caption'), label: size('label'), body: size('body'), title: size('title'), voiceS: size('voice.s'),
  voiceM: size('voice.m'), voiceL: size('voice.l'), notice: TYPE.extra.disclosureNotice, rowCaption: TYPE.extra.rowCaption,
  legalList: TYPE.extra.legalList, families: { ui: TYPE.families.ui, voice: TYPE.families.voice },
} as const;
export const motion = { toastMinVisibleMs: PEBBLE.motion.toast.minVisibleMs, reducedScreenCrossfadeMs: PEBBLE.motion.reducedMotion.screenTransition.durationMs } as const;

/** '#RRGGBB' or {hex, alpha} → a colour React Native accepts. */
export function rgba(c: Rgba): string {
  if (typeof c === 'string') return c;
  return rgbaString(c, c.alpha);
}
