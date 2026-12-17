// The colour helpers every component reads through: hex+alpha to rgba, compositing, contrast (T-10 maths).
import { PEBBLE } from '../../tokens/pebble.generated';
import { compositeOver, contrastOn, hexToRgb255, rgbaString, srgb01 } from '../colour';

describe('hexToRgb255 / srgb01', () => {
  it('reads #RRGGBB, case-insensitively', () => {
    expect(hexToRgb255(PEBBLE.themes.night.ground.hex)).toEqual([3, 12, 21]);
    expect(hexToRgb255(PEBBLE.themes.night.ground.hex.toLowerCase())).toEqual([3, 12, 21]);
  });
  it('rejects anything that is not #RRGGBB', () => {
    expect(() => hexToRgb255('red')).toThrow();
    expect(() => hexToRgb255('#12345')).toThrow();
  });
  it('srgb01 divides by 255', () => {
    expect(srgb01({ hex: PEBBLE.constant.white.hex })).toEqual([1, 1, 1]);
  });
});

describe('rgbaString', () => {
  it('writes alpha 1 when the colour has none', () => {
    // eslint-disable-next-line kokonada/no-color-literals -- expected output of the converter under test
    expect(rgbaString({ hex: PEBBLE.constant.white.hex })).toBe('rgba(255, 255, 255, 1)');
  });
  it('keeps the alpha the token carries', () => {
    // eslint-disable-next-line kokonada/no-color-literals -- expected output of the converter under test
    expect(rgbaString(PEBBLE.themes.night.hairline)).toBe('rgba(255, 255, 255, 0.12)');
  });
  it('an alpha override wins (a pressed or disabled state)', () => {
    // eslint-disable-next-line kokonada/no-color-literals -- expected output of the converter under test
    expect(rgbaString(PEBBLE.themes.night.hairline, 0.5)).toBe('rgba(255, 255, 255, 0.5)');
  });
});

describe('compositeOver', () => {
  it('an opaque colour is itself', () => {
    const c = { hex: PEBBLE.themes.night.primary.fill.hex };
    expect(compositeOver(c, PEBBLE.themes.night.ground)).toEqual(srgb01(c));
  });
  it('alpha 0 shows the ground', () => {
    expect(compositeOver({ hex: PEBBLE.constant.white.hex, alpha: 0 }, PEBBLE.themes.night.ground)).toEqual(srgb01(PEBBLE.themes.night.ground));
  });
  it('half white over black is mid grey in gamma space', () => {
    const [r] = compositeOver({ hex: PEBBLE.constant.white.hex, alpha: 0.5 }, { hex: PEBBLE.constant.spotifyPlate.hex });
    expect(r).toBeGreaterThan(0.5);
    expect(r).toBeLessThan(0.65);
  });
});

describe('contrastOn', () => {
  it('a colour on itself is 1', () => {
    expect(contrastOn({ hex: PEBBLE.constant.white.hex }, { hex: PEBBLE.constant.white.hex })).toBeCloseTo(1, 5);
  });
  it('night text 1 on the night ground is far above 10', () => {
    const a = contrastOn(PEBBLE.themes.night.text[1], PEBBLE.themes.night.ground);
    expect(a).toBeGreaterThan(10);
  });
});
