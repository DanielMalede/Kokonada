// Glass (T-20): a translucent panel with a blur of 18 and a saturate of 1.3 over whatever the ink canvas drew behind it.
// Used only on tiles, the secondary CTA, the tab bar, sheets and dialogs, never as a full-screen background. When blur is
// off (battery saver, a device that cannot) the panel keeps its look with a fallback fill and no blur at all.
import type { Skia, SkPath } from '@shopify/react-native-skia';
import { compositeOver, contrastOn, hexToRgb255, srgbToHex, type Colour } from '../color/colour';
import type { Theme } from '../color/mood';
import { FIELD_PEAK_ALPHA, inkPixel, paletteHexes } from '../ink/inkModel';
import type { PGEnv } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';

/** The five places glass may appear: the id a component passes, and the contract's own word for it. */
export const GLASS_USAGES = [
  { id: 'tiles', label: 'tiles' },
  { id: 'secondaryCta', label: 'secondary CTA' },
  { id: 'tabBar', label: 'tab bar' },
  { id: 'sheets', label: 'sheets' },
  { id: 'dialogs', label: 'dialogs' },
] as const;
export type GlassUsage = (typeof GLASS_USAGES)[number]['id'];

/** The layers that sit over scrolling content or over other panels. They paint their own sheet fill and never the canvas. */
export const OVERLAY_USAGES: readonly GlassUsage[] = ['sheets', 'dialogs', 'tabBar'];
export const isOverlayUsage = (usage: GlassUsage): boolean => OVERLAY_USAGES.includes(usage);

export type GlassSpec = {
  /** blur: the canvas blurs the backdrop behind the panel. fallback: a flat translucent fill. solid: an overlay's own sheet fill. */
  kind: 'blur' | 'fallback' | 'solid';
  blurDp: number;
  saturate: number;
  fill: PGEnv['t']['glass']['fill'] | PGEnv['t']['glass']['fallbackFill'];
  sheetFill: Colour;
  /** The ground colour laid under the fill, at the least alpha that keeps text.3 at 4.5:1 over the brightest ink (0 for an overlay, which paints its own sheet). */
  scrim: Colour;
};

export type Fill = { base?: Colour; gradient?: { from: Colour; to: Colour } };
type LookName = 'blur' | 'fallback';

/** The 4 by 5 colour matrix of an SVG/CSS saturate(s), row-major as Skia reads it. */
export function saturateMatrix(s: number): number[] {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

const themeOf = (t: PGEnv['t']): Theme => (t === PEBBLE.themes.day ? 'day' : 'night');
const scrimCache: Partial<Record<string, number>> = {};
const MIN_TEXT_CONTRAST = 4.5;
const SCRIM_STEPS = 24;

type Rgb = readonly [number, number, number];
const unit01 = (hex: string): Rgb => { const c = hexToRgb255(hex); return [c[0] / 255, c[1] / 255, c[2] / 255]; };

/**
 * The least alpha of the ground colour that, laid under a fill's base and sheen, keeps text.1, .2 and .3 at 4.5:1 over every
 * backdrop given, at both ends of the sheen. Found by bisection; 0 when none is needed.
 */
export function leastScrim(t: PGEnv['t'], fill: Fill, backdrops: readonly Rgb[]): number {
  const ends = fill.gradient ? [fill.gradient.from, fill.gradient.to] : [null];
  const holds = (alpha: number): boolean => backdrops.every((rgb) => {
    let under: Colour = { hex: srgbToHex(rgb) };
    if (alpha > 0) under = { hex: srgbToHex(compositeOver({ hex: t.ground.hex, alpha }, under)) };
    if (fill.base) under = { hex: srgbToHex(compositeOver(fill.base, under)) };
    return ends.every((end) => {
      const top = end ? { hex: srgbToHex(compositeOver(end, under)) } : under;
      return ([1, 2, 3] as const).every((k) => contrastOn(t.text[k], top) >= MIN_TEXT_CONTRAST);
    });
  });
  if (holds(0)) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < SCRIM_STEPS; i++) {
    const mid = (lo + hi) / 2;
    if (holds(mid)) hi = mid; else lo = mid;
  }
  return hi;
}

/**
 * The ground scrim under a glass tile (T-10, text on glass): a tile is translucent, so over the brightest ink the field can
 * show (every colour of every palette, at the field's peak, outside the quiet bands) its text would fall under 4.5:1. The
 * blur look is held over the ink both raw and saturated, because the View paints its fill before (and whether or not) the
 * canvas blurs what is behind it.
 */
function scrimAlpha(t: PGEnv['t'], look: LookName, fill: Fill): number {
  const theme = themeOf(t);
  const key = `${theme}.${look}`;
  const cached = scrimCache[key];
  if (cached !== undefined) return cached;
  const m = saturateMatrix(PEBBLE.elevation.glassBlur.saturate);
  const backdrops: Rgb[] = [];
  for (const hex of paletteHexes(theme, 'mood')) {
    const ink = unit01(inkPixel(theme, unit01(hex) as [number, number, number], FIELD_PEAK_ALPHA[theme], 0));
    backdrops.push(ink);
    const row = (r: number) => Math.min(1, Math.max(0, m[r * 5] * ink[0] + m[r * 5 + 1] * ink[1] + m[r * 5 + 2] * ink[2]));
    if (look === 'blur') backdrops.push([row(0), row(1), row(2)]);
  }
  const result = leastScrim(t, fill, backdrops);
  scrimCache[key] = result;
  return result;
}

