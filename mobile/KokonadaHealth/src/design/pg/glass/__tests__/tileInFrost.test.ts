// A sheet's rows stand on tiles of their own, and since F-15 the ground under them is the frosted screen and no longer the solid fill. Text
// has to hold there as well: over any colour the screen can put behind the sheet, on both ends of the sheet's sheen and of the tile's; and
// on the solid fill, which is what a sheet wears until its frost is there, and all the time with blur off.
import { compositeOver, contrastOn, srgbToHex, type Colour } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette, type Theme } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { frostScrim } from '../frost';
import { glassScrim, type Fill } from '../glassModel';

type Rgb = [number, number, number];
/** WCAG's own number, with each of the six layers rounded to 8 bits as the phone rounds it: the tile's scrim is sized for the whole stack (RA-12). */
const LEAST = 4.5;
/** The screen behind, channel by channel: quarters, and the two levels between them where the stack asked most of all in a search by sixteenths. */
const LEVELS = [0, 0.25, 0.375, 0.4375, 0.5, 0.75, 1];
const SCREEN: Rgb[] = LEVELS.flatMap((r) => LEVELS.flatMap((g) => LEVELS.map((b): Rgb => [r, g, b])));
/** The layers over a colour, each rounded to 8 bits as the phone paints it. */
const over = (under: Colour, ...layers: (Colour | undefined)[]) => layers.reduce<Colour>((u, c) => (c ? { hex: srgbToHex(compositeOver(c, u)) } : u), under);
const ends = (fill: Fill) => (fill.gradient ? [fill.gradient.from, fill.gradient.to] : [undefined]);
/** What a tile's scrim is sized by: the palette on screen. */
const palettes = (theme: Theme): Palette[] => [neutralPalette(theme), ...MOOD_ANCHORS.map((m) => moodPalette(m.valence, m.arousal, 1, theme)), ...BODY_WORDS.map((w) => bodyPalette(w, theme))];

describe.each(['night', 'day'] as Theme[])('%s: text.1, .2 and .3 at 4.5:1 on a tile inside a sheet', (theme) => {
  const t = PEBBLE.themes[theme];
  const glass = t.glass.fill as Fill;
  const flat = t.glass.fallbackFill as Fill;
  /** The least contrast on a tile with this fill, over each of the grounds a sheet gives it. */
  const least = (grounds: Colour[], look: 'blur' | 'fallback') => {
    const fill = look === 'blur' ? glass : flat;
    let low = Infinity;
    for (const palette of palettes(theme)) {
      const scrim = glassScrim(t, look, palette);
      for (const ground of grounds) for (const sheen of ends(fill)) {
        const top = over(ground, scrim, fill.gradient ? fill.base : (fill as Colour), sheen);
        for (const k of [1, 2, 3] as const) low = Math.min(low, contrastOn(t.text[k], top));
      }
    }
    return low;
  };
  /** The sheet's solid fill over the screen, as it is before its frost and with blur off. */
  const solid = SCREEN.map((rgb) => over({ hex: srgbToHex(rgb) }, t.glass.fallbackSheetFill));

  it('with blur, on the frosted screen', () => {
    const frosted = SCREEN.flatMap((rgb) => ends(glass).map((sheen) => over({ hex: srgbToHex(rgb) }, frostScrim(t, rgb), glass.base, sheen)));
    expect(least(frosted, 'blur')).toBeGreaterThanOrEqual(LEAST);
  });
  it('with blur, on the solid fill, before the frost has come', () => {
    expect(least(solid, 'blur')).toBeGreaterThanOrEqual(LEAST);
  });
  it('without blur', () => {
    expect(least(solid, 'fallback')).toBeGreaterThanOrEqual(LEAST);
  });
});
