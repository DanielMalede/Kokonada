// Glass (T-20): a translucent panel with a blur of 18 and a saturate of 1.3 over whatever the ink canvas drew behind it.
// Used only on tiles, the secondary CTA, the tab bar, sheets and dialogs, never as a full-screen background. When blur is
// off (battery saver, a device that cannot) the panel keeps its look with a fallback fill and no blur at all.
import type { Colour } from '../color/colour';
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
};

export function glassSpec(env: Pick<PGEnv, 't' | 'blur'>, usage: GlassUsage): GlassSpec {
  if (!GLASS_USAGES.some((u) => u.id === usage)) throw new Error(`glass is not used on "${usage}": only on ${PEBBLE.elevation.glassOnlyOn.join(', ')}`);
  const g = env.t.glass;
  if (isOverlayUsage(usage)) return { kind: 'solid', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill };
  if (!env.blur) return { kind: 'fallback', blurDp: 0, saturate: 1, fill: g.fallbackFill, sheetFill: g.fallbackSheetFill };
  return { kind: 'blur', blurDp: PEBBLE.elevation.glassBlur.radiusDp, saturate: PEBBLE.elevation.glassBlur.saturate, fill: g.fill, sheetFill: g.fallbackSheetFill };
}

/** The 4 by 5 colour matrix of an SVG/CSS saturate(s), row-major as Skia reads it. */
export function saturateMatrix(s: number): number[] {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

export type GlassRect = { x: number; y: number; width: number; height: number; radius: number; usage: GlassUsage };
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
