/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

// RA-9, RA-10, RA-11 (#351 /ship audit at a0ef5d7). Jest cannot run Kotlin, so the normalizer's predicate, its
// survival under R8 and the decoration it does not cover are pinned by source.
const APP = path.resolve(__dirname, '../..');
const TEXT = path.join(APP, 'android/app/src/main/java/com/kokonadahealth/text');
const read = (f: string): string => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const stripKt = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const stripPro = (s: string): string => s.replace(/#[^\n]*/g, '');

const functionBody = (code: string, name: string): string => {
  const start = code.search(new RegExp(`fun ${name}\\(`));
  if (start < 0) return '';
  const open = code.indexOf('{', start);
  if (open < 0) return '';
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === '{') depth += 1;
    if (code[i] === '}') depth -= 1;
    if (depth === 0) return code.slice(open + 1, i);
  }
  return '';
};

describe('UnderlineSpanNormalizer swaps RN underline spans and nothing else (RA-9)', () => {
  const post = functionBody(stripKt(read(path.join(TEXT, 'UnderlineSpanNormalizer.kt'))), 'onPostProcessSpannable');

  it("skips every span that is not RN's underline, and never leaves the loop early", () => {
    expect(post.length).toBeGreaterThan(0);
    expect(post).toMatch(
      /for \(span in text\.getSpans\(0, text\.length, CanvasEffectSpan::class\.java\)\) \{\s*if \(span\.javaClass\.name != RN_UNDERLINE_SPAN\) continue\s*val start = /,
    );
    expect(post).not.toMatch(/\b(break|return)\b/);
    expect(post).not.toMatch(/[=]=\s*RN_UNDERLINE_SPAN/);
    expect(post.match(/RN_UNDERLINE_SPAN/g)).toHaveLength(1);
  });
});

const PROGUARD = path.join(APP, 'android/app/proguard-rules.pro');
const KEEPS_RN_UNDERLINE = /-keep(names)?\s+class\s+com\.facebook\.react\.views\.text\.internal\.span\.ReactUnderlineSpan\b/;

describe("the class-name match survives the release build (RA-10)", () => {
  it("release minify stays off, or proguard keeps RN's underline span name", () => {
    const gradle = stripKt(read(path.join(APP, 'android/app/build.gradle')));
    const flag = gradle.match(/def enableProguardInReleaseBuilds = (true|false)/);
    expect(flag).not.toBeNull();
    const minifyLines = gradle.match(/minifyEnabled\s+\S+/g) ?? [];
    expect(minifyLines.length).toBeGreaterThan(0);
    for (const l of minifyLines) expect(['minifyEnabled enableProguardInReleaseBuilds', 'minifyEnabled false', 'minifyEnabled true']).toContain(l.replace(/\s+/g, ' '));
    const minifies = flag?.[1] === 'true' || minifyLines.some((l) => /\btrue\b/.test(l));
    const rules = stripPro(read(PROGUARD));
    const keeps = KEEPS_RN_UNDERLINE.test(rules);
    expect(!minifies || keeps).toBe(true);
  });

  // The keep rule is in place now, so turning R8 on later cannot rename the class the normalizer matches by name.
  it("proguard keeps RN's underline span name whether or not minify is on today", () => {
    expect(stripPro(read(PROGUARD))).toMatch(KEEPS_RN_UNDERLINE);
  });
});

describe('no app text asks for line-through, which the normalizer does not cover in RTL (RA-11)', () => {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '__tests__' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) out.push(p);
    }
    return out;
  };

  it('src and App.tsx hold no line-through', () => {
    const files = [...walk(path.join(APP, 'src')), path.join(APP, 'App.tsx')].filter((f) => fs.existsSync(f));
    expect(files.length).toBeGreaterThan(100);
    const hits = files.filter((f) => /line-through/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(APP, f).split(path.sep).join('/'))).toEqual([]);
  });
});
