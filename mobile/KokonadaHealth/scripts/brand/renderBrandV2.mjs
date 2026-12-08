// renderBrandV2 — writes P12's Android resources from the interim mark (src/design/v2/brand/markGeometry.ts) and the
// tokens (P12 spec §1-§3; DEC-195 P12-H A, P12-I A):
//   · values/colors.xml: the dark splash ground (also the undefined-night default, DEC-034) and the launcher colours;
//   · values-notnight/colors.xml: the light splash ground; no values-night defines it (RA-28);
//   · drawable/ and drawable-notnight/bootsplash_logo.xml: one 288 dp VectorDrawable per face, the 128 lens centred
//     inside the 192 dp circle (CMP-116), with no icon background;
//   · the adaptive launcher: a vector foreground (a 60 lens on the 108 layer, the dark treatment), the ground background
//     and the monochrome (the lens silhouette with the bead knocked out), by colour resource, never a literal.
// Hand-authored resources only: it never runs the bootsplash generator and never uses a licensed option (CMP M7).
// The generators are pure and unit-tested; the resource test holds the files on disk to them.
//
// Run from the package root: `node scripts/brand/renderBrandV2.mjs`. (import.meta is avoided so jest can load it.)

import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  ADAPTIVE_LENS_DP,
  ADAPTIVE_VIEWPORT_DP,
  SPLASH_GROUND_ROLE,
  markColors,
  markDiscs,
  tokenHex,
} from '../../src/design/v2/brand/markGeometry.ts';
import { BASE, DIRECTIONS } from '../../src/design/v2/tokens/tokens.generated.ts';

const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';
const ANDROID_NS = 'xmlns:android="http://schemas.android.com/apk/res/android"';

const num = (v) => String(+v.toFixed(3));

/** One circle as VectorDrawable pathData: two half arcs. */
function circlePath({ cx, cy, r }) {
  return `M${num(cx - r)},${num(cy)}a${num(r)},${num(r)} 0 1,0 ${num(2 * r)},0a${num(r)},${num(r)} 0 1,0 -${num(2 * r)},0`;
}

function vector(viewport, body) {
  return HEADER
    + `<vector ${ANDROID_NS}\n`
    + `    android:width="${viewport}dp" android:height="${viewport}dp"\n`
    + `    android:viewportWidth="${viewport}" android:viewportHeight="${viewport}">\n`
    + body
    + '</vector>\n';
}

const discPaths = (discs, fill) => discs.map((d) => `    <path android:pathData="${circlePath(d)}" android:fillColor="${fill[d.role]}"/>\n`).join('');

/** A splash logo: the 128 lens (brand.mark.splash) centred on the 288 canvas (brand.mark.splashCanvas), in one face's colours. */
export function splashVectorXml(colors) {
  const canvas = BASE.brand.mark.splashCanvas;
  return vector(canvas, discPaths(markDiscs(BASE.brand.mark.splash, canvas), colors));
}

/** A colors.xml holding the named colours in the order given. */
export function colorsXml(named) {
  const lines = Object.entries(named).map(([name, hex]) => `    <color name="${name}">${hex}</color>\n`).join('');
  return `${HEADER}<resources>\n${lines}</resources>\n`;
}

export function adaptiveIconXml() {
  return HEADER
    + `<adaptive-icon ${ANDROID_NS}>\n`
    + '    <background android:drawable="@drawable/ic_launcher_background"/>\n'
    + '    <foreground android:drawable="@drawable/ic_launcher_foreground"/>\n'
    + '    <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n'
    + '</adaptive-icon>\n';
}

export function launcherBackgroundXml() {
  return HEADER
    + `<shape ${ANDROID_NS} android:shape="rectangle">\n`
    + '    <solid android:color="@color/launcher_background"/>\n'
    + '</shape>\n';
}

export function launcherForegroundXml() {
  return vector(
    ADAPTIVE_VIEWPORT_DP,
    discPaths(markDiscs(ADAPTIVE_LENS_DP, ADAPTIVE_VIEWPORT_DP), { lens: '@color/launcher_lens', bead: '@color/launcher_bead' })
  );
}

/** The themed icon: one even-odd path, so the bead inside the lens is knocked out. The system tints it. */
export function launcherMonochromeXml() {
  const [lens, bead] = markDiscs(ADAPTIVE_LENS_DP, ADAPTIVE_VIEWPORT_DP);
  return vector(
    ADAPTIVE_VIEWPORT_DP,
    `    <path android:pathData="${circlePath(lens)}${circlePath(bead)}" android:fillType="evenOdd" android:fillColor="@android:color/white"/>\n`
  );
}

/** Every resource P12 writes, relative to android/app/src/main/res. */
export const RESOURCE_PATHS = [
  'values/colors.xml',
  'values-notnight/colors.xml',
  'drawable/bootsplash_logo.xml',
  'drawable-notnight/bootsplash_logo.xml',
  'drawable/ic_launcher_foreground.xml',
  'drawable/ic_launcher_background.xml',
  'drawable/ic_launcher_monochrome.xml',
  'mipmap-anydpi-v26/ic_launcher.xml',
  'mipmap-anydpi-v26/ic_launcher_round.xml',
];

/** The resources for a direction's colours per face ({ dark, light }). */
export function resourceSet(color) {
  const dark = markColors(color.dark, 'dark');
  const light = markColors(color.light, 'light');
  const darkGround = tokenHex(color.dark, SPLASH_GROUND_ROLE);
  const lightGround = tokenHex(color.light, SPLASH_GROUND_ROLE);
  return {
    'values/colors.xml': colorsXml({
      bootsplash_background: darkGround,
      launcher_background: darkGround,
      launcher_lens: dark.lens,
      launcher_bead: dark.bead,
    }),
    'values-notnight/colors.xml': colorsXml({ bootsplash_background: lightGround }),
    'drawable/bootsplash_logo.xml': splashVectorXml(dark),
    'drawable-notnight/bootsplash_logo.xml': splashVectorXml(light),
    'drawable/ic_launcher_foreground.xml': launcherForegroundXml(),
    'drawable/ic_launcher_background.xml': launcherBackgroundXml(),
    'drawable/ic_launcher_monochrome.xml': launcherMonochromeXml(),
    'mipmap-anydpi-v26/ic_launcher.xml': adaptiveIconXml(),
    'mipmap-anydpi-v26/ic_launcher_round.xml': adaptiveIconXml(),
  };
}

async function main() {
  const res = path.join(process.cwd(), 'android/app/src/main/res');
  const set = resourceSet(DIRECTIONS.abyss.color);
  for (const [rel, xml] of Object.entries(set)) {
    const file = path.join(res, rel);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, xml);
    console.log(`wrote ${rel}`);
  }
}

if ((process.argv[1] || '').replace(/\\/g, '/').endsWith('scripts/brand/renderBrandV2.mjs')) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
