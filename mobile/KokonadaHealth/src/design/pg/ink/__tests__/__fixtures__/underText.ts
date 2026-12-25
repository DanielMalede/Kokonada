// What stands behind a word that has no glass and no quiet band (UI-719): the ground, the field at the most its noise can give,
// the blooms, the pebble's halo, and for the words inside the pebble its body or its clear lens. Every colour and alpha is read
// from the app's own code; only the painter's arithmetic lives here. Test-only.
import { contrastOn, hexToRgb255, srgbToHex, type Colour } from '../../../color/colour';
import type { Palette, Theme } from '../../../color/mood';
import { PEBBLE } from '../../../tokens/pebble.generated';
import { inkOpacity } from '../../inkModel';
import { BLOOM_ALPHA } from '../../liveMotion';
import { rgb9 } from '../../moodLive';
import { BODY_AT, HALO, lensLook, livePebbleColours } from '../../pebbleModel';
import { inkCell, ramp, type Rgb } from './inkFieldReference';

type Rgba = { rgb: Rgb; alpha: number };
const unit = (hex: string): Rgb => hexToRgb255(hex).map((v) => v / 255) as [number, number, number];
const rgba = (css: string): Rgba => {
  const [r, g, b, a] = css.replace(/rgba\(|\)/g, '').split(',').map(Number);
  return { rgb: [r / 255, g / 255, b / 255], alpha: a };
};
const over = (top: Rgb, alpha: number, under: Rgb): Rgb => under.map((v, i) => top[i] * alpha + v * (1 - alpha)) as unknown as Rgb;
const plus = (top: Rgb, alpha: number, under: Rgb): Rgb => under.map((v, i) => Math.min(1, v + top[i] * alpha)) as unknown as Rgb;
const mixAt = (stops: Rgba[], at: readonly number[], t: number): Rgba => {
  const x = Math.min(at[at.length - 1], Math.max(at[0], t));
  let i = 1;
  while (i < at.length - 1 && x > at[i]) i++;
  const k = (x - at[i - 1]) / (at[i] - at[i - 1]);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  return { rgb: [0, 1, 2].map((c) => lerp(stops[i - 1].rgb[c], stops[i].rgb[c])) as unknown as Rgb, alpha: lerp(stops[i - 1].alpha, stops[i].alpha) };
};

export type Scene = {
  theme: Theme; palette: Palette;
  /** The pebble's radius, how strong the field is on this screen, and how much colour is worn. */
  pebbleR: number; ink: number; mk: number;
  /** Blooms at their strongest over the text at once, 0..3. */
  blooms?: number;
  /** The genesis's swell of the halo, 1..1.8. */
  glow?: number;
};

/** The field at `r` dp from the pebble's centre, its noise at the most it can give, at phase `f`; then the blooms over it. */
function field(s: Scene, r: number, f: number): Rgb {
  const night = s.theme === 'night';
  const lay = night ? plus : over;
  const p = unit(s.palette.p); const sh = unit(s.palette.s); const a = unit(s.palette.a);
  const { alpha } = inkCell(r, 0, { cx: 0, cy: 0, tt: 0, ro: s.pebbleR > 3 ? s.pebbleR + 18 : -40, floor: s.pebbleR > 3 ? 0.62 : 0.8, dark: night, p, s: sh, a, fullNoise: true });
  let px = lay(ramp({ p, s: sh, a }, f), Math.min(1, alpha * inkOpacity({ theme: s.theme, mk: s.mk, fieldOn: true, ink: s.ink })), unit(PEBBLE.themes[s.theme].ground.hex));
  for (let i = 0; i < (s.blooms ?? 0); i++) px = lay(sh, BLOOM_ALPHA.ring, px);
  return px;
}

function halo(s: Scene, r: number, under: Rgb): Rgb {
  if (s.mk === 0) return under;
  const { halo: stops } = livePebbleColours(rgb9(s.palette), s.theme === 'day', s.glow ?? 1);
  const c = mixAt(stops.map(rgba), [HALO.innerRatio, 1], r / (HALO.outerRadii * s.pebbleR));
  // Skia mixes the stops premultiplied: the far one is the same colour at nothing, so only the alpha moves.
  return (s.theme === 'night' ? plus : over)(rgba(stops[0]).rgb, c.alpha * s.mk, under);
}

/** Behind a word outside the pebble. */
export const onField = (s: Scene, r: number, f: number): Rgb => halo(s, r, field(s, r, f));

/** Where a point lies on the body's gradient, whose first circle is small and off centre (PebbleShapes FOCUS); x and y in radii. */
function bodyAt(x: number, y: number): number {
  const gap = (t: number) => Math.hypot(x + 0.3 * (1 - t), y + 0.35 * (1 - t)) - (0.1 + 0.9 * t);
  if (gap(0) <= 0) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (gap(m) > 0) lo = m; else hi = m; }
  return hi;
}

/** Behind a word on the coloured pebble; x and y in radii from its centre. */
export function onBody(s: Scene, x: number, y: number, f: number): Rgb {
  const { body } = livePebbleColours(rgb9(s.palette), s.theme === 'day', 1);
  const c = mixAt(body.map(rgba), BODY_AT[s.theme], bodyAt(x, y));
  return over(c.rgb, c.alpha, onField(s, Math.hypot(x, y) * s.pebbleR, f));
}

/** Behind a word on the clear lens: the ground, the field turned over and enlarged, the lens's shade and its highlight. */
export function onLens(s: Scene, x: number, y: number, f: number): Rgb {
  const look = lensLook(s.theme);
  const r = Math.hypot(x, y);
  let px = over(field(s, r * look.magnify * s.pebbleR, f), look.throughAlpha, field(s, r * s.pebbleR, f));
  const shade = mixAt(look.shade.colors.map(rgba), look.shade.at, r);
  px = over(shade.rgb, shade.alpha, px);
  const h = look.highlight;
  const dx = x - h.dx; const dy = y - h.dy;
  const u = dx * Math.cos(-h.rotation) - dy * Math.sin(-h.rotation);
  const v = (dx * Math.sin(-h.rotation) + dy * Math.cos(-h.rotation)) / h.squash;
  const lit = mixAt(h.colors.map(rgba), [0, 1], Math.hypot(u, v) / h.radius);
  return over(lit.rgb, lit.alpha, px);
}

/** The contrast of `text` (drawn at `opacity`) on `behind`. */
export function reads(text: Colour, behind: Rgb, opacity = 1): number {
  return contrastOn({ hex: text.hex, alpha: (text.alpha ?? 1) * opacity }, { hex: srgbToHex(behind) });
}
