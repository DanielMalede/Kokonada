// The board's geometry, in the surface's own frame (prototype session :520-:533, RIM :451, and its LAYL fix :1433). The parts
// that belong to the pebble (the rim words, the word inside it, the context row under it) follow the pebble's placement; the
// primary button stands on the tab bar; the top row sits under the status bar. Pure, so every phone size and text scale is
// tested without a device.
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { navLift } from '../../../design/pg/components/metrics';

export type RimKey = 'up' | 'down' | 'left' | 'right';
export type Point = { x: number; y: number };

export type BoardInput = {
  width: number;
  height: number;
  /** The status bar's height (the window is edge to edge). */
  insetTop: number;
  /** The board's pebble as the surface places it. */
  pebble: { cx: number; cy: number; r: number };
  /** A set is on: the mini player stands between the button and the tab bar. */
  mini: boolean;
  /** The mini player's height where the text made it taller than its 58. */
  miniHeight?: number;
  /** The context row's measured height (48 at 100% text). */
  ctxHeight: number;
  /** The primary button's measured height (50 at 100% text). */
  ctaHeight: number;
  /** Where the head column (title, sentence, list actions) ends, once measured. */
  headBottom?: number;
  /** The navigation bar's height (the system inset at the bottom): three buttons (48) lift the bottom parts (:192). */
  navBottom?: number;
};

export type BoardLayout = {
  topRow: number;
  rim: Record<RimKey, Point>;
  word: Point;
  ctxTop: number;
  /** From the frame's bottom to the primary button's bottom. */
  ctaBottom: number;
  /** From the frame's bottom to the mini player's bottom. */
  miniBottom: number;
  /** The context row has no place under the pebble (three buttons with a set on, :192 .ctxrow.hasmini; or no room between the
   *  plate and the button on a short phone): its pill rides in the top row (:524) and the row is not drawn. */
  ctxInTop: boolean;
  hidden: RimKey[];
};

const L = PEBBLE.layout;
const SESSION_R = L.pebblePlacement.screens.session[2];
/** The outer ring over the pebble's radius (RO 142 on the 124 pebble). */
const RING = L.plate.outerRingRadiusDp / SESSION_R;
const TOP_ROW = 42; // prototype :523
const UNDER_STATUS_BAR = 8;
const RIM_UP = 10;
const RIM_DOWN = 12;
const RIM_SIDE = 16;
const CTX_UNDER_RING = 38; // 580 - (400 + 142)
const CTA_OVER_TAB = 18; // bottom 100 = tab 20 + 62 + 18
const MINI_LIFT = 62; // bottom 162 with the mini player
const ROW_GAP = 8; // LAYL: the row ends 8 over the button
const BELOW_PLATE = 4; // LAYL: and never starts higher than 4 under the plate
const WORD_HALF = 9; // half the 18 dp line of a 12 px rim word
/** The list actions' 40 dp boxes carry about 10 dp of empty space under their words. */
const ACTION_PAD = 10;
/** body.nav3 :192: an element placed from the bottom rises 48 (.ab[style*=bottom]); the tab bar and the mini player rise 40 (navLift). */
const NAV3_AB_LIFT = 48;

/** How much taller than its 58 the text made the mini player: what stands on it rises by as much. */
export const miniExtra = (height: number): number => Math.max(0, height - L.miniPlayer.heightDp);

/** The mini player's bottom: 94 over the frame's bottom, raised with the tab bar on a three-button phone (:192). */
export function miniBottomOf(navBottom: number): number {
  return L.miniPlayer.bottomDp + navLift(navBottom);
}

export function boardLayout(input: BoardInput): BoardLayout {
  const { width, height, insetTop, pebble, mini, ctxHeight, ctaHeight, headBottom, navBottom = 0, miniHeight = L.miniPlayer.heightDp } = input;
  const nav3 = navLift(navBottom) > 0;
  const ro = pebble.r * RING;
  const rim: Record<RimKey, Point> = {
    up: { x: pebble.cx, y: pebble.cy - ro - RIM_UP },
    down: { x: pebble.cx, y: pebble.cy + ro + RIM_DOWN },
    right: { x: pebble.cx + ro + RIM_SIDE, y: pebble.cy },
    left: { x: pebble.cx - ro - RIM_SIDE, y: pebble.cy },
  };
  const ctaBottom = L.tabBar.bottomDp + L.tabBar.heightDp + CTA_OVER_TAB + (mini ? MINI_LIFT + miniExtra(miniHeight) : 0) + (nav3 ? NAV3_AB_LIFT : 0);
  const ctaTop = height - ctaBottom - ctaHeight;
  let ctxTop = pebble.cy + ro + CTX_UNDER_RING;
  const limit = ctaTop - ROW_GAP;
  const floor = pebble.cy + pebble.r + BELOW_PLATE;
  if (ctxTop + ctxHeight > limit) ctxTop = Math.max(floor, limit - ctxHeight);
  const ctxInTop = (nav3 && mini) || ctxTop + ctxHeight > limit;
  const hidden: RimKey[] = [];
  for (const k of ['up', 'down', 'left', 'right'] as RimKey[]) {
    const top = rim[k].y - WORD_HALF;
    const bottom = rim[k].y + WORD_HALF;
    if (!ctxInTop && top < ctxTop + ctxHeight && bottom > ctxTop - 2) hidden.push(k);
  }
  if (headBottom !== undefined && headBottom - ACTION_PAD > rim.up.y - WORD_HALF && !hidden.includes('up')) hidden.push('up');
  void width;
  return { topRow: Math.max(TOP_ROW, insetTop + UNDER_STATUS_BAR), rim, word: { x: pebble.cx, y: pebble.cy }, ctxTop, ctaBottom, miniBottom: miniBottomOf(navBottom), ctxInTop, hidden };
}
