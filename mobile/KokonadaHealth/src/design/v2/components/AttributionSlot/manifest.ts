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

// Spotify's own icon, from its 2024 icon pack: the two files as the pack has them, in assets/brand/spotify/icon/. Their source is
// https://developer.spotify.com/images/guidelines/design/2024-spotify-logo-icon.zip (a comment: the lane holds no address).
export const SPOTIFY_ICON = {
  files: {
    dark: { file: 'icon/Spotify_Primary_Logo_RGB_White.png', sha256: '710e1b3e1525a0d36fc7cef4ad96fe0c16ea0b819e5b02183128aa7b6c176630' },
    light: { file: 'icon/Spotify_Primary_Logo_RGB_Black.png', sha256: '14113bb619ec259ae51a713e4098038c2a51bc2e65ed5dd97da25aa72702d7a5' },
  },
} as const;

/** React Native decodes a bundled picture at its full size, so the app's pages draw copies of the official files scaled down per
 *  density (assets/brand/spotify/screen/): the same colour and transparency, no sharpening, the whole canvas with its margin. */
export const SPOTIFY_SCREEN_COPIES: Readonly<Record<string, string>> = {
  'Spotify_Full_Logo_RGB_Black.png': 'e32d4c2442f984860986cd7a28fbe7a6fe61971454027de9325b0bae20ca1004',
  'Spotify_Full_Logo_RGB_Black@2x.png': 'd2bb36f4fff045b69fa6b00438a37bcf10e8599d320fbceb255fca3dd097798d',
  'Spotify_Full_Logo_RGB_Black@3x.png': 'ccc770079b39f1e3db4baad4da05638884b10a8163a87da3c3e7c13720b9dbfa',
  'Spotify_Full_Logo_RGB_Black@4x.png': 'f40a66cfc91de734c7f3365e70dd491b320e7f20c6df9d2b67e2e6bb61980151',
  'Spotify_Full_Logo_RGB_White.png': '908e0e1fbe43b4c72ed62f89049c98e91eaca9b8fde8f90b78861cb304b7890d',
  'Spotify_Full_Logo_RGB_White@2x.png': '4910de4f2df47e1884510bfdf21e2ec05f9a189567bcba47c0fc4b664fd50a5e',
  'Spotify_Full_Logo_RGB_White@3x.png': 'e2b7cf0fd0e9bedee357fe3eb5ce65fe5f1ba42a75744297a1263a390376fb2f',
  'Spotify_Full_Logo_RGB_White@4x.png': '243721ee5c88e5664bdc6c0e39054bee76d75787101cbc7dde146caa350bc0f5',
  'Spotify_Primary_Logo_RGB_Black.png': '8163a69e17e72f7d6f4103310ce1dc32d9836de8c9431741f5006867d97f8cfa',
  'Spotify_Primary_Logo_RGB_Black@2x.png': '1c81f7280d1a4c84e39ef0344d71c95bb43e1644607e6851908dd49fc298d7b6',
  'Spotify_Primary_Logo_RGB_Black@3x.png': 'd6e0acdf8be5edb08c9f19c3d4fc46532387de57972e14a5cd3c610eed9528be',
  'Spotify_Primary_Logo_RGB_Black@4x.png': 'd6f5537e8478e1bdc00f050031f86270023ae14ec2c4044df2d1ba009df99a82',
  'Spotify_Primary_Logo_RGB_White.png': '13ebe15138a83e5088cc5736f9f9a8da5ddda45bb3d58318433ea6add595994f',
  'Spotify_Primary_Logo_RGB_White@2x.png': 'b8d04a95cfeb613ebec74fe91e917e1885e9dd254c4baed179b6e15eb62436e6',
  'Spotify_Primary_Logo_RGB_White@3x.png': 'c6d32d42c1faa53b02145b4de1198e2b40b1ad3238f4e53347ee19084926fbbc',
  'Spotify_Primary_Logo_RGB_White@4x.png': '4e74ef89ee7c4e505d8625f65573eff8d7aa4a3d4c81f5d7dedac79e95d2826a',
};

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
