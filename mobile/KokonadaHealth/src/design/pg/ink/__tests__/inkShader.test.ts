// The ink field's rules that need no GPU: its speed (the user's own tap, never the heart), its uniform layout, and that the
// spiral's phase is one whole cycle around the pebble (no hard line left of it). The shader against the reference is the
// skia project's test (inkShader.skia.test.ts); the contrast under text is inkContrast.test.ts.
import { bodyPalette } from '../../color/mood';
import { hexToRgb255 } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { INK_CELLS, INK_SKSL, INK_UNIFORM_FLOATS, inkSpeed, inkUniforms } from '../inkShader';
import { inkCell } from './__fixtures__/inkFieldReference';

describe('the field speed', () => {
  it('is 0.8 plus half the energy of the tap, a still field at rest', () => {
    expect(inkSpeed({ energy: 0, saver: false, frozen: false })).toBeCloseTo(0.8, 10);
    expect(inkSpeed({ energy: 1, saver: false, frozen: false })).toBeCloseTo(1.3, 10);
    expect(inkSpeed({ energy: 0.5, saver: false, frozen: false })).toBeCloseTo(1.05, 10);
  });

  // Prototype:398, and the ruling of 2026-12-23: battery saver slows the field to 0.45 and changes nothing else.
  it('is 0.45 of itself in battery saver, and nothing when frozen (reduced motion)', () => {
    expect(inkSpeed({ energy: 1, saver: true, frozen: false })).toBeCloseTo(1.3 * 0.45, 10);
    expect(inkSpeed({ energy: 0, saver: true, frozen: false })).toBeCloseTo(0.8 * 0.45, 10);
    expect(inkSpeed({ energy: 1, saver: true, frozen: true })).toBe(0);
    expect(inkSpeed({ energy: 1, saver: false, frozen: true })).toBe(0);
  });

  it('clamps an energy outside 0..1 (a tap is a point in the disc)', () => {
    expect(inkSpeed({ energy: 4, saver: false, frozen: false })).toBeCloseTo(1.3, 10);
    expect(inkSpeed({ energy: -4, saver: false, frozen: false })).toBeCloseTo(0.8, 10);
  });

  it('takes no heart rate: a reading handed in anyway changes nothing', () => {
    const base = { energy: 0.3, saver: false, frozen: false };
    expect(inkSpeed({ ...base, heartRate: 190, bpm: 190 } as typeof base)).toBe(inkSpeed(base));
  });
});

describe('the field grid', () => {
  it('is the contract grid, 82 by 178 cells', () => {
    expect(INK_CELLS).toEqual({ width: PEBBLE.layout.field.cells.columns, height: PEBBLE.layout.field.cells.rows });
    expect(INK_CELLS).toEqual({ width: 82, height: 178 });
  });
});

describe('the uniforms', () => {
  const args = { width: 390, height: 844, cx: 195, cy: 400, r: 124, tt: 7.5, dark: true, palette: bodyPalette('active', 'night') };

  it('are as many floats as the shader declares, in its order', () => {
    const u = inkUniforms(args);
    expect(u).toHaveLength(INK_UNIFORM_FLOATS);
    expect(u.slice(0, 2)).toEqual([390 / 82, 844 / 178]); // dp per cell
    expect(u.slice(2, 4)).toEqual([195, 400]); // the pebble
    expect(u[4]).toBe(124 + 18); // ro: the clear ring is the pebble's radius plus 18
    expect(u[5]).toBe(0.62); // floor with a pebble
    expect(u[6]).toBe(7.5);
    expect(u[7]).toBe(1); // night
    const unit = (hex: string) => hexToRgb255(hex).map((v) => v / 255);
    expect(u.slice(8)).toEqual([...unit(args.palette.p), ...unit(args.palette.s), ...unit(args.palette.a)]);
  });

  it('without a pebble the ring is gone and the floor is 0.8', () => {
    const u = inkUniforms({ ...args, r: 0, dark: false });
    expect(u[4]).toBe(-40);
    expect(u[5]).toBe(0.8);
    expect(u[7]).toBe(0);
  });

  it('is declared by the SkSL: one float2 per cell and centre, four floats, three float3 colours', () => {
    expect(INK_SKSL).toMatch(/uniform float2 cell;/);
    expect(INK_SKSL).toMatch(/uniform float2 centre;/);
    for (const name of ['ro', 'floorA', 'tt', 'dark']) expect(INK_SKSL).toMatch(new RegExp(`uniform float ${name};`));
    for (const name of ['cp', 'cs', 'ca']) expect(INK_SKSL).toMatch(new RegExp(`uniform float3 ${name};`));
  });
});

describe('the spiral phase', () => {
  const colours = { p: [1, 0, 0], s: [0, 1, 0], a: [0, 0, 1] } as const;
  const params = { cx: 195, cy: 400, tt: 0, ro: 142, floor: 0.62, dark: true, ...colours, warp: false };
  const ring = (n: number) => Array.from({ length: n }, (_, i) => {
    const th = -Math.PI + ((i + 0.5) / n) * 2 * Math.PI;
    return inkCell(195 + 200 * Math.cos(th), 400 + 200 * Math.sin(th), params).phase;
  });

  it('is one whole cycle around the pebble: it climbs through 0..1 once, and joins itself at the seam', () => {
    const phases = ring(720);
    let wraps = 0;
    let climbs = 0;
    for (let i = 1; i < phases.length; i++) {
      const d = phases[i] - phases[i - 1];
      if (d < -0.5) wraps += 1; // the one step where fract() wraps
      else if (d > 0) climbs += 1;
    }
    expect(wraps).toBe(1);
    expect(climbs).toBeGreaterThan(710);
    expect(Math.min(...phases)).toBeLessThan(0.01);
    expect(Math.max(...phases)).toBeGreaterThan(0.99);
    // the seam (the angle of ±π, left of the pebble): the two sides differ by one tiny step, never a jump
    const seam = Math.abs(phases[phases.length - 1] - phases[0]);
    expect(Math.min(seam, 1 - seam)).toBeLessThan(0.01);
  });
});
