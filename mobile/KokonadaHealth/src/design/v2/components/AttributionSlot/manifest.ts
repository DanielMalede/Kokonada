// The Spotify logo manifest (compliance X5, CA-B2-05; P3 charter §1, P4 charter §1, P2 spec §8): the two Full Logo files
// that ship in assets/brand/spotify/, each with its SHA-256, its own size and the bounds of its visible mark and of the
// icon inside it, all in the file's pixels. __tests__/manifest.test.ts recomputes every value from the bytes on each run.
//
//   · White on the dark face, black on the light one. The files keep their names: v1's SpotifyAttribution draws them too.
//   · Provenance: these are the files already in the repo. Whether each hash equals the file in Spotify's official brand
//     package is checked against that package outside the repo (UI-452); until then the hash pins what ships.
//   · The 70 dp floor is Spotify's minimum width for the full logo on a screen, measured on the visible mark, never the
//     PNG's box, and the clear space around the mark is half the icon's own visible height (CA-B2-05). They are the
//     brand's numbers, like the files' own sizes, not design tokens.
//
// attributionGeometry turns them into dp for an AttributionSlot size: the file is drawn at the icon token's height
// (.s 20, .m 24), raised only if the visible mark would fall under 70 dp, with padding that makes the clear space exact on
// every side once the file's own transparent margin is counted.

import type { Tokens } from '../../tokens/useTokens.ts';

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LogoFile {
  readonly file: string;
  readonly sha256: string;
  readonly size: { readonly width: number; readonly height: number };
  /** The visible pixels (alpha above 0). */
  readonly mark: PixelRect;
  /** The icon: the visible run from the mark's start to its first clear column. */
  readonly icon: PixelRect;
}

const GEOMETRY = {
  size: { width: 3432, height: 940 },
  mark: { x: 49, y: 14, width: 3334, height: 912 },
  icon: { x: 49, y: 14, width: 913, height: 912 },
} as const;

export const SPOTIFY_LOGO = {
  files: {
    dark: { file: 'Spotify_Full_Logo_RGB_White.png', sha256: '14a6a4faf018cf8b2f46a35a272db84b3d6b61a094707f225eb0106ea90ef979', ...GEOMETRY },
    light: { file: 'Spotify_Full_Logo_RGB_Black.png', sha256: '1bcde56ba74a65504dc22a5e29f8c42af42d1793ed5c34cc134882cc1f558494', ...GEOMETRY },
  },
  /** The full logo's minimum on-screen width, on the visible mark. */
  minMarkWidthDp: 70,
} as const satisfies { readonly files: { readonly dark: LogoFile; readonly light: LogoFile }; readonly minMarkWidthDp: number };

/** The slot's two sizes: .s on the strip and in Up Next's row, .m on P3 and P4. */
export type AttributionSize = 's' | 'm';

export interface AttributionGeometry {
  /** The file's drawn box, in dp. */
  readonly logo: { readonly width: number; readonly height: number };
  /** The visible mark's width, in dp: never under the floor. */
  readonly markWidth: number;
  /** The clear space on every side of the visible mark, in dp. */
  readonly exclusion: number;
  /** The padding around the drawn box that makes the clear space exact. */
  readonly padding: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
}

export function attributionGeometry(size: AttributionSize, icon: Pick<Tokens['base']['icon'], 's' | 'm'>): AttributionGeometry {
  const f = SPOTIFY_LOGO.files.dark;
  const atToken = icon[size] / f.size.height;
  const dpPerPx = Math.max(atToken, SPOTIFY_LOGO.minMarkWidthDp / f.mark.width);
  const exclusion = (f.icon.height * dpPerPx) / 2;
  const clear = (marginPx: number) => Math.max(0, exclusion - marginPx * dpPerPx);
  return {
    logo: { width: f.size.width * dpPerPx, height: f.size.height * dpPerPx },
    markWidth: f.mark.width * dpPerPx,
    exclusion,
    padding: {
      top: clear(f.mark.y),
      right: clear(f.size.width - f.mark.x - f.mark.width),
      bottom: clear(f.size.height - f.mark.y - f.mark.height),
      left: clear(f.mark.x),
    },
  };
}
