// How a glass surface is painted as a View style: the composite of a sheen over a base (not a white wash), and the
// border by kind (A1, B4).
import { PEBBLE } from '../../tokens/pebble.generated';
import { hexToRgb255, rgbaString } from '../../color/colour';
import { actionBarLook, flatten, frostLook, glassLook, overlayLook } from '../glassStyle';
import { glassScrim } from '../../glass/glassModel';
import { SW } from '../../__tests__/__fixtures__/swatches';

const THEMES = ['night', 'day'] as const;

describe('flatten composites a sheen over its base (a = as + ab(1-as); rgb = (as*cs + ab(1-as)*cb) / a)', () => {
  it('night fallback fill: the base colour shows through, it is not a white wash', () => {
    const f = PEBBLE.themes.night.glass.fallbackFill;
    const as = (f.gradient.from.alpha + f.gradient.to.alpha) / 2;
    const ab = f.base.alpha;
    const a = as + ab * (1 - as);
    const cs = hexToRgb255(f.gradient.from.hex);
    const cb = hexToRgb255(f.base.hex);
    const out = flatten(PEBBLE.themes.night.glass.fallbackFill);
    expect(out.alpha).toBeCloseTo(a, 6);
    const rgb = hexToRgb255(out.hex);
    for (let i = 0; i < 3; i++) expect(Math.abs(rgb[i] - (as * cs[i] + ab * (1 - as) * cb[i]) / a)).toBeLessThanOrEqual(1);
    // far darker than the milky white the old code returned
    expect(rgb[0]).toBeLessThan(60);
  });

  it('night blur fill (sheen over the 26% base) composites the same way', () => {
    const f = PEBBLE.themes.night.glass.fill;
    const as = (f.gradient.from.alpha + f.gradient.to.alpha) / 2;
    const out = flatten(PEBBLE.themes.night.glass.fill);
    expect(out.alpha).toBeCloseTo(as + f.base.alpha * (1 - as), 6);
    expect(hexToRgb255(out.hex)[0]).toBeLessThan(120);
  });

  it('day has no base: the sheen alone, white at the average of its two ends', () => {
    const f = PEBBLE.themes.day.glass.fill;
    const out = flatten(PEBBLE.themes.day.glass.fill);
    expect(out.hex.toLowerCase()).toBe(SW.WHITE);
    expect(out.alpha).toBeCloseTo((f.gradient.from.alpha + f.gradient.to.alpha) / 2, 6);
  });

  it('a plain colour comes back as it is', () => {
    expect(flatten({ hex: SW.PLAIN, alpha: 0.5 })).toEqual({ hex: SW.PLAIN, alpha: 0.5 });
  });
});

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
