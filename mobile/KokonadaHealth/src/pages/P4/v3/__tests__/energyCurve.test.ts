// The line of section 3 is the prototype's own path for each direction (prototype.html L1247), starting at x = 296.
import { curveKey, pathOf, samplePath, VIEW_W } from '../energyCurve';

describe('energyCurve', () => {
  it('each direction is its own path; the gentler rise is its own too', () => {
    expect(curveKey('auto', false)).toBe('auto');
    expect(curveKey('up', true)).toBe('upsoft');
    expect(curveKey('up', false)).toBe('up');
    expect(curveKey('down', true)).toBe('down');
    expect(pathOf('stay')).toBe('M296 36C220 36 80 36 4 36');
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
