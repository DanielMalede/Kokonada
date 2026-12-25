// The prototype's PLAIN layout (prototype:885), which the crash, update and server-down screens share: a text block that
// starts at y 400 of 844, 30 in from each side and ends 48 above the bottom; inside it a scroll (20 above its first line, 12
// between lines, a 12 tail, its last 24 faded) over a column of buttons 16 below it and 10 apart. The measures below are the
// reference render's (proto-ref he-dark/{crash,update,down}.json), not the type scale's rounding: line heights are the
// prototype's ratios (1.12, 1.55, 1.45) of its sizes. Pure data, so the crash screen can use it with nothing else loaded.

export const PLAIN = {
  /** The frame the prototype is drawn in; the block's top keeps the same fraction of the window's height (as the pebble's placement does). */
  baseHeight: 844,
  top: 400,
  bottom: 48,
  inset: 30,
  /** Inside the scroll. */
  scrollPadTop: 20,
  scrollGap: 12,
  scrollTail: 12,
  fadeBottom: 24,
  /** Between the scroll and the buttons. */
  blockGap: 16,
  /** Between the buttons. */
  actionsGap: 10,
  title: { size: 32, line: 35.84 },
  body: { size: 16, line: 24.8 },
  small: { size: 12, line: 17.4 },
  link: { size: 14, line: 20.3 },
  /** .cta: 50 high, a full pill. */
  ctaHeight: 50,
  ctaPadX: 24,
  ctaLine: 23.2,
  /** A link: 48 high. */
  linkHeight: 48,
  linkPadX: 8,
  /** The plain pebble's rim. */
  rim: 1,
} as const;

/** The block's top in a window `height` dp high: 400 of 844, scaled. */
export function blockTop(height: number): number {
  return Math.round((PLAIN.top * height) / PLAIN.baseHeight);
}
