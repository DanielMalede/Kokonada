// Draws the picture of a shared moment, 1080 x 1920, off screen. The sheet shows this same PNG as its preview, so what is
// seen is what is saved or sent.
//
// It is the prototype's own drawing (docs/build-plan/prototype.html, the data-share canvas L705-710 and the .scard text
// L665-668): a dark ground, four additive glows in the moment's colours, the pebble with its soft shadow, one white dot per
// point, and over it the date and the word when they are chosen and the product name always. The colour is always the night
// palette at recency 0.8, whatever the app's theme: a picture looks the same to whoever receives it.
//
// CPU surface (Surface.Make): one still picture needs no GPU context, which can be lost. Any failure answers null and
// nothing is logged about the card.
import { Image } from 'react-native';
import {
  BlendMode, BlurStyle, ImageFormat, PaintStyle, Skia, TextAlign, TextDirection, TileMode,
  type SkCanvas, type SkPaint, type SkShader, type SkTextStyle, type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { loadTypefaces, type FaceSources } from '../../v2/typeface/typefaces';
import { rgbaString } from '../color/colour';
import { moodPalette, type Palette } from '../color/mood';
import { shareCardModel, type ShareCard } from './shareCardModel';

const W = 1080;
const H = 1920;
export const SHARE_CARD_SIZE = { width: W, height: H } as const;

const RECENCY = 0.8;
/** Canvas pixels: the prototype draws on a canvas 400 wide. */
const PX = W / 400;
/** CSS pixels: the prototype lays its text over that canvas in a box 198 wide (200 less the border). */
const CSS = W / 198;
const LINE_HEIGHT = 1.45;

// eslint-disable-next-line kokonada/no-color-literals -- the picture's own ground (prototype L706), not a surface of the app: no token holds it, and no theme changes it
const GROUND = '#061018';
// eslint-disable-next-line kokonada/no-color-literals -- the picture's ink (prototype L666-668, L710): the points and the text are white whatever the theme
const WHITE = '#FFFFFF';
// eslint-disable-next-line kokonada/no-color-literals -- the shadow under the pebble and the word (prototype L667, L709)
const BLACK = '#000000';
// eslint-disable-next-line kokonada/no-color-literals -- the shadow every line of dark-theme text carries in the prototype (L100), which its card's date and name inherit
const INK_SHADOW = '#030A12';

const colour = (hex: string, alpha = 1) => Skia.Color(rgbaString({ hex }, alpha));

/** x and y as shares of the picture, the radius as a share of its width, the palette colour and its opacity (L707). */
const GLOWS: readonly { x: number; y: number; r: number; slot: keyof Palette; alpha: number }[] = [
  { x: 0.3, y: 0.22, r: 0.75, slot: 's', alpha: 0.55 },
  { x: 0.78, y: 0.4, r: 0.7, slot: 'p', alpha: 0.5 },
  { x: 0.4, y: 0.78, r: 0.8, slot: 'a', alpha: 0.32 },
  { x: 0.62, y: 0.62, r: 0.55, slot: 'p', alpha: 0.4 },
];

const PEBBLE = { x: W / 2, y: H * 0.46, r: W * 0.24 } as const;
/** How far from the pebble's centre the plate's edge is, as a share of its radius. */
const PLATE = 0.7;

function paint(set: (p: SkPaint) => void): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  set(p);
  return p;
}
const filled = (shader: SkShader, blend?: BlendMode) => paint((p) => { p.setShader(shader); if (blend !== undefined) p.setBlendMode(blend); });

function drawPicture(canvas: SkCanvas, card: ShareCard): void {
  const n = card.taps.length;
  const mean = card.taps.reduce((m, p) => ({ x: m.x + p.x / n, y: m.y + p.y / n }), { x: 0, y: 0 });
  const palette = moodPalette(mean.x, mean.y, RECENCY, 'night');

  canvas.drawPaint(paint((p) => p.setColor(colour(GROUND))));
  for (const g of GLOWS) {
    const glow = Skia.Shader.MakeRadialGradient(
      { x: g.x * W, y: g.y * H }, g.r * W, [colour(palette[g.slot], g.alpha), colour(palette[g.slot], 0)], null, TileMode.Clamp,
    );
    canvas.drawPaint(filled(glow, BlendMode.Plus));
  }

  const { x, y, r } = PEBBLE;
  // A canvas shadowBlur of 40 is a Gaussian of half that.
  canvas.drawCircle(x, y, r, paint((p) => {
    p.setColor(colour(BLACK, 0.45));
    p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 20 * PX, true));
  }));
  canvas.drawCircle(x, y, r, filled(Skia.Shader.MakeTwoPointConicalGradient(
    { x: x - r * 0.35, y: y - r * 0.4 }, r * 0.05, { x, y }, r,
    [colour(palette.a), colour(palette.p), colour(palette.s)], [0, 0.45, 1], TileMode.Clamp,
  )));
  canvas.drawCircle(x, y, r, paint((p) => {
    p.setStyle(PaintStyle.Stroke);
    p.setStrokeWidth(1.5 * PX);
    p.setColor(colour(WHITE, 0.25));
  }));

  const dot = paint((p) => p.setColor(colour(WHITE, 0.95)));
  for (const tap of card.taps) canvas.drawCircle(x + tap.x * r * PLATE, y - tap.y * r * PLATE, 5 * PX, dot);
}

