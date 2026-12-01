// The DT-10 icon set as the Icon draws it: the shapes of design-tokens/icons/*.svg, one entry per file, on the files' own
// grid. The SVG files are the source of truth (the designer's F10 inventory: one set on a 24 grid with a 1.5 stroke);
// src/design/v2 imports nothing outside itself, so this module mirrors them, and __tests__/iconSet.test.ts parses every
// file and fails when the two differ. A generator emit replaces this hand-kept mirror when DT-10's measured renderer is
// chosen (UI-371).
//
// The subset (what the Icon can draw): a line, a polyline, a stroked circle (ring), a filled circle (dot) and one upper
// semicircle (arc). Every stroke is the icon.stroke token with round caps and joins; a dot has no stroke.

export type IconPoint = readonly [number, number];

export type IconShape =
  | { readonly kind: 'line'; readonly from: IconPoint; readonly to: IconPoint }
  | { readonly kind: 'polyline'; readonly points: readonly IconPoint[] }
  | { readonly kind: 'ring'; readonly centre: IconPoint; readonly r: number }
  | { readonly kind: 'dot'; readonly centre: IconPoint; readonly r: number }
  | { readonly kind: 'arc'; readonly centre: IconPoint; readonly r: number };

export interface IconSource {
  /** The side of the source's square viewBox. */
  readonly grid: number;
  /** A directional glyph (the back chevron) is drawn mirrored in RTL; every other glyph keeps its drawing. */
  readonly mirrorInRtl: boolean;
  readonly shapes: readonly IconShape[];
}

export const ICONS = {
  // The nav's Archive tab (P1 §2, charter §3 "Nav labels and icons"): a dial with its hands, the sessions behind. Proposed
  // by the chrome lane (PR-F10-B1b); the designer locks its geometry at G8 (UI-371).
  archive: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 12], r: 9 },
      { kind: 'polyline', points: [[12, 7], [12, 12], [15.5, 14]] },
    ],
  },
  // The TopBar's back on a pushed screen (P1 §2): it points to the start, so it mirrors.
  back: { grid: 24, mirrorInRtl: true, shapes: [{ kind: 'polyline', points: [[15, 5], [8, 12], [15, 19]] }] },
  // The nav's Body tab (P1 §2): one soft wave, never a clinical trace (the designer's D329-4: no ECG/QRS spike).
  body: { grid: 24, mirrorInRtl: false, shapes: [{ kind: 'polyline', points: [[3, 12], [7.5, 9], [12, 12], [16.5, 15], [21, 12]] }] },
  // The ticked box (P1 A.1 item 9, P11 S.1 item 4).
  check: { grid: 24, mirrorInRtl: false, shapes: [{ kind: 'polyline', points: [[5, 12.5], [9.5, 17], [19, 7.5]] }] },
  // A modal's and the reader's Close (P1 §2, §B.1).
  close: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [6, 6], to: [18, 18] },
      { kind: 'line', from: [18, 6], to: [6, 18] },
    ],
  },
  // The notice glyph (P1 §3, A.1 item 8; P10 §1 item 2).
  info: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 12], r: 9 },
      { kind: 'dot', centre: [12, 8], r: 1.125 },
      { kind: 'line', from: [12, 11.5], to: [12, 16.5] },
    ],
  },
  // The Avatar while the profile is pending, and with no usable letter (P1 §2).
  person: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 7.5], r: 3.25 },
      { kind: 'arc', centre: [12, 20.5], r: 7 },
    ],
  },
  // The nav's Session tab (P1 §2): the plate with one point at its lower right (the designer's round-1 note). Proposed by
  // the chrome lane; the designer locks it at G8 (UI-371).
  session: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 12], r: 9 },
      { kind: 'dot', centre: [15.5, 15.5], r: 1.5 },
    ],
  },
  // The nav's Session tab (P1 §2): the plate with one point at its lower right (the designer's round-1 note). Proposed by
  // the chrome lane; the designer locks it at G8 (UI-371).
  session: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 12], r: 9 },
      { kind: 'dot', centre: [15.5, 15.5], r: 1.5 },
    ],
  },
} as const satisfies Record<string, IconSource>;

export type IconName = keyof typeof ICONS;
