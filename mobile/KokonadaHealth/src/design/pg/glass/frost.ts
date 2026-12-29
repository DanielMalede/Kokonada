// The picture behind an overlay (a sheet, a dialog, a toast). They lie over native views, which the ink canvas cannot blur, so
// the screen behind is captured once as the overlay opens, laid under the theme's scrim, blurred at 18 and saturated at 1.3
// (prototype:31 over :41) and kept as a small picture: one cell is 4 dp, a quarter of a deviation of the blur, so nothing
// is lost. Its cells also say how bright it really is, and so how much ground scrim the overlay's text needs on it.
// The picture stays in memory, is never written anywhere, and at this size holds no readable text.
import { AlphaType, ColorType, FilterMode, MipmapMode, TileMode, type Skia, type SkImage } from '@shopify/react-native-skia';
import { rgbaString, type Colour } from '../color/colour';
import type { Theme } from '../color/mood';
import type { PGEnv } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { leastScrim, saturateMatrix, type Fill } from './glassModel';

/** The part of Skia the frost needs: the real Skia, or a test's. */
export type FrostSkia = Pick<typeof Skia, 'Surface' | 'Paint' | 'Color' | 'XYWHRect' | 'ImageFilter' | 'ColorFilter'>;

export const FROST_CELL_DP = 4;

/** The only address a frosted picture can have: the PNG itself, in memory. Never a file and never a remote address, so showing it loads nothing. */
export const OWN_PICTURE = 'data:image/png;base64,';

export type Frost = {
  /** The picture as a PNG data URI. */
  uri: `${typeof OWN_PICTURE}${string}`;
  /** The size it covers, in dp: the whole surface. */
  width: number;
  height: number;
  cols: number;
  rows: number;
  /** RGBA, one byte a channel. */
  pixels: Uint8Array;
};

export type FrostOptions = {
  pixelRatio: number; ground: Colour; scrim: Colour | null;
  /** The size the source covers, in dp, when the source is already the frost's grid (a window copy, MB-886); else the source's own size. */
  size?: { width: number; height: number };
};

/** The frost's grid for a surface of this size, in dp: one cell is 4 dp. */
export function frostGrid(width: number, height: number): { cols: number; rows: number } {
  return { cols: Math.max(1, Math.round(width / FROST_CELL_DP)), rows: Math.max(1, Math.round(height / FROST_CELL_DP)) };
}

/**
 * Runs on the JS thread from start to end: the surfaces are made, drawn, read and released there, in that thread's own Skia
 * context, and what comes out is bytes. Everything native is released at once and not left to the collector (UI-957).
 */
export function makeFrost(skia: FrostSkia, source: SkImage, options: FrostOptions): Frost | null {
  const made: { dispose(): void }[] = [];
  try {
    return drawFrost(skia, source, options, (native) => { made.push(native); return native; });
  } finally {
    for (const native of made.reverse()) native.dispose();
  }
}

type Own = <T extends { dispose(): void }>(native: T) => T;

function drawFrost(skia: FrostSkia, source: SkImage, { pixelRatio, ground, scrim, size }: FrostOptions, own: Own): Frost | null {
  const width = size?.width ?? source.width() / pixelRatio;
  const height = size?.height ?? source.height() / pixelRatio;
  const { cols, rows } = frostGrid(width, height);
  const surface = skia.Surface.MakeOffscreen(cols, rows);
  if (!surface) return null;
  own(surface);
  const canvas = surface.getCanvas();
  const all = skia.XYWHRect(0, 0, cols, rows);
  canvas.drawColor(skia.Color(rgbaString(ground)));
  canvas.drawImageRectOptions(source, skia.XYWHRect(0, 0, source.width(), source.height()), all, FilterMode.Linear, MipmapMode.None);
  if (scrim) {
    const shade = own(skia.Paint());
    shade.setColor(skia.Color(rgbaString(scrim)));
    canvas.drawRect(all, shade);
  }
  surface.flush();
  const sharp = own(surface.makeImageSnapshot());

  const { radiusDp, saturate } = PEBBLE.elevation.glassBlur;
  const sigma = (radiusDp * cols) / width;
  const paint = own(skia.Paint());
  // A clamped shader fills the blur's margin with the edge's own colour, so the picture does not fade toward the screen's edges.
  paint.setShader(own(sharp.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Nearest, MipmapMode.None)));
  paint.setImageFilter(own(skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null)));
  paint.setColorFilter(own(skia.ColorFilter.MakeMatrix(saturateMatrix(saturate))));
  const target = skia.Surface.MakeOffscreen(cols, rows);
  if (!target) return null;
  own(target);
  target.getCanvas().drawPaint(paint);
  target.flush();
  const small = own(target.makeImageSnapshot()).makeNonTextureImage();
  if (!small) return null;
  own(small);
  const pixels = small.readPixels(0, 0, { width: cols, height: rows, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!pixels) return null;
  return { uri: `${OWN_PICTURE}${small.encodeToBase64()}`, width, height, cols, rows, pixels: pixels as Uint8Array };
}

const BYTE = 255;

/** The colour worst for text in the rows a panel covers: each channel's brightest at night, its darkest by day (0..1). */
export function extremeUnder(frost: Frost, panel: { y: number; height: number }, theme: Theme): [number, number, number] {
  const first = Math.min(frost.rows - 1, Math.max(0, Math.floor((panel.y / frost.height) * frost.rows)));
  const last = Math.min(frost.rows, Math.max(first + 1, Math.ceil(((panel.y + panel.height) / frost.height) * frost.rows)));
  const worse = theme === 'night' ? Math.max : Math.min;
  const start = theme === 'night' ? 0 : BYTE;
  let [r, g, b] = [start, start, start];
  for (let k = first * frost.cols * 4; k < last * frost.cols * 4; k += 4) {
    r = worse(r, frost.pixels[k]);
    g = worse(g, frost.pixels[k + 1]);
    b = worse(b, frost.pixels[k + 2]);
  }
  return [r / BYTE, g / BYTE, b / BYTE];
}

/** The ground colour at the least alpha that keeps every text role at 4.5:1 on the glass over `backdrop`. */
export function frostScrim(t: PGEnv['t'], backdrop: [number, number, number]): Colour {
  return { hex: t.ground.hex, alpha: leastScrim(t, t.glass.fill as Fill, [backdrop]) };
}
