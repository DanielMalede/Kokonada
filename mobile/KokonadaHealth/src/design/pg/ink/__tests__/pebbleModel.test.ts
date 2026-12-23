// The pebble's look, from the prototype's pebble() (:412-418) and clearGlass() (:303-309): the 6 second breath, the halo, the
// shaded body, the rim, the slight ellipse; and the lens of a pebble that wears no colour.
import { hexToRgb255, rgbaString, srgbToHex } from '../../color/colour';
import { mixSrgbHex } from '../../color/moodField';
import { bodyPalette, moodPalette, neutralPalette } from '../../color/mood';
import { rgb9 } from '../moodLive';
import { PEBBLE_WHITE as WHITE } from '../pebbleColours';
import { BREATH_PERIOD_S, BODY_AT, ELLIPSE, breathScale, lensRadius, livePebbleColours, pebbleLook } from '../pebbleModel';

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
  const N = bodyPalette('quiet', 'night');
  const D = bodyPalette('quiet', 'day');
  const night = pebbleLook('night', N);
  const day = pebbleLook('day', D);
  // every channel scaled and rounded, as the prototype does it
  const scaled = (hex: string, f: number) => srgbToHex(hexToRgb255(hex).map((v) => Math.round(v * f) / 255) as [number, number, number]);

  it('is a slight ellipse, a little flatter than wide and turned 0.2 rad', () => {
    expect(ELLIPSE).toEqual({ ratio: 0.97, rotation: 0.2 });
  });

  it('night: the halo adds at 22% from the body colour out to nothing, 0.6 to 1.8 radii', () => {
    expect(night.halo.colors).toEqual([rgbaString({ hex: N.p, alpha: 0.22 }), rgbaString({ hex: N.p, alpha: 0 })]);
    expect(night.halo.innerRatio).toBeCloseTo(0.6 / 1.8, 10);
    expect(night.halo.outerRadii).toBe(1.8);
    expect(night.halo.blend).toBe('plus');
  });

  it('day: the halo is the body colour washed 30% toward white at 28%, laid over', () => {
    expect(day.halo.colors[0]).toBe(rgbaString({ hex: mixSrgbHex(D.p, WHITE, 0.3), alpha: 0.28 }));
    expect(day.halo.blend).toBe('srcOver');
  });

  it('night body: highlight tint, the body colour at 82%, the shade colour at 45% (deep shaded rim)', () => {
    const [a, b, c] = night.body.stops;
    expect(a.color).toBe(rgbaString({ hex: mixSrgbHex(N.a, WHITE, 0.15), alpha: 0.95 }));
    expect([a.at, b.at, c.at]).toEqual([0, 0.5, 1]);
    expect(b.color).toBe(rgbaString({ hex: scaled(N.p, 0.82), alpha: 0.93 }));
    expect(c.color).toBe(rgbaString({ hex: scaled(N.s, 0.45), alpha: 0.96 }));
  });

  it('day body: a white wash at the lit edge, the highlight 55% to white, the body 35% to white', () => {
    const [a, b, c] = day.body.stops;
    expect(a.color).toBe(rgbaString({ hex: WHITE, alpha: 0.97 }));
    expect(b.color).toBe(rgbaString({ hex: mixSrgbHex(D.a, WHITE, 0.55), alpha: 0.95 }));
    expect(c.color).toBe(rgbaString({ hex: mixSrgbHex(D.p, WHITE, 0.35), alpha: 0.95 }));
    expect([a.at, b.at, c.at]).toEqual([0, 0.55, 1]);
  });

  it('the lit focus sits up and to the left, a tenth of a radius wide', () => {
    expect(night.body.focus).toEqual({ x: -0.3, y: -0.35, r: 0.1 });
  });

  it('has a 1px rim line: white 18% at night, white 90% by day', () => {
    expect(night.rim).toEqual({ color: rgbaString({ hex: WHITE, alpha: 0.18 }), widthDp: 1 });
    expect(day.rim).toEqual({ color: rgbaString({ hex: WHITE, alpha: 0.9 }), widthDp: 1 });
  });

  it('the neutral palette makes a pebble too (the lens takes over only through its own weight)', () => {
    expect(pebbleLook('night', neutralPalette('night')).body.stops).toHaveLength(3);
  });
});

describe('the live colours of the pebble', () => {
  it('are the still pebble\'s, string for string, and only the halo swells with the glow', () => {
    for (const theme of ['night', 'day'] as const) for (const palette of [bodyPalette('active', theme), neutralPalette(theme), moodPalette(0.4, 0.6, 0.65, theme)]) {
      const look = pebbleLook(theme, palette);
      const live = livePebbleColours(rgb9(palette), theme === 'day', 1);
      expect(live.halo).toEqual(look.halo.colors);
      expect(live.body).toEqual(look.body.stops.map((s) => s.color));
      expect(BODY_AT[theme]).toEqual(look.body.stops.map((s) => s.at));
      const swollen = livePebbleColours(rgb9(palette), theme === 'day', 1.8);
      expect(swollen.body).toEqual(live.body);
      expect(Number(swollen.halo[0].split(',')[3].replace(')', ''))).toBeCloseTo((theme === 'day' ? 0.28 : 0.22) * 1.8, 9);
    }
  });
});
