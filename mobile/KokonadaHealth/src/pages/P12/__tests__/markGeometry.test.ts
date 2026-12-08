import { DIRECTIONS } from '../../../design/v2/tokens/tokens.generated.ts';
import {
  ADAPTIVE_LENS_DP,
  ADAPTIVE_VIEWPORT_DP,
  MARK,
  MARK_COLOR_ROLES,
  MARK_INTERIM,
  SPLASH_GROUND_ROLE,
  SPLASH_VIEWPORT_DP,
  markColors,
  markDiscs,
  tokenHex,
} from '../../../design/v2/brand/markGeometry.ts';

// P12 spec §1: the interim mark (DEC-024). A lens of radius R and a bead of 0.22R at (+0.354R, +0.354R), y down, in the
// calm lower-right quadrant; nothing else; labelled interim; never mirrored; its colours are token roles per face.

const T = DIRECTIONS.abyss;

describe('markGeometry (P12 spec §1)', () => {
  it('is a lens of radius R and a bead of 0.22R at (+0.354R, +0.354R), and nothing else; labelled interim', () => {
    expect(MARK).toEqual({ lens: { cx: 0, cy: 0, r: 1 }, bead: { cx: 0.354, cy: 0.354, r: 0.22 } });
    expect(Object.keys(MARK)).toEqual(['lens', 'bead']);
    expect(MARK_INTERIM).toBe(true);
  });

  it('the bead sits wholly inside the lens, in the lower-right quadrant', () => {
    const { bead } = MARK;
    expect(bead.cx).toBeGreaterThan(0);
    expect(bead.cy).toBeGreaterThan(0);
    expect(Math.hypot(bead.cx, bead.cy) + bead.r).toBeLessThan(MARK.lens.r);
  });

  it('the colour roles per face: dark field.restGlow / text.primary, light plate.rim.base / bead.setting', () => {
    expect(MARK_COLOR_ROLES).toEqual({
      dark: { lens: 'field.restGlow', bead: 'text.primary' },
      light: { lens: 'plate.rim.base', bead: 'bead.setting' },
    });
    expect(markColors(T.color.dark, 'dark')).toEqual({ lens: T.color.dark.field.restGlow.hex, bead: T.color.dark.text.primary.hex });
    expect(markColors(T.color.light, 'light')).toEqual({ lens: T.color.light.plate.rim.base.hex, bead: T.color.light.bead.setting.hex });
  });

  it('tokenHex fails loudly on a role the tokens do not hold, rather than painting a guess', () => {
    expect(tokenHex(T.color.dark, 'field.restGlow')).toBe(T.color.dark.field.restGlow.hex);
    expect(() => tokenHex(T.color.dark, 'field.noSuchRole')).toThrow(/field\.noSuchRole/);
    expect(() => tokenHex(T.color.dark, 'field')).toThrow(/field/);
  });

  it('the splash ground is the brand.mark.splashCanvas role (LB owes the token)', () => {
    expect(SPLASH_GROUND_ROLE).toBe('brand.mark.splashCanvas');
  });

  it('the platform canvases: a 288 splash viewport (CMP-116), a 60 lens on the 108 adaptive layer inside its 66 safe circle', () => {
    expect(SPLASH_VIEWPORT_DP).toBe(288);
    expect(ADAPTIVE_VIEWPORT_DP).toBe(108);
    expect(ADAPTIVE_LENS_DP).toBe(60);
    expect(ADAPTIVE_LENS_DP).toBeLessThanOrEqual(66);
  });

  it('markDiscs lays both discs out, y down, centred in a viewport, for a lens diameter', () => {
    const [lens, bead] = markDiscs(128, 288);
    expect(lens).toEqual({ role: 'lens', cx: 144, cy: 144, r: 64 });
    expect(bead.role).toBe('bead');
    expect(bead.cx).toBeCloseTo(144 + 0.354 * 64, 9);
    expect(bead.cy).toBeCloseTo(144 + 0.354 * 64, 9);
    expect(bead.r).toBeCloseTo(0.22 * 64, 9);
  });

  it('markDiscs defaults the viewport to the lens box', () => {
    const [lens, bead] = markDiscs(80);
    expect(lens).toEqual({ role: 'lens', cx: 40, cy: 40, r: 40 });
    expect(bead.cx).toBeCloseTo(40 + 0.354 * 40, 9);
  });
});
