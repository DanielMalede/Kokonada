import { parseArchiveRow, sameRow, type ArchiveRowView } from '../archiveParse.ts';

// RA-114 (P8 charter §4 "A bad row fails alone", §8 "the parse fuzz"): every row the port hands the page is untrusted.
// A malformed row never throws and never takes the page down: an invalid time gives a row with no time, a future time
// becomes now, taps that are not 1–3 finite points in [−1, 1] give a row with no points, and only a row with no id is
// dropped (it cannot be de-duplicated).

const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
const wire = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  createdAt: '2026-12-08T10:00:00.000Z',
  source: 'manual',
  taps: [{ x: 0.5, y: 0.25 }],
  erased: false,
  ...over,
});

describe('parseArchiveRow', () => {
  it('a well-formed manual row with points reads as "from your points", its time and its taps', () => {
    expect(parseArchiveRow(wire(), NOW)).toEqual<ArchiveRowView>({
      id: 'a1',
      at: Date.UTC(2026, 11, 8, 10, 0, 0),
      source: 'points',
      taps: [{ x: 0.5, y: 0.25 }],
    });
  });

  it('a live row is "from heart rate" with no points, whatever taps it carries; an erased live row too (item 56)', () => {
    expect(parseArchiveRow(wire({ source: 'live', taps: [{ x: 0.1, y: 0.1 }] }), NOW)).toMatchObject({ source: 'heartRate', taps: [] });
    expect(parseArchiveRow(wire({ source: 'live', erased: true, taps: [] }), NOW)).toMatchObject({ source: 'heartRate', taps: [] });
  });

  it('a manual row with no taps has no source to begin from', () => {
    expect(parseArchiveRow(wire({ taps: [] }), NOW)).toMatchObject({ source: 'none', taps: [] });
  });

  it.each([null, '', 'x', 1e20, undefined, {}, [], NaN, Infinity])('createdAt %p gives a row with no time, never a throw', (createdAt) => {
    expect(parseArchiveRow(wire({ createdAt }), NOW)).toMatchObject({ id: 'a1', at: null });
  });

  it('a future time becomes now', () => {
    expect(parseArchiveRow(wire({ createdAt: '2027-01-01T00:00:00.000Z' }), NOW)?.at).toBe(NOW);
  });

  it('a numeric epoch time is read', () => {
    expect(parseArchiveRow(wire({ createdAt: NOW - 1000 }), NOW)?.at).toBe(NOW - 1000);
  });

  it.each([
    ['a NaN coordinate', [{ x: NaN, y: 0 }]],
    ['a coordinate past 1', [{ x: 2, y: 0 }]],
    ['a coordinate past −1', [{ x: 0, y: -1.01 }]],
    ['four entries', [{ x: 0, y: 0.1 }, { x: 0.1, y: 0 }, { x: 0.2, y: 0 }, { x: 0.3, y: 0 }]],
    ['a missing x', [{ y: 0.3 }]],
    ['a string coordinate', [{ x: '0.1', y: 0 }]],
    ['a null entry', [null]],
    ['not an array', { x: 0, y: 0 }],
    ['one good and one bad', [{ x: 0.1, y: 0.1 }, { x: Infinity, y: 0 }]],
  ])('%s: the row has no points and is not "from your points"', (_name, taps) => {
    expect(parseArchiveRow(wire({ taps }), NOW)).toMatchObject({ id: 'a1', source: 'none', taps: [] });
  });

  it('three valid points at the edges are kept, as new plain objects', () => {
    const taps = [{ x: -1, y: 1 }, { x: 1, y: -1 }, { x: 0, y: 0, extra: 'dropped' }];
    const row = parseArchiveRow(wire({ taps }), NOW);
    expect(row?.taps).toEqual([{ x: -1, y: 1 }, { x: 1, y: -1 }, { x: 0, y: 0 }]);
  });

  it.each([null, undefined, 42, 'row', [], { createdAt: 'x' }, { id: '' }, { id: 7 }])('a row with no usable id (%p) is dropped, never thrown', (bad) => {
    expect(parseArchiveRow(bad, NOW)).toBeNull();
  });

  it('a fuzz of 2 000 random rows never throws', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
    const values: unknown[] = [null, undefined, '', 'x', 0, -0, 1e20, NaN, Infinity, -1, 2, {}, [], 'live', 'manual', true, { x: 0 }];
    for (let i = 0; i < 2000; i++) {
      const row = { id: pick(['a', '', null, 3]), createdAt: pick(values), source: pick(values), erased: pick(values),
        taps: pick([values, [pick(values)], [{ x: pick(values), y: pick(values) }], pick(values)]) };
      expect(() => parseArchiveRow(row, NOW)).not.toThrow();
    }
  });
});

describe('sameRow', () => {
  it('equal by value, taps included', () => {
    const a = parseArchiveRow(wire(), NOW)!;
    const b = parseArchiveRow(wire(), NOW)!;
    expect(sameRow(a, b)).toBe(true);
    expect(sameRow(a, parseArchiveRow(wire({ taps: [{ x: 0.5, y: 0.2 }] }), NOW)!)).toBe(false);
    expect(sameRow(a, parseArchiveRow(wire({ source: 'live' }), NOW)!)).toBe(false);
  });
});
