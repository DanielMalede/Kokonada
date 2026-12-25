// renderSplashPebble: the system splash image, the app's pebble at rest (prototype SCN splash [195, 422, 80], L388; dev-spec
// "אייקון ומסך הפתיחה של המערכת": 160 dp across in a 240 dp canvas, so Android 12's icon circle, which holds 160 dp of a 240 dp
// icon on a coloured background, shows the whole pebble and nothing else). Run from the package root:
//   node scripts/brand/renderSplashPebble.mjs
// It writes assets/bootsplash/{logo,dark-logo}*.png (the files react-native-bootsplash's generator reads: the day pebble and the
// night one) and the five densities of drawable[-night]-*dpi/bootsplash_logo.png, then prints each file's size as a manifest.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pebbleRgba, encodePng, SPLASH } from './pebbleRaster.mjs';

const ROOT = process.cwd();
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const SOURCE_SUFFIX = { 1: '', 1.5: '@1,5x', 2: '@2x', 3: '@3x', 4: '@4x' };

async function put(file, png, manifest) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, png);
  manifest.push(`${path.relative(ROOT, file)} ${png.readUInt32BE(16)}x${png.readUInt32BE(20)} ${png.length} bytes`);
}

async function main() {
  const manifest = [];
  for (const theme of ['day', 'night']) {
    for (const [density, scale] of Object.entries(DENSITIES)) {
      const png = encodePng(pebbleRgba({ theme, canvasDp: SPLASH.canvasDp, pebbleDp: SPLASH.pebbleDp, scale }));
      const res = path.join(ROOT, 'android/app/src/main/res', theme === 'night' ? `drawable-night-${density}` : `drawable-${density}`, 'bootsplash_logo.png');
      await put(res, png, manifest);
      const src = path.join(ROOT, 'assets/bootsplash', `${theme === 'night' ? 'dark-logo' : 'logo'}${SOURCE_SUFFIX[scale]}.png`);
      await put(src, png, manifest);
    }
  }
  console.log(manifest.join('\n'));
}

// Run only when invoked directly.
if ((process.argv[1] || '').replace(/\\/g, '/').endsWith('scripts/brand/renderSplashPebble.mjs')) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
