// Glass (T-20): a translucent panel with a blur of 18 and a saturate of 1.3 over whatever the ink canvas drew behind it.
// Used only on tiles, the secondary CTA, the tab bar, sheets and dialogs, never as a full-screen background. When blur is
// off (battery saver, a device that cannot) the panel keeps its look with a fallback fill and no blur at all.
import type { Skia, SkPath } from '@shopify/react-native-skia';
import { compositeOver, contrastOn, hexToRgb255, srgbToHex, type Colour } from '../color/colour';
import { neutralPalette, type Palette, type Theme } from '../color/mood';
import { FIELD_PEAK_ALPHA, inkOpacity, inkPixel, paletteHexes } from '../ink/inkModel';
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
  /** The flat ground scrim for a panel the canvas does not draw behind: the least alpha that keeps text.3 at 4.5:1 over the brightest ink of the palette (0 for an overlay, which paints its own sheet). */
  scrim: Colour;
};

export type Fill = { base?: Colour; gradient?: { from: Colour; to: Colour } };
export type LookName = 'blur' | 'fallback';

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
const MIN_TEXT_CONTRAST = 4.5;
const SCRIM_STEPS = 14;

type Rgb = readonly [number, number, number];
const unit01 = (hex: string): Rgb => { const c = hexToRgb255(hex); return [c[0] / 255, c[1] / 255, c[2] / 255]; };

/** The text levels a surface carries: 1, 2 and 3 on a panel, 1 and 2 on a button or a pill (no label is at 3). */
export type TextLevels = readonly (1 | 2 | 3)[];
const PANEL_TEXT: TextLevels = [3, 2, 1];
export const BUTTON_TEXT: TextLevels = [2, 1];

/** One colour that covers as `scrim` with `base` over it does: what a View paints, since it has one background colour. */
export function scrimUnder(base: Colour | undefined, scrim: Colour): Colour {
  if (!base) return scrim;
  const sa = scrim.alpha ?? 1;
  const ba = base.alpha ?? 1;
  const alpha = ba + sa * (1 - ba);
  const over = hexToRgb255(base.hex);
  const under = hexToRgb255(scrim.hex);
  const rgb = over.map((c, i) => (ba * c + sa * (1 - ba) * under[i]) / alpha / 255);
  return { hex: srgbToHex([rgb[0], rgb[1], rgb[2]]), alpha };
}

/**
 * The least alpha of the ground colour that, laid under a fill's base and sheen, keeps the text levels at 4.5:1 over every
 * backdrop given, at both ends of the sheen. Found by bisection, one backdrop after the other, and gone
 * through again until all of them hold (the 8 bit rounding is not monotone); 0 when none is needed.
 */
export function leastScrim(t: PGEnv['t'], fill: Fill, backdrops: readonly Rgb[], levels: TextLevels = PANEL_TEXT): number {
  const ends = fill.gradient ? [fill.gradient.from, fill.gradient.to] : [null];
  const holds = (alpha: number, rgb: Rgb): boolean => {
    const over = (layers: readonly (Colour | undefined)[]): Colour => layers.reduce<Colour>((under, c) => (c ? { hex: srgbToHex(compositeOver(c, under)) } : under), { hex: srgbToHex(rgb) });
    const scrim = alpha > 0 ? { hex: t.ground.hex, alpha } : undefined;
    // Scrim and base as the one colour a View paints, and as two layers: 8 bits round them to different sides, and text is to hold on both.
    const unders = scrim && fill.base ? [over([scrimUnder(fill.base, scrim)]), over([scrim, fill.base])] : [over([scrim, fill.base])];
    return unders.every((under) => ends.every((end) => {
      const top = end ? { hex: srgbToHex(compositeOver(end, under)) } : under;
      return levels.every((k) => contrastOn(t.text[k], top) >= MIN_TEXT_CONTRAST);
    }));
  };
  let least = 0;
  let raised = true;
  while (raised && least < 1) {
    raised = false;
    for (const rgb of backdrops) {
      if (holds(least, rgb)) continue;
      let lo = least;
      let hi = 1;
      for (let i = 0; i < SCRIM_STEPS; i++) {
        const mid = (lo + hi) / 2;
        if (holds(mid, rgb)) hi = mid; else lo = mid;
      }
      least = hi;
      raised = true;
    }
  }
  return least;
}

const scrimCache = new Map<string, number>();
/** A colour change passes through a new palette on every step; the cache need only hold the ones on screen. */
const SCRIM_CACHE_MAX = 64;
/** mk is taken up to the next hundredth: never less scrim than it needs. */
const MK_STEPS = 100;

/**
 * The flat ground scrim, for glass the canvas does not draw behind (a button that is no GlassPanel, a panel outside a surface,
 * a phone whose ceiling shader does not compile): the least the brightest ink of the palette on screen needs, at the field's
 * peak and outside the quiet bands. Without a palette it is sized for every palette. The blur look is held over the ink both
 * raw and saturated. `mk` is how much colour the ink wears, and with it how strong it is: the scrim follows a
 * fade out of the neutral with it. The neutral palette is only worn at 0; a mood that comes without its mk is sized at full strength.
 * A tile on the ink canvas has none: the light ceiling (ceiling.ts) does it there, where it is needed.
 */
