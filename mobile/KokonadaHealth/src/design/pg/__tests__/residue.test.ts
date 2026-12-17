// T-25 no residue. After the migration no shipped file imports the Abyss direction, the Abyss generated tokens, or the Aurora
// `colors` object of src/design/tokens.ts. The new layer (src/design/pg) already holds that line, closure included. The
// OLD consumers outside src/design are other tracks' files (screens, navigation, auth, i18n): they keep working through the
// deprecated aliases, and the baseline file lists exactly which ones still do. It can only shrink: a file that starts
// importing the old layer fails here, and so does a file that stopped but is still listed (so the list is kept true).
import fs from 'node:fs';
import path from 'node:path';

const APP = path.resolve(__dirname, '../../../..');
const SRC = path.join(APP, 'src');
const BASELINE = path.join(__dirname, 'residue.baseline.json');

// matched against an import specifier ('../../design/tokens') or a repo-relative path (src/design/tokens.ts)
const OLD_LAYER = /design\/(tokens|theme|emotionAccent|auroraSurfaces|accentInk|contrast|system|components)(\/|\.|$)|design\/v2\/(tokens|components|field|clock|motion|preview|typeface\/TypefaceProvider)|direction\.abyss|design-tokens\/(base|direction)/;

function files(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '__tests__' || e.name === '__fixtures__') continue;
      files(p, out);
    } else if (/\.(ts|tsx|js|jsx)$/.test(e.name) && !/\.test\./.test(e.name)) out.push(p);
  }
  return out;
}
const rel = (f: string) => path.relative(APP, f).split(path.sep).join('/');
const importsOf = (f: string): string[] =>
  [...fs.readFileSync(f, 'utf8').matchAll(/(?:from|require\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);

describe('T-25 the new layer never reaches the old one', () => {
  const pg = files(path.join(SRC, 'design/pg'));

  it('no file of src/design/pg imports the Abyss tokens, the Aurora layer or the Abyss direction, directly', () => {
    const hits = pg.flatMap((f) => importsOf(f).filter((i) => OLD_LAYER.test(i)).map((i) => `${rel(f)} -> ${i}`));
    expect(hits).toEqual([]);
  });

  it('nor through anything it imports (the whole import closure)', () => {
    const seen = new Set<string>();
    const queue = [...pg];
    const reached: string[] = [];
    const resolve = (from: string, spec: string): string | null => {
      if (!spec.startsWith('.')) return null;
      const base = path.resolve(path.dirname(from), spec);
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
      }
      return null;
    };
    while (queue.length) {
      const f = queue.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      for (const spec of importsOf(f)) {
        const target = resolve(f, spec);
        if (!target) continue;
        if (OLD_LAYER.test(rel(target)) || /tokens\.generated|tokens\.extensions|tokens\.statics/.test(target)) reached.push(`${rel(f)} -> ${rel(target)}`);
        else queue.push(target);
      }
    }
    expect(reached).toEqual([]);
    expect(seen.size).toBeGreaterThan(pg.length);
  });
});

describe('T-25 the old consumers shrink and never grow', () => {
  const outside = files(SRC).filter((f) => !rel(f).startsWith('src/design/'));
  const current = outside.filter((f) => importsOf(f).some((i) => OLD_LAYER.test(i))).map(rel).sort();
  const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')) as { files: string[] };

  it('no file outside src/design starts importing the old layer', () => {
    expect(current.filter((f) => !baseline.files.includes(f))).toEqual([]);
  });

  it('a file that stopped importing it is taken off the baseline', () => {
    expect(baseline.files.filter((f) => !current.includes(f))).toEqual([]);
  });

  it('is still a real list (the migration is not done): the count is reported by this test', () => {
    expect(current.length).toBe(baseline.files.length);
  });
});
