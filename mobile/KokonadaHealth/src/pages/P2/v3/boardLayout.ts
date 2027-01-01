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
  /** The row's height without the context pill, measured while the pill rides in the top row (C-13): where the row then goes. */
  rowHeight?: number;
  /** The row's height with the plan pill gone up too (UI-1139): only the Spotify strip is left in it. */
  stripHeight?: number;
  /** The primary button's measured height (50 at 100% text). */
  ctaHeight: number;
  /** The top row's measured height: one 48 dp line, or two when its raised pills wrapped under the status pill (UI-1165). */
  topHeight?: number;
  /** Where the head column (title, sentence, list actions) ends, once measured. */
  headBottom?: number;
  /** The navigation bar's height (the system inset at the bottom): three buttons (48) lift the bottom parts (:192). */
  navBottom?: number;
  /** The first run's coach is up: its measured height, and whether a button stands under the context row. */
  coach?: { height: number; cta: boolean };
};

export type CoachPlace = { top: number; arrow: 'up' | 'down' };

export type BoardLayout = {
  topRow: number;
  /** Where the head starts: 44 under the top row's top (:523, :525), and lower by as much as the row grew past its one line. */
  headTop: number;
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
  /** The whole row is gone: only three buttons with a set on (:192 .ctxrow.hasmini). Otherwise the row keeps the plan pill and
   *  the Spotify strip even while the context pill rides in the top row (C-13). */
  ctxRowGone: boolean;
  /** The row without the context pill, once measured, still has no room under the plate (200% text on a three-button phone,
   *  C-14): the plan pill rides in the top row too, and the row keeps only the Spotify strip (UI-1139). */
  planInTop: boolean;
  hidden: RimKey[];
  /** Where the coach goes (COACHPOS :1412): under the plate, arrow up; or under the head, arrow down, when it does not fit. */
  coach?: CoachPlace;
};

const L = PEBBLE.layout;
const SESSION_R = L.pebblePlacement.screens.session[2];
/** The outer ring over the pebble's radius (RO 142 on the 124 pebble). */
const RING = L.plate.outerRingRadiusDp / SESSION_R;
const TOP_ROW = 42; // prototype :523
const UNDER_STATUS_BAR = 8;
/** prototype 86 - 42: the head's top under the top row's. */
const HEAD_UNDER_ROW = 44;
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
/** COACHPOS :1414-1418: 10 under the plate, the context row 8 under the card, the pushed row at least 4 over the button (the
 *  prototype's own number: with the board's 8 the S22+'s second step lost its place by 0.3 dp), 12 under the head. */
const COACH_UNDER_PLATE = 10;
const COACH_ROW_GAP = 8;
const COACH_CTA_GAP = 4;
const COACH_UNDER_HEAD = 12;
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
  const under = ctxTop;
  if (ctxTop + ctxHeight > limit) ctxTop = Math.max(floor, limit - ctxHeight);
  const ctxRowGone = nav3 && mini;
  const ctxInTop = ctxRowGone || ctxTop + ctxHeight > limit;
  // The row without the pill: placed by its own height (C-13).
  // Decided by the measured row without the pill, never by a guess, so the plan pill does not go up before that row was seen.
  const planInTop = ctxInTop && !ctxRowGone && input.rowHeight !== undefined && floor + input.rowHeight > limit;
  const rowH = ctxInTop && !ctxRowGone ? (planInTop ? input.stripHeight : undefined) ?? input.rowHeight ?? ctxHeight : ctxHeight;
  if (ctxInTop && !ctxRowGone) {
    ctxTop = under + rowH > limit ? Math.max(floor, limit - rowH) : under;
    // Still no room from under the plate: the row rises over the plate's lower edge rather than run under the button, which is
    // drawn later and would cover the strip's words and its button (C-14). Only at 200% text; the rim words there are hidden below.
    if (ctxTop + rowH > limit) ctxTop = limit - rowH;
  }
  let coach: CoachPlace | undefined;
  if (input.coach) {
    const plateBottom = pebble.cy + Math.min(L.plate.maxDiameterDp, Math.max(L.plate.minDiameterDp, 2 * pebble.r)) / 2;
    const top = plateBottom + COACH_UNDER_PLATE;
    const cardBottom = top + input.coach.height;
    let rowTop = ctxTop;
    let fits = true;
    if (!ctxRowGone) {
      if (cardBottom + COACH_ROW_GAP > rowTop) rowTop = cardBottom + COACH_ROW_GAP;
      if (input.coach.cta && rowTop + rowH + COACH_CTA_GAP > ctaTop) fits = false;
    } else if (input.coach.cta && cardBottom + COACH_CTA_GAP > ctaTop) fits = false;
    if (fits) { coach = { top, arrow: 'up' }; ctxTop = rowTop; }
    else coach = { top: (headBottom ?? insetTop + TOP_ROW) + COACH_UNDER_HEAD, arrow: 'down' };
  }
  const hidden: RimKey[] = [];
  for (const k of ['up', 'down', 'left', 'right'] as RimKey[]) {
    const top = rim[k].y - WORD_HALF;
    const bottom = rim[k].y + WORD_HALF;
    if (!ctxRowGone && top < ctxTop + rowH && bottom > ctxTop - 2) hidden.push(k);
  }
  if (headBottom !== undefined && headBottom - ACTION_PAD > rim.up.y - WORD_HALF && !hidden.includes('up')) hidden.push('up');
  void width;
  const topRow = Math.max(TOP_ROW, insetTop + UNDER_STATUS_BAR);
  const headTop = topRow + HEAD_UNDER_ROW + Math.max(0, (input.topHeight ?? L.touchTargetMin) - L.touchTargetMin);
  return { topRow, headTop, rim, word: { x: pebble.cx, y: pebble.cy }, ctxTop, ctaBottom, miniBottom: miniBottomOf(navBottom), ctxInTop, ctxRowGone, planInTop, hidden, coach };
}
