/// <reference types="node" />
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { BASE } from '../../../tokens/tokens.generated.ts';
import { attributionGeometry, SPOTIFY_LOGO } from '../manifest.ts';
import { iconBounds, readPng, visibleBounds } from './__fixtures__/pngAlpha.ts';

// The attribution manifest (compliance X5, CA-B2-05; P3 charter §1 SHARED BASE, P4 charter §1, P2 spec §8):
//   · each shipped logo file's SHA-256, recomputed here from the bytes in assets/brand/spotify/ on every run, so a file
//     swapped or re-encoded without its manifest line fails;
//   · each file's own size and the bounds of its visible mark and of the icon inside it, measured here from the pixels
//     (alpha above 0), so the 70 dp floor is held on the visible mark and the exclusion zone on the icon's own height,
//     never on the PNG's box (CA-B2-05);
//   · white on the dark face and black on the light one (P2 spec §8 row 2).
// src/design/v2 imports nothing outside itself, so the bytes are read here by path; the composition root hands the
// component the same two files as Metro assets.

const ASSETS = path.resolve(__dirname, '../../../../../../assets/brand/spotify');

describe('the Spotify logo manifest holds the files that ship', () => {
  it('names exactly the two files in assets/brand/spotify, white on dark and black on light (v1 SpotifyAttribution draws the same two)', () => {
    expect(fs.readdirSync(ASSETS).filter((f) => f.endsWith('.png')).sort()).toEqual([SPOTIFY_LOGO.files.light.file, SPOTIFY_LOGO.files.dark.file].sort());
    expect([SPOTIFY_LOGO.files.dark.file, SPOTIFY_LOGO.files.light.file]).toEqual(['Spotify_Full_Logo_RGB_White.png', 'Spotify_Full_Logo_RGB_Black.png']);
  });

  it.each(['dark', 'light'] as const)('%s: the SHA-256 recorded is the file’s, recomputed from its bytes', (face) => {
    const entry = SPOTIFY_LOGO.files[face];
    const bytes = fs.readFileSync(path.join(ASSETS, entry.file));
    expect(crypto.createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
  });

  it.each(['dark', 'light'] as const)('%s: its size, visible mark and icon are the ones measured from its pixels', (face) => {
    const entry = SPOTIFY_LOGO.files[face];
    const png = readPng(fs.readFileSync(path.join(ASSETS, entry.file)));
    expect({ width: png.width, height: png.height }).toEqual(entry.size);
    expect(visibleBounds(png)).toEqual(entry.mark);
    expect(iconBounds(png)).toEqual(entry.icon);
  });

  it('the checks are not blind: a planted byte change fails the hash, and a cleared logo has nothing visible', () => {
    const bytes = Buffer.from(fs.readFileSync(path.join(ASSETS, SPOTIFY_LOGO.files.dark.file)));
    bytes[bytes.length - 20] = 255 - bytes[bytes.length - 20];
    expect(crypto.createHash('sha256').update(bytes).digest('hex')).not.toBe(SPOTIFY_LOGO.files.dark.sha256);
    const png = readPng(fs.readFileSync(path.join(ASSETS, SPOTIFY_LOGO.files.dark.file)));
    expect(() => visibleBounds({ ...png, alpha: () => 0 })).toThrow('nothing visible');
  });
});

describe('attributionGeometry: the logo’s size and clear space from the manifest (CA-B2-05)', () => {
  it.each([['s', BASE.icon.s], ['m', BASE.icon.m]] as const)('.%s: the file drawn %i dp tall; the visible mark at least 70 dp wide', (size, height) => {
    const g = attributionGeometry(size, BASE.icon);
    const f = SPOTIFY_LOGO.files.dark;
    expect(g.logo.height).toBeCloseTo(height, 9);
    expect(g.logo.width).toBeCloseTo((height * f.size.width) / f.size.height, 9);
    expect(g.markWidth).toBeGreaterThanOrEqual(SPOTIFY_LOGO.minMarkWidthDp);
    expect(g.markWidth).toBeCloseTo((g.logo.height * f.mark.width) / f.size.height, 9);
  });

  it.each(['s', 'm'] as const)('.%s: the clear space is half the icon’s visible height on every side of the visible mark, the PNG’s transparent margin counted', (size) => {
    const g = attributionGeometry(size, BASE.icon);
    const f = SPOTIFY_LOGO.files.dark;
    const dpPerPx = g.logo.height / f.size.height;
    const exclusion = (f.icon.height * dpPerPx) / 2;
    expect(g.exclusion).toBeCloseTo(exclusion, 9);
    expect(g.padding.left + f.mark.x * dpPerPx).toBeCloseTo(exclusion, 9);
    expect(g.padding.top + f.mark.y * dpPerPx).toBeCloseTo(exclusion, 9);
    expect(g.padding.right + (f.size.width - f.mark.x - f.mark.width) * dpPerPx).toBeCloseTo(exclusion, 9);
    expect(g.padding.bottom + (f.size.height - f.mark.y - f.mark.height) * dpPerPx).toBeCloseTo(exclusion, 9);
  });

  it('the two files share one geometry, so a face switch never moves the row', () => {
    const { dark, light } = SPOTIFY_LOGO.files;
    expect([light.size, light.mark, light.icon]).toEqual([dark.size, dark.mark, dark.icon]);
  });

  it('a size whose mark would fall under 70 dp is raised until the visible mark is 70 dp wide (planted icon tokens of 12)', () => {
    const g = attributionGeometry('s', { ...BASE.icon, s: 12 });
    expect(g.markWidth).toBeCloseTo(SPOTIFY_LOGO.minMarkWidthDp, 9);
    expect(g.logo.height).toBeGreaterThan(12);
  });
});
