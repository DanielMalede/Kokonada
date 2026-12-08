import { BASE } from '../../../tokens/tokens.generated.ts';
import { ICONS, type IconShape } from '../iconSet.ts';
import { parseIconSvg, readIconSources } from './__fixtures__/svgSubset.ts';

// DT-10's source of truth is one SVG set on a 24 grid with a 1.5 stroke, under design-tokens/icons/ (the designer's F10
// inventory). src/design/v2 imports nothing outside itself, so the Icon reads iconSet.ts, and this test holds the two
// equal: a source edited without its mirror, or a mirror edited without its source, fails here.

const H = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';

describe('the DT-10 icon set', () => {
  const sources = readIconSources();

  it('reads the real folder: one source per icon the B1 specs name (P1 §2 person, §3 the notice glyph, A.1 check; the TopBar back and close; the three nav glyphs, charter §3 "Nav labels and icons") the B2 media glyphs (P3 §2: Transport’s previous, play, pause and next; LinkBack’s link-out; the cover’s media.note placeholder) and the B3 status and confirm glyphs (P5 §0.4, §0.10: StatusMark’s check-circle, circle and circle-dash; the destructive confirm’s erase)', () => {
    expect(Object.keys(sources).sort()).toEqual(['archive', 'back', 'body', 'check', 'check-circle', 'chevron', 'circle', 'circle-dash', 'close', 'document', 'download', 'erase', 'info', 'link-out', 'mail', 'next', 'note', 'options', 'pause', 'person', 'play', 'previous', 'session', 'strap']);
  });

  it('iconSet.ts is the sources, shape for shape, name for name', () => {
    expect(Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, v.source]))).toEqual(ICONS);
  });

  it('every source is on the 24 grid with the icon.stroke token as its stroke', () => {
    for (const [name, s] of Object.entries(sources)) {
      expect([name, s.source.grid, s.strokeWidth]).toEqual([name, 24, BASE.icon.stroke]);
    }
  });

  it('only the back and forward chevrons mirror in RTL; check, close, info, person, the nav glyphs, the media glyphs and the strap never do (the nav order mirrors, not its glyphs; P3 §4: Transport stays LTR and its glyphs are never mirrored; P6 §5: the strap glyph never mirrors)', () => {
    expect(Object.entries(ICONS).filter(([, s]) => s.mirrorInRtl).map(([k]) => k).sort()).toEqual(['back', 'chevron']);
  });

  it('the row chevron (P5 §0.3, P8, P14) points forward: back reflected across the grid’s vertical axis, so in RTL each points where the other does in LTR', () => {
    const back = ICONS.back.shapes[0];
    if (back.kind !== 'polyline') throw new Error('back: one polyline');
    expect(ICONS.chevron.shapes).toEqual([{ kind: 'polyline', points: back.points.map(([x, y]) => [24 - x, y]) }]);
  });

  it('the P9 rights glyphs and the P2 options glyph are strokes and dots only, never an arc (download, mail, document; options is three even dots on the centre line)', () => {
    for (const name of ['download', 'mail', 'document', 'options', 'strap'] as const) {
      expect([name, (ICONS[name].shapes as readonly IconShape[]).every((s) => s.kind !== 'arc')]).toEqual([name, true]);
    }
    const dots = ICONS.options.shapes;
    expect(dots.map((d) => d.kind)).toEqual(['dot', 'dot', 'dot']);
    expect(dots.map((d) => (d.kind === 'dot' ? d.centre[1] : NaN))).toEqual([12, 12, 12]);
  });

  it('every shape sits inside the grid, its stroke included', () => {
    const half = BASE.icon.stroke / 2;
    for (const [name, s] of Object.entries(ICONS)) {
      const pts: (readonly [number, number, number])[] = s.shapes.flatMap((sh) =>
        sh.kind === 'line' ? [[...sh.from, half] as const, [...sh.to, half] as const]
          : sh.kind === 'polyline' ? sh.points.map((p) => [...p, half] as const)
            : sh.kind === 'dot' ? [[sh.centre[0] - sh.r, sh.centre[1] - sh.r, 0] as const, [sh.centre[0] + sh.r, sh.centre[1] + sh.r, 0] as const]
              : sh.kind === 'ring' ? [[sh.centre[0] - sh.r, sh.centre[1] - sh.r, half] as const, [sh.centre[0] + sh.r, sh.centre[1] + sh.r, half] as const]
                : [[sh.centre[0] - sh.r, sh.centre[1] - sh.r, half] as const, [sh.centre[0] + sh.r, sh.centre[1], half] as const]);
      for (const [x, y, pad] of pts) {
        expect([name, x - pad >= 0, y - pad >= 0, x + pad <= s.grid, y + pad <= s.grid]).toEqual([name, true, true, true, true]);
      }
    }
  });

  it('person (UI-431): the head clears the shoulders by 1.25 between their stroke edges, and the art spans y 3.5 to 21.25', () => {
    const half = BASE.icon.stroke / 2;
    const [head, shoulders] = ICONS.person.shapes;
    expect([head, shoulders]).toEqual([{ kind: 'ring', centre: [12, 7.5], r: 3.25 }, { kind: 'arc', centre: [12, 20.5], r: 7 }]);
    if (head.kind !== 'ring' || shoulders.kind !== 'arc') throw new Error('person: a ring and an arc');
    const headBottom = head.centre[1] + head.r + half;
    const shouldersTop = shoulders.centre[1] - shoulders.r - half;
    expect(shouldersTop - headBottom).toBeCloseTo(1.25, 10);
    expect([head.centre[1] - head.r - half, shoulders.centre[1] + half]).toEqual([3.5, 21.25]);
  });

  it('the B3 status glyphs share info’s r 9 ring, so a status swaps shape without moving: circle is the ring, check-circle adds a check, circle-dash breaks it into eight even dashes', () => {
    const ring = { kind: 'ring', centre: [12, 12], r: 9 };
    expect(ICONS.circle.shapes).toEqual([ring]);
    expect(ICONS['check-circle'].shapes[0]).toEqual(ring);
    expect(ICONS['check-circle'].shapes.slice(1).map((s) => s.kind)).toEqual(['polyline']);
    const dashes = ICONS['circle-dash'].shapes;
    expect(dashes).toHaveLength(8);
    for (const d of dashes) {
      if (d.kind !== 'line') throw new Error('circle-dash: lines only');
      for (const p of [d.from, d.to]) expect(Math.hypot(p[0] - 12, p[1] - 12)).toBeCloseTo(9, 1);
    }
    expect(ICONS.info.shapes[0]).toEqual(ring);
  });

  it('circle-dash’s eight dashes are evenly spaced: equal angular gaps between consecutive dash midpoints (RA-6)', () => {
    const mids = ICONS['circle-dash'].shapes.map((d) => {
      if (d.kind !== 'line') throw new Error('circle-dash: lines only');
      return Math.atan2((d.from[1] + d.to[1]) / 2 - 12, (d.from[0] + d.to[0]) / 2 - 12);
    });
    const step = (2 * Math.PI) / mids.length;
    mids.forEach((a, i) => {
      const next = mids[(i + 1) % mids.length];
      const gap = (((next - a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      expect(Math.abs(gap - step)).toBeLessThan(1e-2);
    });
  });

  // The never-red guard for erase is the Dialog's (Dialog.test.tsx: the glyph takes the onInk tone); a shape carries no colour.
  it('erase is drawn in strokes only: lines and a polyline, no ring, dot or arc', () => {
    expect(ICONS.erase.shapes.every((s) => s.kind === 'line' || s.kind === 'polyline')).toBe(true);
  });

  it('the body glyph is one soft wave, never a clinical trace (D329-4: no ECG/QRS spike)', () => {
    expect(ICONS.body.shapes).toEqual([{ kind: 'polyline', points: [[3, 12], [7.5, 9], [12, 12], [16.5, 15], [21, 12]] }]);
    expect(sources.body.source.shapes).toEqual(ICONS.body.shapes);
  });

  it.each([
    ['a rect', `${H}><rect x="2" y="2" width="4" height="4"/></svg>`, /outside the subset/],
    ['a curve', `${H}><path d="M2 2 C 4 4 6 6 8 8"/></svg>`, /one upper semicircle/],
    ['a lower arc', `${H}><path d="M5 20 A7 7 0 0 0 19 20"/></svg>`, /one upper semicircle/],
    ['a quarter arc', `${H}><path d="M5 20 A7 7 0 0 1 12 13"/></svg>`, /not an upper semicircle/],
    ['a filled stroked circle', `${H}><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>`, /either stroked/],
    ['a butt cap', H.replace('stroke-linecap="round"', 'stroke-linecap="butt"') + '><line x1="2" y1="2" x2="8" y2="8"/></svg>', /stroke-linecap/],
    ['an off-grid viewBox', H.replace('0 0 24 24', '0 0 24 20') + '><line x1="2" y1="2" x2="8" y2="8"/></svg>', /square grid/],
    ['nothing drawn', `${H}></svg>`, /no shape/],
  ])('refuses a planted source with %s, so the renderer never draws what it cannot', (_what, text, error) => {
    expect(() => parseIconSvg('planted.svg', text)).toThrow(error);
  });
});
