// P10's headless Skia for jest (the page's own: a page test never imports the lab's fixtures, labExclusion.test.ts). The
// components render as their children, a font has plain metrics (each glyph 0.6 em wide, ascent 0.93 em, descent 0.24
// em) so the rim words lay out, the enums are Skia's own values, and every other member is an inert callable that
// answers itself, so the Plate's rim, the rim words and FieldFallback's drawing run and draw nothing. What they draw is
// the components' own tests'.

import type { ReactNode } from 'react';

const StubView = ({ children }: { children?: ReactNode }) => children ?? null;

const inert: unknown = new Proxy(function inertFn() {}, {
  get: (_t, key) => (key === 'then' || typeof key === 'symbol' ? undefined : inert),
  apply: () => inert,
});

const widen = (o: Record<string | symbol, unknown>): unknown => new Proxy(o, {
  get: (t, key) => {
    if (typeof key === 'symbol' || key === 'then') return t[key];
    if (!(key in t)) return inert;
    const v = t[key];
    return v !== null && typeof v === 'object' ? widen(v as Record<string | symbol, unknown>) : v;
  },
});

function headlessFont(size: number) {
  return {
    getMetrics: () => ({ ascent: -0.93 * size, descent: 0.24 * size }),
    getGlyphIDs: (text: string) => Array.from(text, (c) => c.codePointAt(0) as number),
    getGlyphWidths: (ids: readonly number[]) => ids.map(() => 0.6 * size),
    dispose() {},
  };
}

export function skiaInert(): unknown {
  return widen({
    __esModule: true,
    Canvas: StubView, Group: StubView, Circle: StubView, Blur: StubView, Path: StubView, Paint: StubView,
    RadialGradient: StubView, LinearGradient: StubView, Fill: StubView, Rect: StubView, RoundedRect: StubView,
    Image: () => null, Picture: () => null,
    vec: (x: number, y: number) => ({ x, y }),
    useClock: () => ({ value: 0 }),
    Skia: {
      XYWHRect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
      Point: (x: number, y: number) => ({ x, y }),
      Color: (c: string) => c,
      Data: { fromURI: (uri: string) => Promise.resolve({ uri, dispose() {} }) },
    },
    matchFont: (style: { fontSize?: number } = {}) => headlessFont(style.fontSize ?? 14),
    PaintStyle: { Fill: 0, Stroke: 1 },
    TileMode: { Clamp: 0, Repeat: 1, Mirror: 2, Decal: 3 },
    FilterMode: { Nearest: 0, Linear: 1 },
    MipmapMode: { None: 0, Nearest: 1, Linear: 2 },
    ClipOp: { Difference: 0, Intersect: 1 },
  });
}