/** One centred line of text. Sizes are the prototype's CSS pixels; `top` or `bottom` is the edge its line box stands from. */
type Line = {
  readonly text: string; readonly family: 'Heebo' | 'Bellefair'; readonly weight: number; readonly size: number; readonly spacing: number;
  readonly opacity: number; readonly shadow: { readonly hex: string; readonly alpha: number; readonly blur: number };
} & ({ readonly top: number } | { readonly bottom: number });

const INHERITED_SHADOW = { hex: INK_SHADOW, alpha: 0.35, blur: 12 } as const;

function drawLine(canvas: SkCanvas, fonts: SkTypefaceFontProvider, line: Line, rtl: boolean): void {
  const style: SkTextStyle = {
    color: colour(WHITE, line.opacity),
    fontFamilies: [line.family],
    fontStyle: { weight: line.weight },
    fontSize: line.size * CSS,
    letterSpacing: line.spacing * line.size * CSS,
    // opacity in CSS fades the shadow with its text; a CSS blur is a Gaussian of half its radius
    shadows: [{ color: colour(line.shadow.hex, line.shadow.alpha * line.opacity), offset: { x: 0, y: CSS }, blurRadius: (line.shadow.blur / 2) * CSS }],
  };
  const paragraph = Skia.ParagraphBuilder.Make(
    { textAlign: TextAlign.Center, textDirection: rtl ? TextDirection.RTL : TextDirection.LTR, maxLines: 1 }, fonts,
  ).pushStyle(style).addText(line.text).pop().build();
  paragraph.layout(W);
  const box = line.size * LINE_HEIGHT * CSS;
  const top = 'top' in line ? line.top * CSS : H - line.bottom * CSS - box;
  paragraph.paint(canvas, 0, top + (box - paragraph.getHeight()) / 2);
  paragraph.dispose();
}

function drawText(canvas: SkCanvas, fonts: SkTypefaceFontProvider, card: ShareCard): void {
  const rtl = card.lang === 'he';
  if (card.dateText !== null) {
    drawLine(canvas, fonts, { text: card.dateText, family: 'Heebo', weight: 400, size: 12, spacing: 0.08, opacity: 0.9, shadow: INHERITED_SHADOW, top: 38 }, rtl);
  }
  if (card.word !== null) {
    drawLine(canvas, fonts, { text: card.word, family: 'Bellefair', weight: 400, size: 32, spacing: 0, opacity: 1, shadow: { hex: BLACK, alpha: 0.35, blur: 10 }, bottom: 66 }, rtl);
  }
  drawLine(canvas, fonts, { text: 'Kokonada', family: 'Heebo', weight: 500, size: 16, spacing: 0.06, opacity: 0.92, shadow: INHERITED_SHADOW, bottom: 22 }, false);
}

// Required when first drawn, as the Design Lab does: the font files are Metro assets, which plain Node cannot import.
const faceSources = (): FaceSources<number> => require('../../v2FaceSources').V2_FACE_SOURCES;

let bundled: Promise<SkTypefaceFontProvider> | null = null;
/** The app's own font files, read once: a switch on the sheet redraws the picture. A failed read is tried again next time. */
function bundledFonts(): Promise<SkTypefaceFontProvider> {
  if (bundled === null) {
    bundled = loadTypefaces({ Skia }, faceSources(), (source) => {
      const asset = Image.resolveAssetSource(source);
      return asset ? Skia.Data.fromURI(asset.uri) : Promise.reject(new Error('a face has no asset'));
    });
    bundled.catch(() => { bundled = null; });
  }
  return bundled;
}

export type RenderShareCardOptions = {
  /** Who loads the fonts; the app's bundled files unless a test hands its own. The caller keeps what it loads. */
  readonly loadFonts?: () => Promise<SkTypefaceFontProvider>;
};

/**
 * The card as a PNG in base64, or null when it could not be drawn (no surface, no fonts, any throw). Show it with
 * `data:image/png;base64,…` and hand the same string to Share.saveImage or Share.shareImage.
 */
export async function renderShareCard(asked: ShareCard, options: RenderShareCardOptions = {}): Promise<string | null> {
  try {
    // Held to what a card may hold here, at the only way to a picture, so no caller can pass by it.
    const card = shareCardModel(asked);
    if (card === null) return null;
    const fonts = await (options.loadFonts ?? bundledFonts)();
    const surface = Skia.Surface.Make(W, H);
    if (surface === null) return null;
    try {
      const canvas = surface.getCanvas();
      drawPicture(canvas, card);
      drawText(canvas, fonts, card);
      surface.flush();
      const image = surface.makeImageSnapshot();
      try {
        return image.encodeToBase64(ImageFormat.PNG) || null;
      } finally {
        image.dispose();
      }
    } finally {
      surface.dispose();
    }
  } catch {
    return null;
  }
}
