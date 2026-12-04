// RA-18 (PR349 /ship delta re-audit at 1c5cfc7): RA-14's class has two halves. logicalSides bans a physical inset
// feeding a physical Left/Right key; this bans the other half, a physical safe-area side (left/right) read anywhere
// but the one adapter (src/app/SystemInsetsRoot.tsx), so it can never feed paddingStart/End in RTL either.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.join(__dirname, '..');
const ADAPTER = path.join('app', 'SystemInsetsRoot.tsx');
const walk = (d: string): string[] =>
  fs.readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) return f === '__tests__' || f === 'lab' ? [] : walk(p);
    return /\.tsx?$/.test(f) ? [p] : [];
  });
const files = walk(SRC).filter((p) => !p.endsWith(ADAPTER));

export function sideReads(text: string): string[] {
  const hits: string[] = [];
  for (const m of text.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*useSafeAreaInsets\s*\(\s*\)/g)) {
    for (const h of text.matchAll(new RegExp(`\\b${m[1]}\\s*\\.\\s*(left|right)\\b`, 'g'))) hits.push(h[0]);
  }
  for (const m of text.matchAll(/\{([^}]*)\}\s*=\s*useSafeAreaInsets\s*\(\s*\)/g)) {
    if (/\b(left|right)\b/.test(m[1])) hits.push(m[0].trim());
  }
  for (const h of text.matchAll(/useSafeAreaInsets\s*\(\s*\)\s*\.\s*(left|right)\b/g)) hits.push(h[0]);
  return hits;
}

describe('RA-18: no physical safe-area side is read outside the inset adapter', () => {
  it('scans real readers (an empty scan cannot pass)', () => {
    const readers = files.filter((p) => /useSafeAreaInsets\s*\(/.test(fs.readFileSync(p, 'utf8')));
    expect(readers.some((p) => p.endsWith(path.join('onboarding', 'OnboardingScreen.tsx')))).toBe(true);
    expect(readers.some((p) => p.endsWith(path.join('connect', 'MoodOnlyBar.tsx')))).toBe(true);
  });
  it('planted: a physical side into a logical key is caught (logicalSides misses this one)', () => {
    expect(sideReads('const insets = useSafeAreaInsets();\nconst s = { paddingStart: space.xl + insets.left };')).toHaveLength(1);
    expect(sideReads('const { top, right } = useSafeAreaInsets();')).toHaveLength(1);
    expect(sideReads('const e = useSafeAreaInsets().right;')).toHaveLength(1);
    expect(sideReads('const insets = useSafeAreaInsets();\nconst s = { paddingTop: insets.top };')).toEqual([]);
  });
  it.each(files.map((p) => [path.relative(SRC, p), p]))('%s', (_n, p) => {
    expect(sideReads(fs.readFileSync(p as string, 'utf8'))).toEqual([]);
  });
});
