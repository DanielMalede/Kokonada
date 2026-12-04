// RA-8 (PR349_resilience_ship_90a2acb): the edge-to-edge guard covers every production source set (main,
// debug, release, ...; the lab's set aside), any value of enforceNavigationBarContrast other than the literal
// true (a @bool reference included), and every Kotlin or Java file, not only MainActivity.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.join(__dirname, '..', '..', 'android', 'app', 'src');
const sets = fs.readdirSync(SRC).filter((s) => s !== 'lab' && fs.statSync(path.join(SRC, s)).isDirectory());
const walk = (d: string): string[] => fs.readdirSync(d).flatMap((f) => { const p = path.join(d, f); return fs.statSync(p).isDirectory() ? walk(p) : [p]; });

describe('RA-8: no production source set opts out of edge to edge or the contrast scrim', () => {
  const xml = sets.flatMap((s) => (fs.existsSync(path.join(SRC, s, 'res')) ? walk(path.join(SRC, s, 'res')) : []))
    .filter((p) => /[\\/]values[^\\/]*[\\/][^\\/]+\.xml$/.test(p));
  const kt = sets.flatMap((s) => walk(path.join(SRC, s))).filter((p) => p.endsWith('.kt') || p.endsWith('.java'));

  it('finds the main source set, its themes and its activities (so an empty scan cannot pass)', () => {
    expect(sets).toContain('main');
    expect(xml.some((p) => /[\\/]main[\\/]res[\\/]values[\\/]styles\.xml$/.test(p))).toBe(true);
    expect(kt.some((p) => p.endsWith('MainActivity.kt'))).toBe(true);
  });

  it.each(xml.map((p) => [path.relative(SRC, p), p]))('%s: no opt-out, contrast only ever literal true', (_n, p) => {
    const t = fs.readFileSync(p as string, 'utf8');
    expect(/windowOptOutEdgeToEdgeEnforcement/.test(t)).toBe(false);
    for (const m of t.matchAll(/enforceNavigationBarContrast"\s*>\s*([^<]*)</g)) expect(m[1].trim()).toBe('true');
  });
  it.each(kt.map((p) => [path.relative(SRC, p), p]))('%s: never turns the contrast scrim off', (_n, p) => {
    expect(fs.readFileSync(p as string, 'utf8')).not.toMatch(/isNavigationBarContrastEnforced\s*=\s*false|setNavigationBarContrastEnforced\(\s*false/);
  });
});
