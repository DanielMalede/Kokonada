import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MARK_COLOR_ROLES, SPLASH_GROUND_ROLE } from '../../../src/design/v2/brand/markGeometry';
import { DIRECTIONS } from '../../../src/design/v2/tokens/tokens.generated';

// The native splash is the first frame of the brand: the OS draws it before React mounts (P12 spec §2; B1-RA-28, B1-RA-29,
// QA-161; DEC-195 P12-I A). These read the REAL resource files on disk. The v1 pins (the #060B11 abyss and the Aurora Seed
// source logo) are retired: one vector per face, under drawable/ (dark, also the undefined-night default, DEC-034) and
// drawable-notnight/ (light), on the face's ground, and no density bitmap left to beat the vector at its density.

const RES = path.resolve(__dirname, '../../../android/app/src/main/res');
const read = (...p: string[]) => readFileSync(path.join(RES, ...p), 'utf8');
const colourIn = (dir: string, name: string): string | null => {
  const f = path.join(RES, dir, 'colors.xml');
  if (!existsSync(f)) return null;
  const m = new RegExp(`<color name="${name}">([^<]+)</color>`).exec(readFileSync(f, 'utf8'));
  return m ? m[1].trim() : null;
};
const logoFilesIn = (dir: string) => readdirSync(path.join(RES, dir)).filter((f) => /^bootsplash_logo\./.test(f)).sort();
const dirs = () => readdirSync(RES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const fills = (xml: string) => Array.from(xml.matchAll(/android:fillColor="([^"]+)"/g), (m) => m[1]);
const T = DIRECTIONS.abyss.color;
const hexAt = (face: 'dark' | 'light', role: string) =>
  role.split('.').reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], T[face]) as { hex: string };

describe('bootsplash — the splash ground and mark per qualifier', () => {
  it('B1-RA-28: exactly values/ and values-notnight/ define bootsplash_background, each its face’s ground', () => {
    const definers = dirs().filter((d) => d.startsWith('values') && colourIn(d, 'bootsplash_background') !== null).sort();
    expect(definers).toEqual(['values', 'values-notnight']);
    expect(colourIn('values', 'bootsplash_background')).toBe(T.dark.ground.hex);
    expect(colourIn('values-notnight', 'bootsplash_background')).toBe(T.light.ground.hex);
    expect(SPLASH_GROUND_ROLE).toBe('ground');
  });

  it('B1-RA-29: exactly drawable/ and drawable-notnight/ hold the logo, each one vector, and no density bitmap remains', () => {
    const holders = dirs().filter((d) => d.startsWith('drawable') && logoFilesIn(d).length > 0).sort();
    expect(holders).toEqual(['drawable', 'drawable-notnight']);
    for (const d of holders) expect(logoFilesIn(d)).toEqual(['bootsplash_logo.xml']);
    const dark = read('drawable', 'bootsplash_logo.xml');
    const light = read('drawable-notnight', 'bootsplash_logo.xml');
    expect(dark).toMatch(/<vector\b/);
    expect(light).toMatch(/<vector\b/);
    expect(dark).not.toBe(light);
  });

  it.each(['dark', 'light'] as const)('the %s vector pins its lens and bead to the face’s colour roles, and nothing else', (face) => {
    const xml = read(face === 'dark' ? 'drawable' : 'drawable-notnight', 'bootsplash_logo.xml');
    const roles = MARK_COLOR_ROLES[face];
    expect(fills(xml)).toEqual([hexAt(face, roles.lens).hex, hexAt(face, roles.bead).hex]);
  });

  it('B1-RA-31: every AppTheme variant draws its window on the face ground, so the splash hands off with no flash', () => {
    const variants = dirs().filter((d) => d.startsWith('values') && existsSync(path.join(RES, d, 'styles.xml'))).sort();
    expect(variants).toEqual(['values', 'values-night', 'values-night-v27', 'values-v27']);
    for (const d of variants) {
      const theme = /<style name="AppTheme"[\s\S]*?<\/style>/.exec(read(d, 'styles.xml'))?.[0] ?? '';
      const ref = /<item name="android:windowBackground">@color\/([\w_]+)<\/item>/.exec(theme)?.[1];
      expect([d, ref]).toEqual([d, 'bootsplash_background']);
    }
    expect(colourIn('values', 'bootsplash_background')).toBe(T.dark.ground.hex);
    expect(colourIn('values-notnight', 'bootsplash_background')).toBe(T.light.ground.hex);
  });

  it('the theme still draws BootTheme’s logo and ground from these resources', () => {
    const styles = read('values', 'styles.xml');
    expect(styles).toContain('<item name="bootSplashBackground">@color/bootsplash_background</item>');
    expect(styles).toContain('<item name="bootSplashLogo">@drawable/bootsplash_logo</item>');
  });

  it('QA-161: the adaptive icon (square and round) carries the vector foreground and a monochrome layer, and no foreground PNG remains', () => {
    for (const f of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
      const xml = read('mipmap-anydpi-v26', f);
      expect(xml).toMatch(/<monochrome android:drawable="@drawable\/ic_launcher_monochrome"\/>/);
      expect(xml).toContain('<foreground android:drawable="@drawable/ic_launcher_foreground"/>');
    }
    const strays = dirs().filter((d) => readdirSync(path.join(RES, d)).some((f) => /^ic_launcher_foreground\.png$/.test(f)));
    expect(strays).toEqual([]);
  });

  it('the launcher colours: the dark ground behind the dark treatment in both faces, defined once', () => {
    expect(colourIn('values', 'launcher_background')).toBe(T.dark.ground.hex);
    expect(colourIn('values', 'launcher_lens')).toBe(T.dark.field.restGlow.hex);
    expect(colourIn('values', 'launcher_bead')).toBe(T.dark.text.primary.hex);
    expect(colourIn('values-notnight', 'launcher_background')).toBeNull();
  });
});
