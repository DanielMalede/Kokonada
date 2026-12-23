// T-20 glass: blur 18 with saturate 1.3 only on tiles, the secondary CTA, the tab bar, sheets and dialogs; never a
// full-screen background; a fallback fill when blur is off or the device is in low-power mode.
import { PEBBLE } from '../../tokens/pebble.generated';
import { rgbaString } from '../../color/colour';
import { GLASS_USAGES, GlassRegistry, glassSpec, isFullScreenBackground, saturateMatrix, type GlassUsage } from '../glassModel';

const THEMES = ['night', 'day'] as const;

describe('the glass numbers are the contract numbers', () => {
  it('blur 18, saturate 1.3, the same in day and night', () => {
    expect(PEBBLE.elevation.glassBlur).toMatchObject({ radiusDp: 18, saturate: 1.3, sameInDayAndNight: true });
    for (const theme of THEMES) {
      const spec = glassSpec({ t: PEBBLE.themes[theme], blur: true }, 'tiles');
      expect(spec.blurDp).toBe(PEBBLE.elevation.glassBlur.radiusDp);
      expect(spec.saturate).toBe(PEBBLE.elevation.glassBlur.saturate);
    }
  });
  it('the saturate matrix is the identity at 1 and desaturates at 0', () => {
    expect(saturateMatrix(1)).toEqual([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0].map((v) => v));
    const grey = saturateMatrix(0);
    expect(grey.slice(0, 3)).toEqual(grey.slice(5, 8));
  });
  it('the matrix rows each keep white white (the rows sum to 1)', () => {
    const m = saturateMatrix(PEBBLE.elevation.glassBlur.saturate);
    for (const row of [0, 5, 10]) expect(m[row] + m[row + 1] + m[row + 2]).toBeCloseTo(1, 9);
  });
});

describe('where glass may be used', () => {
  it('exactly the five uses the contract names', () => {
    expect(GLASS_USAGES.map((u) => u.label).sort()).toEqual([...PEBBLE.elevation.glassOnlyOn].sort());
  });
  it('a use outside the list is refused', () => {
    expect(() => glassSpec({ t: PEBBLE.themes.night, blur: true }, 'background' as GlassUsage)).toThrow(/glass/i);
    expect(() => glassSpec({ t: PEBBLE.themes.night, blur: true }, 'screen' as GlassUsage)).toThrow();
  });
  it.each(GLASS_USAGES.map((u) => u.id))('%s is allowed', (id) => {
    expect(() => glassSpec({ t: PEBBLE.themes.night, blur: true }, id)).not.toThrow();
  });
});

describe('the fallback fill', () => {
  it.each(THEMES)('blur off: the fallback fill, no blur, %s', (theme) => {
    const spec = glassSpec({ t: PEBBLE.themes[theme], blur: false }, 'tiles');
    expect(spec.kind).toBe('fallback');
    expect(spec.blurDp).toBe(0);
    expect(spec.saturate).toBe(1);
    expect(spec.fill).toBe(PEBBLE.themes[theme].glass.fallbackFill);
  });
  it.each(THEMES)('a sheet falls back to the opaque-ish sheet fill, %s', (theme) => {
    const spec = glassSpec({ t: PEBBLE.themes[theme], blur: false }, 'sheets');
    expect(rgbaString(spec.sheetFill)).toBe(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill));
    expect(spec.sheetFill.alpha).toBeGreaterThan(0.9);
  });
  it('blur on: the blur look and the glass fill', () => {
    const spec = glassSpec({ t: PEBBLE.themes.night, blur: true }, 'tiles');
    expect(spec.kind).toBe('blur');
    expect(spec.fill).toBe(PEBBLE.themes.night.glass.fill);
  });
});

describe('never a full-screen background', () => {
  const screen = { width: PEBBLE.layout.baseScreen.widthDp, height: PEBBLE.layout.baseScreen.heightDp };
  it('a panel covering the screen is a background', () => {
    expect(isFullScreenBackground({ x: 0, y: 0, width: screen.width, height: screen.height }, screen)).toBe(true);
    expect(isFullScreenBackground({ x: 0, y: 0, width: screen.width, height: screen.height * 0.9 }, screen)).toBe(true);
  });
  it('a tile, a pill and a sheet are not', () => {
    expect(isFullScreenBackground({ x: 20, y: 100, width: 350, height: 120 }, screen)).toBe(false);
    expect(isFullScreenBackground({ x: 0, y: screen.height * 0.3, width: screen.width, height: screen.height * 0.7 }, screen)).toBe(false);
  });
  it('the registry refuses a full-screen tile and keeps the legitimate ones', () => {
    const registry = new GlassRegistry(screen);
    expect(registry.set('a', { x: 20, y: 100, width: 350, height: 120, radius: 20, usage: 'tiles' })).toBe(true);
    expect(registry.set('bg', { x: 0, y: 0, width: screen.width, height: screen.height, radius: 0, usage: 'tiles' })).toBe(false);
    expect(registry.rects().map((r) => r.id)).toEqual(['a']);
  });
  it('a full-height sheet is not registered either: an overlay never uses the canvas (A2)', () => {
    const registry = new GlassRegistry(screen);
    expect(registry.set('sheet', { x: 0, y: 0, width: screen.width, height: screen.height, radius: 0, usage: 'sheets' })).toBe(false);
  });
  it('removes and replaces by id', () => {
    const registry = new GlassRegistry(screen);
    registry.set('a', { x: 1, y: 1, width: 100, height: 40, radius: 20, usage: 'secondaryCta' });
    registry.set('a', { x: 5, y: 5, width: 100, height: 40, radius: 20, usage: 'secondaryCta' });
    expect(registry.rects()).toHaveLength(1);
    expect(registry.rects()[0].x).toBe(5);
    registry.remove('a');
    expect(registry.rects()).toHaveLength(0);
  });
});

describe('overlays are solid, never the canvas (A2)', () => {
  it.each(['sheets', 'dialogs', 'tabBar'] as const)('%s: a solid spec carrying the sheet fill, blur on or off', (usage) => {
    for (const blur of [true, false]) {
      const spec = glassSpec({ t: PEBBLE.themes.night, blur }, usage);
      expect(spec.kind).toBe('solid');
      expect(spec.blurDp).toBe(0);
      expect(spec.sheetFill).toBe(PEBBLE.themes.night.glass.fallbackSheetFill);
    }
  });
  it('a tile and the secondary CTA are the only blur uses', () => {
    expect(glassSpec({ t: PEBBLE.themes.day, blur: true }, 'tiles').kind).toBe('blur');
    expect(glassSpec({ t: PEBBLE.themes.day, blur: true }, 'secondaryCta').kind).toBe('blur');
  });
  it('the registry refuses an overlay it is handed', () => {
    const reg = new GlassRegistry({ width: 390, height: 844 });
    expect(reg.set('a', { x: 0, y: 0, width: 300, height: 100, radius: 20, usage: 'sheets' })).toBe(false);
    expect(reg.rects()).toEqual([]);
  });
});
