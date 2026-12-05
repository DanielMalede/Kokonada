// RA-14 (PR349_resilience_delta_9f45382): safe-area-context's insets are physical, and on Android React
// Native swaps paddingLeft/paddingRight to start/end in RTL by default (I18nUtil.kt doLeftAndRightSwapInRTL = true).
// A physical inset must never feed a physical Left/Right style: use the port's logical start/end (SystemInsetsRoot
// maps them by I18nManager.isRTL) with paddingStart/paddingEnd or marginStart/marginEnd.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.join(__dirname, '..');
const walk = (d: string): string[] =>
  fs.readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) return f === '__tests__' || f === 'lab' ? [] : walk(p);
    return /\.tsx?$/.test(f) ? [p] : [];
  });
const files = walk(SRC);
const PHYSICAL = /\b(padding|margin)(Left|Right)\s*:[^,}\]\n]*\binsets\.(left|right)\b/g;

describe('RA-14: no physical side inset feeds a physical Left/Right style', () => {
  it('scans the app source (an empty scan cannot pass)', () => {
    expect(files.some((p) => p.endsWith(path.join('navigation', 'EmotionTabBar.tsx')))).toBe(true);
    expect(files.some((p) => p.endsWith(path.join('app', 'SystemInsetsRoot.tsx')))).toBe(true);
  });
  it.each(files.map((p) => [path.relative(SRC, p), p]))('%s', (_n, p) => {
    const hits = [...fs.readFileSync(p as string, 'utf8').matchAll(PHYSICAL)].map((m) => m[0]);
    expect(hits).toEqual([]);
  });
});