function scrimAlpha(t: PGEnv['t'], look: LookName, fill: Fill, palette: Palette | undefined, levels: TextLevels, mk: number): number {
  const theme = themeOf(t);
  const hexes = palette ? [palette.p, palette.s, palette.a] : paletteHexes(theme, 'mood');
  const neutral = neutralPalette(theme);
  const plain = palette !== undefined && palette.p === neutral.p && palette.s === neutral.s && palette.a === neutral.a;
  const worn = plain ? 0 : mk > 0 ? Math.min(1, Math.ceil(mk * MK_STEPS) / MK_STEPS) : 1;
  const key = `${theme}.${look}.${levels.length}.${worn}.${palette ? hexes.join('') : 'every'}`;
  const cached = scrimCache.get(key);
  if (cached !== undefined) return cached;
  const m = saturateMatrix(PEBBLE.elevation.glassBlur.saturate);
  const opacity = inkOpacity({ theme, mk: worn, fieldOn: true, ink: 1 });
  const backdrops: Rgb[] = [];
  for (const hex of hexes) {
    const ink = unit01(inkPixel(theme, unit01(hex) as [number, number, number], FIELD_PEAK_ALPHA[theme], 0, opacity));
    backdrops.push(ink);
    const row = (r: number) => Math.min(1, Math.max(0, m[r * 5] * ink[0] + m[r * 5 + 1] * ink[1] + m[r * 5 + 2] * ink[2]));
    if (look === 'blur') backdrops.push([row(0), row(1), row(2)]);
  }
  const result = leastScrim(t, fill, backdrops, levels);
  if (scrimCache.size >= SCRIM_CACHE_MAX) scrimCache.clear();
  scrimCache.set(key, result);
  return result;
}

/**
 * A tile that paints its own scrim may stand on a frosted sheet and not on the ink (RA-12). The sheet's scrim brings its ground down to what
 * text stands on the sheet itself; the tile's fill lies over that, and the neutral palette's scrim alone (0.021) left text.3 under 4.5:1 there.
 * The most the whole stack asks for over any screen is 0.0306 (a search by sixteenths of each channel); by day the fill is light enough.
 */
const SHEET_TILE_SCRIM: Record<Theme, number> = { night: 0.035, day: 0 };

/** The scrim colour of a look (the blur fill or the fallback fill) in a theme: the ground at the least alpha that holds text over this palette's ink, and for a panel with the blur fill over a frosted sheet too. */
export function glassScrim(t: PGEnv['t'], look: LookName, palette?: Palette, levels: TextLevels = PANEL_TEXT, mk = 1): Colour {
  const fill = (look === 'blur' ? t.glass.fill : t.glass.fallbackFill) as Fill;
  const onSheet = look === 'blur' && levels.includes(3) ? SHEET_TILE_SCRIM[themeOf(t)] : 0;
  return { hex: t.ground.hex, alpha: Math.max(onSheet, scrimAlpha(t, look, fill, palette, levels, mk)) };
}

export function glassSpec(env: Pick<PGEnv, 't' | 'blur'> & { palette?: Palette; mk?: number }, usage: GlassUsage): GlassSpec {
  if (!GLASS_USAGES.some((u) => u.id === usage)) throw new Error(`glass is not used on "${usage}": only on ${PEBBLE.elevation.glassOnlyOn.join(', ')}`);
  const g = env.t.glass;
  // The scrim is searched for only when it is read: a panel on the canvas asks for its spec on every step of a colour change and paints none.
  if (isOverlayUsage(usage)) return { kind: 'solid', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill, scrim: { hex: env.t.ground.hex, alpha: 0 } };
  if (!env.blur) return { kind: 'fallback', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill, get scrim() { return glassScrim(env.t, 'fallback', env.palette, undefined, env.mk); } };
  return { kind: 'blur', blurDp: PEBBLE.elevation.glassBlur.radiusDp, saturate: PEBBLE.elevation.glassBlur.saturate, fill: g.fill, sheetFill: g.fallbackSheetFill, get scrim() { return glassScrim(env.t, 'blur', env.palette, undefined, env.mk); } };
}

/** The live offset of the list a tile is in. `toJSON` is its id: the surface compares tiles as JSON, and an offset is not a change of the tile. */
export type GlassScrollLink = { readonly id: string; readonly offset: { value: number }; toJSON(): string };

/** The entrance a tile is part of: `progress` runs 0 to 1, and the tile's View sits `fromTranslateYDp * (1 - progress)` lower and is that opaque. `toJSON` is its id, as the list's. */
export type GlassEnterLink = { readonly id: string; readonly progress: { value: number }; readonly fromTranslateYDp: number; toJSON(): string };

/** A tile's place: on the surface, or, with a `link`, where it is when that list is at offset 0, cut to the list's own box. */
export type GlassRect = {
  x: number; y: number; width: number; height: number; radius: number; usage: GlassUsage;
  link?: GlassScrollLink; clipTop?: number; clipBottom?: number;
  /** Its own blur, where it is not the glass's. */
  blurDp?: number;
  /** Only while its screen is coming in; the place is where it will rest. */
  enter?: GlassEnterLink;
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
export type MovingTile = Tile & { offset: { value: number } | null; enter?: Pick<GlassEnterLink, 'progress' | 'fromTranslateYDp'> | null };

/** One path around every tile at its place now. One clip means one backdrop blur for all of them, however many there are. */
export function glassClip(skia: ClipSkia, tiles: readonly MovingTile[]): SkPath {
  'worklet';
  const path = skia.PathBuilder.Make();
  for (const tile of tiles) {
    const p = placeTile(tile, tile.offset === null ? 0 : tile.offset.value);
    if (p === null) continue;
    const low = tile.enter ? tile.enter.fromTranslateYDp * (1 - tile.enter.progress.value) : 0; // the list and its edges are as low as the tile
    const top = { x: p.top, y: p.top };
    const bottom = { x: p.bottom, y: p.bottom };
    path.addRRect({ rect: { x: p.x, y: p.y + low, width: p.width, height: p.height }, topLeft: top, topRight: top, bottomRight: bottom, bottomLeft: bottom });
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
