// How a glass surface is painted as a View style: the sheen, the base and its scrim, and the border by kind (A1, B4).
import { PEBBLE } from '../../tokens/pebble.generated';
import { compositeOver, contrastOn, hexToRgb255, rgbaString, srgbToHex } from '../../color/colour';
import { actionBarLook, frostLook, glassLook, overlayLook } from '../glassStyle';
import { glassScrim } from '../../glass/glassModel';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette, type Theme } from '../../color/mood';
import { paletteOfState } from '../../color/moodField';
import { FIELD_PEAK_ALPHA, inkOpacity, inkPixel } from '../../ink/inkModel';
import { SW } from '../../__tests__/__fixtures__/swatches';

const THEMES = ['night', 'day'] as const;

describe('the border of a glass surface follows its kind (B4)', () => {
  const env = (theme: (typeof THEMES)[number]) => ({ t: PEBBLE.themes[theme], blur: false });
  it('day: a panel has the white 85% border, a button or pill the ink 55%', () => {
    expect(glassLook(env('day'), 20, 'panel').borderColor).toBe(rgbaString(PEBBLE.themes.day.glass.border));
    expect(glassLook(env('day'), 20, 'button').borderColor).toBe(rgbaString(PEBBLE.themes.day.controlBorder));
    expect(rgbaString(PEBBLE.themes.day.glass.border)).toBe(SW.WHITE_85);
    expect(rgbaString(PEBBLE.themes.day.controlBorder)).toBe(SW.INK_55);
  });
  it('night: both are the white 13%', () => {
    expect(glassLook(env('night'), 20, 'panel').borderColor).toBe(SW.WHITE_13);
    expect(glassLook(env('night'), 20, 'button').borderColor).toBe(SW.WHITE_13);
  });
  it('a panel is the default', () => {
    expect(glassLook(env('day'), 20).borderColor).toBe(rgbaString(PEBBLE.themes.day.glass.border));
  });
});

describe('an overlay paints its own sheet fill and never the canvas', () => {
  it.each(THEMES)('%s: the fallback sheet fill, whatever blur says', (theme) => {
    for (const blur of [true, false]) {
      const s = overlayLook({ t: PEBBLE.themes[theme], blur }, 30);
      expect(s.backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill));
      expect(s.borderColor).toBe(rgbaString(PEBBLE.themes[theme].glass.border));
    }
    expect(PEBBLE.themes.night.glass.fallbackSheetFill.alpha).toBe(0.94);
    expect(PEBBLE.themes.day.glass.fallbackSheetFill.alpha).toBe(0.97);
  });
});

describe('the glass a View paints is the prototype\'s .gs (prototype:40, :42)', () => {
  type Look = { backgroundColor: string; experimental_backgroundImage: { type: string; direction: string; colorStops: { color: string }[] }[]; boxShadow: Record<string, unknown>[] };
  const look = (theme: (typeof THEMES)[number], blur = true) => glassLook({ t: PEBBLE.themes[theme], blur }, 20) as unknown as Look;
  const white = (a: number) => rgbaString({ hex: SW.WHITE }, a);

  it.each([['night', true, 0.1, 0.03], ['day', true, 0.68, 0.4], ['night', false, 0.12, 0.05], ['day', false, 0.86, 0.7]] as const)('%s, blur %s: a 160 degree sheen from white %s to white %s', (theme, blur, from, to) => {
    expect(look(theme, blur).experimental_backgroundImage).toEqual([{ type: 'linear-gradient', direction: '160deg', colorStops: [{ color: white(from) }, { color: white(to) }] }]);
  });
  it('an inset 1px highlight on the top edge and the soft shadow, night and day, blur on or off', () => {
    const inset = { inset: true, offsetX: 0, offsetY: 1, blurRadius: 0 };
    for (const blur of [true, false]) {
      expect(look('night', blur).boxShadow).toEqual([{ ...inset, color: white(0.2) }, { offsetX: 0, offsetY: 12, blurRadius: 34, color: rgbaString(PEBBLE.themes.night.glass.shadow.color, 0.18) }]);
      expect(look('day', blur).boxShadow).toEqual([{ ...inset, color: white(1) }, { offsetX: 0, offsetY: 8, blurRadius: 26, color: rgbaString(PEBBLE.themes.day.glass.shadow.color, 0.08) }]);
    }
  });
  it('the base under the sheen is the prototype\'s, darkened only by the scrim text needs', () => {
    const base = Number(look('night').backgroundColor.split(',')[3].replace(')', ''));
    const scrim = glassScrim(PEBBLE.themes.night, 'blur').alpha ?? 0;
    expect(base).toBeCloseTo(0.26 + scrim * (1 - 0.26), 6);
  });
  it('uses no elevation and none of the shadow props Android ignores', () => {
    for (const k of ['elevation', 'shadowColor', 'shadowOffset', 'shadowOpacity', 'shadowRadius']) expect(look('night')).not.toHaveProperty(k);
  });
  it('an overlay has the same highlight and shadow', () => {
    expect((overlayLook({ t: PEBBLE.themes.night, blur: true }, 30) as unknown as Look).boxShadow).toEqual(look('night').boxShadow);
  });
  it('over a frosted picture: the glass fill, the scrim it needs, the highlight and no second shadow', () => {
    const f = frostLook(PEBBLE.themes.night, { hex: PEBBLE.themes.night.ground.hex, alpha: 0 }) as unknown as Look;
    expect(f.backgroundColor).toBe(rgbaString(PEBBLE.themes.night.glass.fill.base));
    expect(f.experimental_backgroundImage).toEqual(look('night').experimental_backgroundImage);
    expect(f.boxShadow).toHaveLength(1);
  });
});

