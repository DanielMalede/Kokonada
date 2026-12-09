import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  RESOURCE_PATHS,
  adaptiveIconXml,
  colorsXml,
  launcherBackgroundXml,
  launcherForegroundXml,
  launcherMonochromeXml,
  resourceSet,
  splashVectorXml,
} from '../renderBrandV2.mjs';
import { ADAPTIVE_LENS_DP, ADAPTIVE_VIEWPORT_DP, markDiscs } from '../../../src/design/v2/brand/markGeometry';
import { BASE, DIRECTIONS } from '../../../src/design/v2/tokens/tokens.generated';

// renderBrandV2 (P12 spec §1-§3; DEC-195 P12-H A, P12-I A): the splash vectors (one per face), the splash grounds, the
// adaptive launcher layers and the monochrome, all from markGeometry.ts and the tokens. Hand-authored resources only:
// no bootsplash generator and no licensed option (CMP M7).

const ROOT = path.resolve(__dirname, '../../..'); // mobile/KokonadaHealth
const T = DIRECTIONS.abyss;

type Circle = { cx: number; cy: number; r: number };
/** Every circle a VectorDrawable path draws as `M x,y a r,r 0 1,0 2r,0 a r,r 0 1,0 -2r,0`. */
function circles(pathData: string): Circle[] {
  const re = /M([\d.]+),([\d.]+)a([\d.]+),([\d.]+) 0 1,0 ([\d.]+),0a[\d.]+,[\d.]+ 0 1,0 -([\d.]+),0/g;
  return Array.from(pathData.matchAll(re), (m) => {
    const r = Number(m[3]);
    expect(Number(m[4])).toBe(r);
    expect(Number(m[5])).toBeCloseTo(2 * r, 3);
    return { cx: Number(m[1]) + r, cy: Number(m[2]), r };
  });
}
const paths = (xml: string) => Array.from(xml.matchAll(/<path\b[^>]*\/>/g), (m) => m[0]);
const attr = (el: string, name: string) => new RegExp(`android:${name}="([^"]*)"`).exec(el)?.[1];
const expectDisc = (c: Circle, d: { cx: number; cy: number; r: number }) => {
  expect(c.cx).toBeCloseTo(d.cx, 2);
  expect(c.cy).toBeCloseTo(d.cy, 2);
  expect(c.r).toBeCloseTo(d.r, 2);
};

const FAKE = { lens: '#112233', bead: '#445566' };

describe('renderBrandV2 — splash vectors', () => {
  it('a 288 dp vector with the 128 lens centred and the bead in the lower right, in the colours given', () => {
    const SPLASH_VIEWPORT_DP = BASE.brand.mark.splashCanvas;
    expect(SPLASH_VIEWPORT_DP).toBe(288);
    const xml = splashVectorXml(FAKE);
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>\n<vector\b/);
    for (const k of ['width', 'height']) expect(attr(xml, k)).toBe(`${SPLASH_VIEWPORT_DP}dp`);
    for (const k of ['viewportWidth', 'viewportHeight']) expect(attr(xml, k)).toBe(String(SPLASH_VIEWPORT_DP));
    const [lensPath, beadPath, ...rest] = paths(xml);
    expect(rest).toEqual([]);
    expect(attr(lensPath, 'fillColor')).toBe(FAKE.lens);
    expect(attr(beadPath, 'fillColor')).toBe(FAKE.bead);
    const [lens, bead] = markDiscs(BASE.brand.mark.splash, SPLASH_VIEWPORT_DP);
    expect(BASE.brand.mark.splash).toBe(128);
    expectDisc(circles(attr(lensPath, 'pathData')!)[0], lens);
    expectDisc(circles(attr(beadPath, 'pathData')!)[0], bead);
    // inside the 192 dp circle (CMP-116)
    expect(lens.r).toBeLessThanOrEqual(96);
  });
});

describe('renderBrandV2 — grounds', () => {
  it('colorsXml writes bootsplash_background, plus any named colours, in order', () => {
    expect(colorsXml({ bootsplash_background: '#010203' })).toBe(
      '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="bootsplash_background">#010203</color>\n</resources>\n',
    );
    expect(colorsXml({ a: '#000001', b: '#000002' })).toContain('<color name="a">#000001</color>\n    <color name="b">#000002</color>');
  });
});

