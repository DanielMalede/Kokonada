// The pebble's look, from the prototype's pebble() (:412-418) and clearGlass() (:303-309): the 6 second breath, the halo, the
// shaded body, the rim, the slight ellipse; and the lens of a pebble that wears no colour.
import { hexToRgb255, rgbaString, srgbToHex } from '../../color/colour';
import { mixSrgbHex } from '../../color/moodField';
import { bodyPalette, moodPalette, neutralPalette, type Theme } from '../../color/mood';
import { rgb9 } from '../moodLive';
import { PEBBLE_WHITE as WHITE } from '../pebbleColours';
import { BREATH_PERIOD_S, BODY_AT, ELLIPSE, HALO, breathScale, lensRadius, livePebbleColours, pebbleRim } from '../pebbleModel';

describe('the breath', () => {
  it('is 6 seconds: it rises to 1.02 at 40% and is back to 1 at the end', () => {
    expect(BREATH_PERIOD_S).toBe(6);
    expect(breathScale(0)).toBeCloseTo(1, 10);
    expect(breathScale(0.4 * 6)).toBeCloseTo(1.02, 10);
    expect(breathScale(6)).toBeCloseTo(1, 10);
    expect(breathScale(6 + 0.4 * 6)).toBeCloseTo(1.02, 10);
  });

  it('follows the prototype curve: a quarter sine up, a quarter cosine down', () => {
    expect(breathScale(1.2)).toBeCloseTo(1 + 0.02 * Math.sin(0.5 * Math.PI * 0.5), 10);
    expect(breathScale(4.8)).toBeCloseTo(1 + 0.02 * Math.cos(0.5 * Math.PI * ((4.8 / 6 - 0.4) / 0.6)), 10);
  });

  it('never leaves 1..1.02', () => {
    for (let t = 0; t < 12; t += 0.07) {
      expect(breathScale(t)).toBeGreaterThanOrEqual(1 - 1e-12);
      expect(breathScale(t)).toBeLessThanOrEqual(1.02 + 1e-12);
    }
  });

  it('the lens breathes more gently and slower than the pebble: 1.5% on a 4 pi second sine', () => {
    expect(lensRadius(100, 0)).toBeCloseTo(100, 10);
    expect(lensRadius(100, Math.PI)).toBeCloseTo(101.5, 10);
    expect(lensRadius(100, 3 * Math.PI)).toBeCloseTo(98.5, 10);
  });
});

describe('the pebble look', () => {
  // every channel scaled and rounded, as the prototype does it
  const scaled = (hex: string, f: number) => srgbToHex(hexToRgb255(hex).map((v) => Math.round(v * f) / 255) as [number, number, number]);
  const palettes = (theme: Theme) => [bodyPalette('quiet', theme), bodyPalette('active', theme), neutralPalette(theme), moodPalette(0.4, 0.6, 0.65, theme)];

  it('is a slight ellipse, a little flatter than wide and turned 0.2 rad', () => {
    expect(ELLIPSE).toEqual({ ratio: 0.97, rotation: 0.2 });
  });

  it('the halo runs from 0.6 to 1.8 radii', () => {
    expect(HALO.innerRatio).toBeCloseTo(0.6 / 1.8, 10);
    expect(HALO.outerRadii).toBe(1.8);
  });

  it('night: a halo of the body colour at 22%; a body of highlight tint, the body colour at 82%, the shade colour at 45% (deep shaded rim)', () => {
    for (const c of palettes('night')) {
      expect(livePebbleColours(rgb9(c), false, 1)).toEqual({
        halo: [rgbaString({ hex: c.p, alpha: 0.22 }), rgbaString({ hex: c.p, alpha: 0 })],
        body: [rgbaString({ hex: mixSrgbHex(c.a, WHITE, 0.15), alpha: 0.95 }), rgbaString({ hex: scaled(c.p, 0.82), alpha: 0.93 }), rgbaString({ hex: scaled(c.s, 0.45), alpha: 0.96 })],
      });
    }
    expect(BODY_AT.night).toEqual([0, 0.5, 1]);
  });

  it('day: a halo washed 30% toward white at 28%; a body white at the lit edge, then the highlight 55% and the body 35% to white', () => {
    for (const c of palettes('day')) {
      expect(livePebbleColours(rgb9(c), true, 1)).toEqual({
        halo: [rgbaString({ hex: mixSrgbHex(c.p, WHITE, 0.3), alpha: 0.28 }), rgbaString({ hex: c.p, alpha: 0 })],
        body: [rgbaString({ hex: WHITE, alpha: 0.97 }), rgbaString({ hex: mixSrgbHex(c.a, WHITE, 0.55), alpha: 0.95 }), rgbaString({ hex: mixSrgbHex(c.p, WHITE, 0.35), alpha: 0.95 })],
      });
    }
    expect(BODY_AT.day).toEqual([0, 0.55, 1]);
  });

  it.each([['night', 0.22], ['day', 0.28]] as const)('%s: the glow swells the halo and leaves the body alone', (theme, alpha) => {
    const c = rgb9(bodyPalette('active', theme));
    const [still, swollen] = [livePebbleColours(c, theme === 'day', 1), livePebbleColours(c, theme === 'day', 1.8)];
    expect(swollen.body).toEqual(still.body);
    expect(Number(swollen.halo[0].split(',')[3].replace(')', ''))).toBeCloseTo(alpha * 1.8, 9);
  });

  it('has a rim line: white 18% at night, white 90% by day', () => {
    expect(pebbleRim('night')).toBe(rgbaString({ hex: WHITE, alpha: 0.18 }));
    expect(pebbleRim('day')).toBe(rgbaString({ hex: WHITE, alpha: 0.9 }));
  });
});
