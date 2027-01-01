// RA-3: React Native does not resize a bundled picture while decoding it, and PictureCache keeps each one decoded for the
// app's life. So no file of a cached picture is more than 4 times as large as it is drawn (a tenth of margin); the two
// Spotify logos were the official 3432 x 940 files, about 13 MB each.
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { CACHED_PICTURES } from '../PictureCache';
import { SPOTIFY_ICONS, SPOTIFY_LOGOS } from '../SpotifyMark';
import { SPOTIFY_ICON, SPOTIFY_SCREEN_COPIES } from '../../../../design/v2/components/AttributionSlot/manifest';
import { readPng, visibleBounds } from '../../../../design/v2/components/AttributionSlot/__tests__/__fixtures__/pngAlpha';

const BRAND = path.resolve(__dirname, '../../../../../assets/brand/spotify');
/** Jest's asset transform gives the file's path from React Native's own jest folder. */
const fileOf = (source: unknown) => path.resolve(require.resolve('react-native/package.json'), '../jest/', (source as { testUri: string }).testUri);
const variant = (file: string, scale: number) => (scale === 1 ? file : file.replace(/\.png$/, `@${scale}x.png`));
const sizeOf = (file: string) => { const b = fs.readFileSync(file); return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }; };
const sha = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const isIcon = (name: string) => name.startsWith('Spotify_Primary_');

/** The largest box each is drawn in: the logo 24 high (88 wide), the icon 24, a direction line 40 by 24, a glyph 24 (the base file). */
const drawn = (file: string) => {
  const name = path.basename(file);
  if (name.startsWith('Spotify_Full_')) return { width: 88, height: 24 };
  return name.startsWith('dir-') ? { width: 40, height: 24 } : { width: 24, height: 24 };
};
const SCALES = [1, 2, 3, 4] as const;

it('every cached picture has a file for each density, none more than 4 times its drawn size plus a tenth', () => {
  const over: string[] = [];
  for (const source of CACHED_PICTURES) {
    const base = fileOf(source);
    const box = drawn(base);
    for (const scale of SCALES) {
      const file = variant(base, scale);
      if (!fs.existsSync(file)) { over.push(`${path.basename(file)} is missing`); continue; }
      const { width, height } = sizeOf(file);
      if (width > box.width * scale * 1.1 || height > box.height * scale * 1.1) over.push(`${path.basename(file)} is ${width} x ${height}`);
    }
  }
  expect(over).toEqual([]);
});

// Spotify's rules: the official file scaled down and nothing else. The hashes are of copies whose every pixel was checked to
// hold the official colour, only the coverage averaged; the visible mark and its clear space stand where the official file has them.
it.each([...SPOTIFY_LOGOS, ...SPOTIFY_ICONS].map((s) => [path.basename(fileOf(s)), s] as const))('%s: each copy is the official file, whole and in proportion', (name, source) => {
  const base = fileOf(source);
  const whole = readPng(fs.readFileSync(path.join(BRAND, isIcon(name) ? 'icon' : '', name)));
  const mark = visibleBounds(whole);
  for (const scale of SCALES) {
    const file = variant(base, scale);
    const png = readPng(fs.readFileSync(file));
    expect(Math.abs(png.width / png.height - whole.width / whole.height)).toBeLessThan(0.01);
    const m = visibleBounds(png);
    const k = png.width / whole.width;
    // Each edge of the visible mark within one pixel of where the official file has it.
    for (const [got, want] of [[m.x, mark.x * k], [m.y, mark.y * k], [m.x + m.width, (mark.x + mark.width) * k], [m.y + m.height, (mark.y + mark.height) * k]]) {
      expect(Math.abs(got - want)).toBeLessThanOrEqual(1);
    }
    const copy = path.basename(file);
    expect([copy, sha(file)]).toEqual([copy, SPOTIFY_SCREEN_COPIES[copy]]);
  }
});

it('the manifest names every scaled file and no other, and the icon files as their pack has them', () => {
  expect(fs.readdirSync(path.join(BRAND, 'screen')).sort()).toEqual(Object.keys(SPOTIFY_SCREEN_COPIES).sort());
  for (const face of ['dark', 'light'] as const) expect(sha(path.join(BRAND, SPOTIFY_ICON.files[face].file))).toBe(SPOTIFY_ICON.files[face].sha256);
  // Where the icon files came from is written beside them.
  expect(fs.readFileSync(path.resolve(BRAND, '../../../src/design/v2/components/AttributionSlot/manifest.ts'), 'utf8')).toContain('developer.spotify.com/images/guidelines/design/2024-spotify-logo-icon.zip');
});
