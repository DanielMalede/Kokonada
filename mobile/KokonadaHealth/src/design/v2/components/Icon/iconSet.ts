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
  /** A directional glyph (the back and forward chevrons) is drawn mirrored in RTL; every other glyph keeps its drawing. */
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
  // B3's status glyphs (P5 §0.10 DT-10; StatusMark's kinds, P6 §5, P9 §1): each on info's r 9 ring, so a status swaps
  // its shape without moving. check-circle: done (P6's "Connected"). Proposed by the F10 B3 lane (PR-F10-B3); the designer
  // locks their geometry at G8-4.
  'check-circle': {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'ring', centre: [12, 12], r: 9 },
      { kind: 'polyline', points: [[8, 12.5], [11, 15.5], [16.5, 9.5]] },
    ],
  },
  // The row's forward chevron (P5 §0.3 ListRow trailing, P8, P9, P14: a row that opens a page): back reflected across the
  // grid's vertical axis, so it points to the end and mirrors in RTL. Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  chevron: { grid: 24, mirrorInRtl: true, shapes: [{ kind: 'polyline', points: [[9, 5], [16, 12], [9, 19]] }] },
  // circle: off, nothing yet (an empty status).
  circle: { grid: 24, mirrorInRtl: false, shapes: [{ kind: 'ring', centre: [12, 12], r: 9 }] },
  // circle-dash: not available (P6 §3, YouTube and Garmin unconfigured): the ring broken into eight even dashes.
  'circle-dash': {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [10.24, 3.17], to: [13.76, 3.17] },
      { kind: 'line', from: [17, 4.52], to: [19.48, 7] },
      { kind: 'line', from: [20.83, 10.24], to: [20.83, 13.76] },
      { kind: 'line', from: [19.48, 17], to: [17, 19.48] },
      { kind: 'line', from: [13.76, 20.83], to: [10.24, 20.83] },
      { kind: 'line', from: [7, 19.48], to: [4.52, 17] },
      { kind: 'line', from: [3.17, 13.76], to: [3.17, 10.24] },
      { kind: 'line', from: [4.52, 7], to: [7, 4.52] },
    ],
  },
  // A modal's and the reader's Close (P1 §2, §B.1).
  close: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [6, 6], to: [18, 18] },
      { kind: 'line', from: [18, 6], to: [6, 18] },
    ],
  },
  // P9's "Withdraw age-check consent" row (P9 §1 RightsActionGroup): a page with its corner folded and two lines of text.
  // Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  document: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'polyline', points: [[14, 3.5], [6, 3.5], [6, 20.5], [18, 20.5], [18, 7.5], [14, 3.5]] },
      { kind: 'polyline', points: [[14, 3.5], [14, 7.5], [18, 7.5]] },
      { kind: 'line', from: [9, 12], to: [15, 12] },
      { kind: 'line', from: [9, 16], to: [15, 16] },
    ],
  },
  // P9's "Download your data" row (P9 §1): an arrow down onto a base line. Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  download: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [12, 4], to: [12, 15] },
      { kind: 'polyline', points: [[7.5, 10.5], [12, 15], [16.5, 10.5]] },
      { kind: 'line', from: [5, 19.5], to: [19, 19.5] },
    ],
  },
  // A destructive confirm's glyph (P5 §0.4; P9 §5: Delete account): an eraser on its line, strokes only, never red (R4).
  // Proposed by the F10 B3 lane (PR-F10-B3); the designer locks its geometry at G8-3.
  erase: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'polyline', points: [[9, 19.5], [4.5, 15], [13.5, 6], [19.5, 12], [12, 19.5], [9, 19.5]] },
      { kind: 'line', from: [9, 10.5], to: [15, 16.5] },
      { kind: 'line', from: [12, 19.5], to: [20, 19.5] },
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
  // LinkBack's trailing glyph (P3 §3 "LinkBack": a trailing link-out glyph): the item leaves the app. Proposed by the B2
  // lane (PR-F10-B2); the designer locks it at G8 (UI-371).
  'link-out': {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'polyline', points: [[11, 5], [5, 5], [5, 19], [19, 19], [19, 13]] },
      { kind: 'polyline', points: [[14, 5], [19, 5], [19, 10]] },
      { kind: 'line', from: [19, 5], to: [11, 13] },
    ],
  },
  // P9's "Other requests about your data" row (P9 §1, the mailto): an envelope and its flap. Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  mail: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'polyline', points: [[3.5, 6], [20.5, 6], [20.5, 18], [3.5, 18], [3.5, 6]] },
      { kind: 'polyline', points: [[3.5, 6.5], [12, 12.5], [20.5, 6.5]] },
    ],
  },
  // Transport's next (P3 §2 item 13): always LTR, never mirrored (P3 §4). Proposed by the B2 lane; the designer locks it at G8.
  next: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'polyline', points: [[6, 6], [15, 12], [6, 18], [6, 6]] },
      { kind: 'line', from: [18, 6], to: [18, 18] },
    ],
  },
  // The cover's placeholder while the art resolves or retries (P3 §3 "connecting", "cover retrying": media.note).
  // Proposed by the B2 lane; the designer locks it at G8.
  note: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'dot', centre: [8.5, 17], r: 2.75 },
      { kind: 'line', from: [11.25, 17], to: [11.25, 5] },
      { kind: 'line', from: [11.25, 5], to: [16.5, 7.5] },
    ],
  },
  // P2's Options IconButton (P2 §2 "Options IconButton": the options glyph, icon.m): three even dots on the centre line.
  // Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  options: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'dot', centre: [5.5, 12], r: 1.5 },
      { kind: 'dot', centre: [12, 12], r: 1.5 },
      { kind: 'dot', centre: [18.5, 12], r: 1.5 },
    ],
  },
  // Transport's pause, on the ink disc (P3 §2 item 13). Proposed by the B2 lane; the designer locks it at G8.
  pause: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [8, 5], to: [8, 19] },
      { kind: 'line', from: [16, 5], to: [16, 19] },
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
  // Transport's play, on the ink disc (P3 §2 item 13): the subset fills only a dot, never a polygon, so it is a stroked
  // triangle; the designer judges its weight on the 64 disc at G8-6 (D333-3, UI-371).
  // Proposed by the B2 lane; the designer locks it at G8.
  play: { grid: 24, mirrorInRtl: false, shapes: [{ kind: 'polyline', points: [[8, 5], [19, 12], [8, 19], [8, 5]] }] },
  // Transport's previous (P3 §2 item 13): always LTR, never mirrored. Proposed by the B2 lane; the designer locks it at G8.
  previous: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [6, 6], to: [6, 18] },
      { kind: 'polyline', points: [[18, 6], [9, 12], [18, 18], [18, 6]] },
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
  // The heart-rate strap (P6 §3 the Strap block, P9's Connections summary): the sensor pod on its band; never mirrored
  // (P6 §5). Proposed by the shared-components lane of the test build; the designer locks its geometry at G8 (UI-371).
  strap: {
    grid: 24,
    mirrorInRtl: false,
    shapes: [
      { kind: 'line', from: [2.5, 10], to: [8, 10] },
      { kind: 'line', from: [2.5, 14], to: [8, 14] },
      { kind: 'line', from: [16, 10], to: [21.5, 10] },
      { kind: 'line', from: [16, 14], to: [21.5, 14] },
      { kind: 'ring', centre: [12, 12], r: 4 },
      { kind: 'dot', centre: [12, 12], r: 1.25 },
    ],
  },
} as const satisfies Record<string, IconSource>;

export type IconName = keyof typeof ICONS;
