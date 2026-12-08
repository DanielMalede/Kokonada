/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// tokens.extensions.generated.ts holds the hero scenes, hardest placements and sampling tables:
// capture and test data, not app styling. The architect's seam (v1lab-r1-reconciliation) keeps it
// out of the shipped app: only the lab, scripts and tests import it. Scripts live outside src/;
// this test holds src/ to the rule.

const SRC = path.resolve(__dirname, '../../../..');
const MODULE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"])[^'"\n]*tokens\.extensions\.generated(?:\.ts)?\1/;

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      sourceFiles(full, out);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const rel = (file: string) => path.relative(SRC, file).split(path.sep).join('/');
/**
 * Tests and the lab may import the extensions, and the dev-only field preview (design/v2/preview/), which
 * index.js reaches only under __DEV__ and no release bundle holds (scripts/jest/__tests__/devPreviewExcluded.test.ts);
 * nothing else under src/ may.
 */
// The test build (own:v2-test-build, UI-719): the two pages that draw the field (P2, P10) read its runtime statics
// (drift, rest lobes, fallback stops) through staticsFor, which today has no production token module, only this file.
const TEST_BUILD_FIELD_PAGES = ['pages/P2/SessionPage.tsx', 'pages/P10/OnboardingPage.tsx'];
const allowed = (file: string) => /(^|\/)__tests__\//.test(file) || file.startsWith('design/lab/') || file.startsWith('design/v2/preview/') || TEST_BUILD_FIELD_PAGES.includes(file);
const offenders = (files: Array<{ file: string; source: string }>) =>
  files.filter(({ file, source }) => MODULE.test(source) && !allowed(file)).map(({ file }) => file);

describe('only the lab, scripts and tests import tokens.extensions.generated.ts', () => {
  const files = sourceFiles(SRC).map((full) => ({ file: rel(full), source: fs.readFileSync(full, 'utf8') }));

  it('the scan sees the real tree, including a test that does import it', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.map((f) => f.file)).toContain('design/v2/tokens/useTokens.ts');
    expect(files.filter(({ source }) => MODULE.test(source)).map((f) => f.file)).toContain(
      'design/v2/tokens/__tests__/tokens.rules.test.ts',
    );
  });

  it('no app module imports it', () => {
    expect(offenders(files)).toEqual([]);
  });

  it('bites: an app module that imports it is flagged, a lab module is not', () => {
    const importLine = ["import { EXTENSIONS } from './tokens.extensions", ".generated.ts';"].join('');
    expect(offenders([{ file: 'design/v2/tokens/useTokens.ts', source: importLine }])).toEqual(['design/v2/tokens/useTokens.ts']);
    expect(offenders([{ file: 'design/lab/LabRoot.tsx', source: importLine }])).toEqual([]);
    expect(offenders([{ file: 'design/v2/preview/FieldPreview.tsx', source: importLine }])).toEqual([]);
    expect(offenders([{ file: 'design/v2/previewer/X.tsx', source: importLine }])).toEqual(['design/v2/previewer/X.tsx']);
  });

  // DEC-172: the field's runtime statics live in their own module so that app code can read them; the ban
  // must not reach it.
  it('the runtime statics module is not under the ban: an app module may import it', () => {
    const staticsLine = "import { STATICS } from '../tokens/tokens.statics.generated.ts';";
    expect(offenders([{ file: 'design/v2/field/FieldView.tsx', source: staticsLine }])).toEqual([]);
    expect(fs.existsSync(path.join(SRC, 'design/v2/tokens/tokens.statics.generated.ts'))).toBe(true);
  });
});