describe('a sticky action bar fades the content under it into the panel (prototype:143-146)', () => {
  const stops = (theme: (typeof THEMES)[number], where: 'sheet' | 'dialog') => (actionBarLook(PEBBLE.themes[theme], where) as unknown as { experimental_backgroundImage: { direction: string; colorStops: unknown[] }[] }).experimental_backgroundImage[0];
  it.each([['night', 'dialog', 0.985, '22%'], ['night', 'sheet', 0.985, '26%'], ['day', 'dialog', 0.95, '26%'], ['day', 'sheet', 0.95, '26%']] as const)('%s %s', (theme, where, alpha, at) => {
    const panel = PEBBLE.themes[theme].dialogActionBar.gradient.to;
    expect(stops(theme, where)).toEqual({ type: 'linear-gradient', direction: 'to bottom', colorStops: [{ color: rgbaString(panel, 0) }, { color: rgbaString(panel, alpha), positions: [at] }] });
  });
});

describe('glass the canvas does not draw behind: its flat scrim is sized for the palette on screen (UI-754)', () => {
  const half = (theme: Theme): Palette[] => MOOD_ANCHORS.map((m, i) => { const n = MOOD_ANCHORS[(i + 1) % MOOD_ANCHORS.length]; return paletteOfState({ v: (m.valence + n.valence) / 2, a: (m.arousal + n.arousal) / 2, rec: 1, bk: 0, mk: i % 2 ? 1 : 0.5 }, null, theme); });
  const palettes = (theme: Theme): Palette[] => [...MOOD_ANCHORS.map((m) => moodPalette(m.valence, m.arousal, 1, theme)), ...BODY_WORDS.map((w) => bodyPalette(w, theme)), neutralPalette(theme), ...half(theme)];
  const alphaOf = (css: string) => (css === 'transparent' ? 0 : Number(css.split(',')[3].replace(')', '')));
  const colour = (css: string) => { const [r, g, b, a] = css.replace(/rgba\(|\)/g, '').split(',').map(Number); return { hex: srgbToHex([r / 255, g / 255, b / 255]), alpha: a }; };
  // The neutral ink is worn at mk 0 and nowhere else (paletteOfState); every other palette may be at full strength.
  const opacityOf = (theme: Theme, palette: Palette) => inkOpacity({ theme, mk: palette.p === neutralPalette(theme).p ? 0 : 1, fieldOn: true, ink: 1 });
  /** The base alpha of a night and a day panel at mk 0.5, on the ink of a warm calm mood. */
  const HALF = { night: 0.508, day: 0 };
  const worst = (theme: Theme, palette: Palette, blur: boolean, kind: 'panel' | 'button', mk?: number) => {
    const t = PEBBLE.themes[theme];
    const s = glassLook({ t, blur, palette, mk }, 20, kind) as unknown as { backgroundColor: string; experimental_backgroundImage: { colorStops: { color: string }[] }[] };
    const base = s.backgroundColor === 'transparent' ? { hex: SW.WHITE, alpha: 0 } : colour(s.backgroundColor);
    return Math.min(...[palette.p, palette.s, palette.a].flatMap((hex) => {
      const ink = { hex: inkPixel(theme, hexToRgb255(hex).map((v) => v / 255), FIELD_PEAK_ALPHA[theme], 0, mk === undefined ? opacityOf(theme, palette) : inkOpacity({ theme, mk, fieldOn: true, ink: 1 })) };
      const under = { hex: srgbToHex(compositeOver(base, ink)) };
      return s.experimental_backgroundImage[0].colorStops.flatMap((stop) => {
        const top = { hex: srgbToHex(compositeOver(colour(stop.color), under)) };
        return (kind === 'button' ? ([1, 2] as const) : ([1, 2, 3] as const)).map((k) => contrastOn(t.text[k], top));
      });
    }));
  };
  it.each(THEMES)('%s: the neutral palette is on screen only at mk 0: one step into a colour the palette is another one, sized at full strength', (theme) => {
    const at = (mk: number) => paletteOfState({ v: 0.35, a: -0.6, rec: 1, bk: 0, mk }, null, theme);
    expect(at(0)).toEqual(neutralPalette(theme));
    for (const mk of [0.05, 0.5, 1]) expect(at(mk).p).not.toBe(neutralPalette(theme).p);
  });
  it.each(THEMES)('%s: 4.5:1 over the brightest ink of every palette and half way through every change, panel and button, blur on and off', (theme) => {
    for (const p of palettes(theme)) for (const blur of [true, false]) for (const kind of ['panel', 'button'] as const) expect({ p, blur, kind, holds: worst(theme, p, blur, kind) >= 4.5 }).toEqual({ p, blur, kind, holds: true });
  });
  it('follows the palette: next to nothing on the neutral ink, less on a dark mood than on a bright one, and less on a button, which carries no text at level 3', () => {
    const of = (palette: Palette, kind: 'panel' | 'button' = 'panel') => alphaOf(String(glassLook({ t: PEBBLE.themes.night, blur: true, palette }, 20, kind).backgroundColor));
    const own = PEBBLE.themes.night.glass.fill.base.alpha;
    const scrims = MOOD_ANCHORS.map((m) => of(moodPalette(m.valence, m.arousal, 1, 'night')));
    expect(of(neutralPalette('night'))).toBeLessThan(own + 0.03);
    expect(Math.max(...scrims) - Math.min(...scrims)).toBeGreaterThan(0.1);
    for (const m of MOOD_ANCHORS) { const p = moodPalette(m.valence, m.arousal, 1, 'night'); expect(of(p, 'button')).toBeLessThan(of(p)); }
  });
  it.each([['night', 0.26], ['day', 0]] as const)('%s: half way through the fade out of the neutral the scrim is sized for the ink at half its colour, and text still holds', (theme, own) => {
    const half = paletteOfState({ v: 0.35, a: -0.6, rec: 1, bk: 0, mk: 0.5 }, null, theme);
    const alphaAt = (mk: number, palette: Palette) => alphaOf(String(glassLook({ t: PEBBLE.themes[theme], blur: true, palette, mk }, 20).backgroundColor));
    const full = paletteOfState({ v: 0.35, a: -0.6, rec: 1, bk: 0, mk: 1 }, null, theme);
    const steps = [alphaAt(0, neutralPalette(theme)), alphaAt(0.5, half), alphaAt(1, full)];
    expect(steps[0]).toBeLessThan(own + 0.03);
    expect(steps[1]).toBeGreaterThanOrEqual(steps[0]);
    expect(steps[2]).toBeGreaterThanOrEqual(steps[1]);
    expect(steps[1]).toBeCloseTo(HALF[theme], 2);
    expect(worst(theme, half, true, 'panel', 0.5)).toBeGreaterThanOrEqual(4.5);
  });
  it('a mood palette that comes with no mk, or with 0, is sized at full strength: never too little', () => {
    const mood = moodPalette(0.35, -0.6, 1, 'night');
    const at = (mk?: number) => glassLook({ t: PEBBLE.themes.night, blur: true, palette: mood, mk }, 20).backgroundColor;
    expect(at(0)).toBe(at(1));
    expect(at()).toBe(at(1));
  });
  it.each(THEMES)('%s: on the canvas it paints the prototype\'s fill and no scrim: the canvas holds the light down', (theme) => {
    for (const blur of [true, false]) {
      const g = PEBBLE.themes[theme].glass;
      const fill = (blur ? g.fill : g.fallbackFill) as { base?: { hex: string; alpha: number } };
      expect(glassLook({ t: PEBBLE.themes[theme], blur }, 20, 'panel', true).backgroundColor).toBe(fill.base ? rgbaString(fill.base) : 'transparent');
    }
  });
});
