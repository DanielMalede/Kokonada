// CLI for pebbleTokens.mjs.
//
//   node scripts/brand/generatePebbleTokens.mjs            write the module
//   node scripts/brand/generatePebbleTokens.mjs --check    exit 1 when the committed module is stale

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePebbleModule } from './pebbleTokens.mjs';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = path.resolve(APP_ROOT, '../../design-tokens/pebble.tokens.json');
const OUT = path.join(APP_ROOT, 'src/design/pg/tokens/pebble.generated.ts');

const next = generatePebbleModule(fs.readFileSync(SOURCE, 'utf8'));
if (process.argv.includes('--check')) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
  if (current !== next) {
    console.error('src/design/pg/tokens/pebble.generated.ts is stale: run node scripts/brand/generatePebbleTokens.mjs');
    process.exit(1);
  }
  console.log('pebble.generated.ts is fresh');
} else {
  fs.writeFileSync(OUT, next);
  console.log('wrote src/design/pg/tokens/pebble.generated.ts');
}
