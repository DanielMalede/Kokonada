// CLI for fontNotices.mjs.
//
//   node scripts/fonts/generateFontNotices.mjs            write the module
//   node scripts/fonts/generateFontNotices.mjs --check    exit 1 when the committed module is stale

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontNoticesModule } from './fontNotices.mjs';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FONTS = path.join(APP_ROOT, 'assets/fonts');
const OUT = path.join(APP_ROOT, 'src/pages/P9/v3/fontNotices.generated.ts');

const next = fontNoticesModule(FONTS);
if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (current !== next) {
    console.error('src/pages/P9/v3/fontNotices.generated.ts is stale: run node scripts/fonts/generateFontNotices.mjs');
    process.exit(1);
  }
  console.log('fontNotices.generated.ts is fresh');
} else {
  fs.writeFileSync(OUT, next);
  console.log('wrote src/pages/P9/v3/fontNotices.generated.ts');
}
