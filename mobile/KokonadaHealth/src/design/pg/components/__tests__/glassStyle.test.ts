// How a glass surface is painted as a View style: the composite of a sheen over a base (not a white wash), and the
// border by kind (A1, B4).
import { PEBBLE } from '../../tokens/pebble.generated';
import { hexToRgb255, rgbaString } from '../../color/colour';
import { flatten, glassLook, overlayLook } from '../glassStyle';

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
    expect(out.hex.toLowerCase()).toBe('#ffffff');
    expect(out.alpha).toBeCloseTo((f.gradient.from.alpha + f.gradient.to.alpha) / 2, 6);
  });

  it('a plain colour comes back as it is', () => {
    expect(flatten({ hex: '#123456', alpha: 0.5 })).toEqual({ hex: '#123456', alpha: 0.5 });
  });
});

describe('the border of a glass surface follows its kind (B4)', () => {
  const env = (theme: (typeof THEMES)[number]) => ({ t: PEBBLE.themes[theme], blur: false });
  it('day: a panel has the white 85% border, a button or pill the ink 55%', () => {
    expect(glassLook(env('day'), 20, 'panel').borderColor).toBe(rgbaString(PEBBLE.themes.day.glass.border));
    expect(glassLook(env('day'), 20, 'button').borderColor).toBe(rgbaString(PEBBLE.themes.day.controlBorder));
    expect(rgbaString(PEBBLE.themes.day.glass.border)).toBe('rgba(255, 255, 255, 0.85)');
    expect(rgbaString(PEBBLE.themes.day.controlBorder)).toBe('rgba(14, 27, 37, 0.55)');
  });
  it('night: both are the white 13%', () => {
    expect(glassLook(env('night'), 20, 'panel').borderColor).toBe('rgba(255, 255, 255, 0.13)');
    expect(glassLook(env('night'), 20, 'button').borderColor).toBe('rgba(255, 255, 255, 0.13)');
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