/** The scrim colour of a look (the blur fill or the fallback fill) in a theme: the ground at the least alpha that holds text. */
export function glassScrim(t: PGEnv['t'], look: LookName): Colour {
  const fill = (look === 'blur' ? t.glass.fill : t.glass.fallbackFill) as Fill;
  return { hex: t.ground.hex, alpha: scrimAlpha(t, look, fill) };
}

export function glassSpec(env: Pick<PGEnv, 't' | 'blur'>, usage: GlassUsage): GlassSpec {
  if (!GLASS_USAGES.some((u) => u.id === usage)) throw new Error(`glass is not used on "${usage}": only on ${PEBBLE.elevation.glassOnlyOn.join(', ')}`);
  const g = env.t.glass;
  if (isOverlayUsage(usage)) return { kind: 'solid', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill, scrim: { hex: env.t.ground.hex, alpha: 0 } };
  if (!env.blur) return { kind: 'fallback', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill, scrim: glassScrim(env.t, 'fallback') };
  return { kind: 'blur', blurDp: PEBBLE.elevation.glassBlur.radiusDp, saturate: PEBBLE.elevation.glassBlur.saturate, fill: g.fill, sheetFill: g.fallbackSheetFill, scrim: glassScrim(env.t, 'blur') };
}

/** The live offset of the list a tile is in. `toJSON` is its id: the surface compares tiles as JSON, and an offset is not a change of the tile. */
export type GlassScrollLink = { readonly id: string; readonly offset: { value: number }; toJSON(): string };

/** A tile's place: on the surface, or, with a `link`, where it is when that list is at offset 0, cut to the list's own box. */
export type GlassRect = {
  x: number; y: number; width: number; height: number; radius: number; usage: GlassUsage;
  link?: GlassScrollLink; clipTop?: number; clipBottom?: number;
};

export type Tile = { x: number; y: number; width: number; height: number; radius: number; clipTop?: number; clipBottom?: number };
/** `top` and `bottom` are the corner radii. */
export type PlacedTile = { x: number; y: number; width: number; height: number; top: number; bottom: number };

/** Where a tile is when its list has scrolled by `offset`, cut to the list; null once it left. A cut loses its rounding, so the glass never shows outside the tile. */
export function placeTile(tile: Tile, offset: number): PlacedTile | null {
  'worklet';
  const y = tile.y - offset;
  const end = y + tile.height;
  const from = tile.clipTop === undefined ? y : Math.max(y, tile.clipTop);
  const to = tile.clipBottom === undefined ? end : Math.min(end, tile.clipBottom);
  if (to <= from) return null;
  const r = Math.min(tile.radius, tile.width / 2, tile.height / 2);
  return { x: tile.x, y: from, width: tile.width, height: to - from, top: Math.max(0, r - (from - y)), bottom: Math.max(0, r - (end - to)) };
}

/** The part of Skia the clip needs: the real Skia, or a test's. */
export type ClipSkia = Pick<typeof Skia, 'PathBuilder'>;
export type MovingTile = Tile & { offset: { value: number } | null };

/** One path around every tile at its place now. One clip means one backdrop blur for all of them, however many there are. */
export function glassClip(skia: ClipSkia, tiles: readonly MovingTile[]): SkPath {
  'worklet';
  const path = skia.PathBuilder.Make();
  for (const tile of tiles) {
    const p = placeTile(tile, tile.offset === null ? 0 : tile.offset.value);
    if (p === null) continue;
    const top = { x: p.top, y: p.top };
    const bottom = { x: p.bottom, y: p.bottom };
    path.addRRect({ rect: { x: p.x, y: p.y, width: p.width, height: p.height }, topLeft: top, topRight: top, bottomRight: bottom, bottomLeft: bottom });
  }
  return path.build();
}

type Screen = { width: number; height: number };

/** A tile or pill that covers (nearly) the whole screen is a background. */
const BACKGROUND_COVER = 0.85;
export function isFullScreenBackground(rect: Pick<GlassRect, 'x' | 'y' | 'width' | 'height'>, screen: Screen): boolean {
  return rect.width >= screen.width * BACKGROUND_COVER && rect.height >= screen.height * BACKGROUND_COVER;
}

/** The panels the ink canvas must draw glass behind, by id. A background-sized panel or an overlay is refused; the View keeps its own fill. */
export class GlassRegistry {
  private readonly map = new Map<string, GlassRect>();
  constructor(private screen: Screen) {}

  resize(screen: Screen): void {
    this.screen = screen;
  }

  set(id: string, rect: GlassRect): boolean {
    if (isOverlayUsage(rect.usage) || isFullScreenBackground(rect, this.screen)) {
      this.map.delete(id);
      return false;
    }
    this.map.set(id, rect);
    return true;
  }

  remove(id: string): void {
    this.map.delete(id);
  }

  rects(): Array<GlassRect & { id: string }> {
    return [...this.map.entries()].map(([id, r]) => ({ id, ...r }));
  }
}
