// The line of section 3 is the prototype's own path for each direction (prototype.html L1247), starting at x = 296.
import { curveKey, dashSpans, samplePath, VIEW_W } from '../energyCurve';

describe('energyCurve', () => {
  it('each direction is its own path; the gentler rise is its own too', () => {
    expect(curveKey('auto', false)).toBe('auto');
    expect(curveKey('up', true)).toBe('upsoft');
    expect(curveKey('up', false)).toBe('up');
    expect(curveKey('down', true)).toBe('down');
    expect(samplePath('stay')[0]).toMatchObject({ x: 296, y: 36 });
  });

  it('it runs from the start (x 296) to the end (x 4) of the set and stays inside the box', () => {
    for (const k of ['upsoft', 'auto', 'stay', 'down', 'up'] as const) {
      const pts = samplePath(k);
      expect(pts[0].x).toBeCloseTo(296);
      expect(pts[pts.length - 1].x).toBeCloseTo(4);
      expect(pts.every((p) => p.x >= 0 && p.x <= VIEW_W && p.y >= 0 && p.y <= 70)).toBe(true);
    }
  });

  it('"down" ends lower than it starts, "up" higher; "stay" is flat', () => {
    const y = (k: Parameters<typeof samplePath>[0]) => { const p = samplePath(k); return [p[0].y, p[p.length - 1].y]; };
    expect(y('down')[1]).toBeGreaterThan(y('down')[0]);
    expect(y('up')[1]).toBeLessThan(y('up')[0]);
    expect(y('stay')).toEqual([36, 36]);
  });
});

describe('the dash of a changed stretch (L1248, stroke-dasharray 7 6)', () => {
  it('is on for 7 and off for 6 along the path, cut inside a piece that is longer than a dash', () => {
    expect(dashSpans(0, 30)).toEqual([[0, 7 / 30], [13 / 30, 20 / 30], [26 / 30, 1]]);
  });
  it('a piece that starts in a gap or in a dash keeps the rhythm of the whole path', () => {
    expect(dashSpans(8, 4)).toEqual([]);
    expect(dashSpans(5, 4)).toEqual([[0, 0.5]]);
    expect(dashSpans(12, 3)).toEqual([[1 / 3, 1]]);
  });
  it('over 78 units, six periods, the line is on for 42', () => {
    const total = Array.from({ length: 26 }, (_, i) => dashSpans(i * 3, 3).reduce((s, [a, b]) => s + (b - a) * 3, 0)).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(42, 5);
  });
});