describe('renderBrandV2 — launcher', () => {
  it('the adaptive icon: the vector foreground, the ground background and the monochrome', () => {
    const xml = adaptiveIconXml();
    expect(xml).toContain('<background android:drawable="@drawable/ic_launcher_background"/>');
    expect(xml).toContain('<foreground android:drawable="@drawable/ic_launcher_foreground"/>');
    expect(xml).toContain('<monochrome android:drawable="@drawable/ic_launcher_monochrome"/>');
    expect(xml).not.toContain('@mipmap/');
  });

  it('the background is the launcher ground colour resource; no literal colour', () => {
    const xml = launcherBackgroundXml();
    expect(xml).toContain('<solid android:color="@color/launcher_background"/>');
    expect(xml).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('the foreground: a 60 lens on the 108 layer, inside the 66 safe circle, the dark treatment by colour resource', () => {
    const xml = launcherForegroundXml();
    for (const k of ['viewportWidth', 'viewportHeight']) expect(attr(xml, k)).toBe(String(ADAPTIVE_VIEWPORT_DP));
    expect(attr(xml, 'width')).toBe(`${ADAPTIVE_VIEWPORT_DP}dp`);
    const [lensPath, beadPath, ...rest] = paths(xml);
    expect(rest).toEqual([]);
    expect(attr(lensPath, 'fillColor')).toBe('@color/launcher_lens');
    expect(attr(beadPath, 'fillColor')).toBe('@color/launcher_bead');
    const [lens, bead] = markDiscs(ADAPTIVE_LENS_DP, ADAPTIVE_VIEWPORT_DP);
    expectDisc(circles(attr(lensPath, 'pathData')!)[0], lens);
    expectDisc(circles(attr(beadPath, 'pathData')!)[0], bead);
    expect(lens.r).toBeLessThanOrEqual(33);
    expect(xml).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('the monochrome: the lens silhouette with the bead knocked out, one even-odd path, no rings, no literal colour', () => {
    const xml = launcherMonochromeXml();
    const all = paths(xml);
    expect(all).toHaveLength(1);
    expect(attr(all[0], 'fillType')).toBe('evenOdd');
    expect(attr(all[0], 'fillColor')).toBe('@android:color/white');
    expect(xml).not.toContain('strokeColor');
    const [lens, bead] = markDiscs(ADAPTIVE_LENS_DP, ADAPTIVE_VIEWPORT_DP);
    const [c1, c2, ...more] = circles(attr(all[0], 'pathData')!);
    expect(more).toEqual([]);
    expectDisc(c1, lens);
    expectDisc(c2, bead);
    expect(xml).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('renderBrandV2 — the resource set from the tokens', () => {
  const fakeFace = (ground: string, lens: string, bead: string) => ({
    ground: { hex: ground },
    field: { restGlow: { hex: lens } },
    text: { primary: { hex: bead } },
    plate: { rim: { base: { hex: lens } } },
    bead: { setting: { hex: bead } },
  });
  const COLORS = { dark: fakeFace('#000010', '#000011', '#000012'), light: fakeFace('#000020', '#000021', '#000022') };

  it('every chartered resource, with each face’s splash in its own qualifier and the launcher on the dark treatment', () => {
    const set = resourceSet(COLORS);
    expect(Object.keys(set).sort()).toEqual([...RESOURCE_PATHS].sort());
    expect(set['values/colors.xml']).toBe(
      colorsXml({ bootsplash_background: '#000010', launcher_background: '#000010', launcher_lens: '#000011', launcher_bead: '#000012' }),
    );
    expect(set['values-notnight/colors.xml']).toBe(colorsXml({ bootsplash_background: '#000020' }));
    expect(set['drawable/bootsplash_logo.xml']).toBe(splashVectorXml({ lens: '#000011', bead: '#000012' }));
    expect(set['drawable-notnight/bootsplash_logo.xml']).toBe(splashVectorXml({ lens: '#000021', bead: '#000022' }));
    expect(set['drawable/ic_launcher_foreground.xml']).toBe(launcherForegroundXml());
    expect(set['mipmap-anydpi-v26/ic_launcher.xml']).toBe(adaptiveIconXml());
    expect(set['mipmap-anydpi-v26/ic_launcher_round.xml']).toBe(adaptiveIconXml());
  });

  it('fails loudly, naming the role, when the tokens hold no splash ground', () => {
    const { ground: _g, ...bareDark } = COLORS.dark;
    expect(() => resourceSet({ dark: bareDark, light: COLORS.light })).toThrow(/no colour token at ground/);
  });

  it('the files on disk are exactly what the tokens generate (run `node scripts/brand/renderBrandV2.mjs`)', () => {
    const set = resourceSet(T.color);
    for (const [rel, xml] of Object.entries(set)) {
      expect([rel, readFileSync(path.join(ROOT, 'android/app/src/main/res', rel), 'utf8')]).toEqual([rel, xml]);
    }
  });
});
