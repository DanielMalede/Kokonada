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

/**
 * The prototype's offline bar (.offl, prototype:86, :693) and the entry screens' wording: 46 from the top, 16 in from each
 * side, a 16 radius, 9 and 14 of padding, 8 between the cloud and the line, 12 type, the cloud 18. While it shows, the block under
 * it moves down 52 (.isoff .ab, prototype:44), in the 844 frame, scaled with the window's height like the block's own top.
 */
export const OFFLINE = { top: 46, inset: 16, radius: 16, padX: 14, padY: 9, between: 8, text: 12, line: 17.4, icon: 18, stroke: 1.5, fillAlpha: 0.1, rimAlpha: 0.2, shift: 52 } as const;

/** The offline bar's top in a window `height` dp high. */
export function offlineTop(height: number): number {
  return Math.round((OFFLINE.top * height) / PLAIN.baseHeight);
}

/** The block's top in a window `height` dp high: 400 of 844, scaled. */
export function blockTop(height: number, offline = false): number {
  return Math.round(((PLAIN.top + (offline ? OFFLINE.shift : 0)) * height) / PLAIN.baseHeight);
}

/**
 * Where the block stands: its window height for the top, and its bottom margin. Inside the surface (a surface frame is
 * given) the block is laid out in the surface's own frame, which on an edge-to-edge Android runs under the navigation bar, so
 * the margin is the prototype's 48 plus the bar's inset (SystemInsets.bottom). With no surface (the crash screen, which is
 * drawn when the app itself failed, or any missing provider) it is the window and the prototype's 48 alone: the screen still
 * draws, with nothing else loaded. A frame, an inset or a window that is not a finite positive number is ignored.
 */
export function plainBox(win: { height: number }, surface: { height: number } | null, bottomInset: number | null): { height: number; bottom: number } {
  const good = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  if (surface && good(surface.height)) return { height: surface.height, bottom: PLAIN.bottom + (good(bottomInset) ? bottomInset : 0) };
  return { height: win.height, bottom: PLAIN.bottom };
}
