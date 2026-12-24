// CLI for licenses.mjs.
//
//   node scripts/licenses/generateLicenses.mjs            write the file
//   node scripts/licenses/generateLicenses.mjs --check    exit 1 when the committed file is stale

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLicenseData, licensesJson } from './licenses.mjs';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(APP_ROOT, 'src/pages/P9/v3/libraryLicenses.generated.json');

const next = licensesJson(APP_ROOT);
if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (current !== next) {
    console.error('src/pages/P9/v3/libraryLicenses.generated.json is stale: run node scripts/licenses/generateLicenses.mjs');
    process.exit(1);
  }
  console.log('libraryLicenses.generated.json is fresh');
} else {
  fs.writeFileSync(OUT, next);
  const { libraries } = buildLicenseData(APP_ROOT);
  const noText = libraries.filter((l) => !l.text);
  console.log(`wrote src/pages/P9/v3/libraryLicenses.generated.json: ${libraries.length} libraries`);
  console.log(`no licence text (id only): ${noText.length}`);
  for (const l of noText) console.log(`  ${l.name}@${l.version}  ${l.license}`);
}
