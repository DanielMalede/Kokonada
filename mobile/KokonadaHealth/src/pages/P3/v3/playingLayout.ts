// Playing as one view (prototype V.playing L535-L541, :192 body.nav3, :1427-:1433 LAYL). The prototype does not scroll: the steering, the "why"
// row and "up next" stand at 192, 142 and 90 above the bottom, over the tab bar, and the cover card takes the room between the top row and
// the title. This module is that arithmetic, pure, so every phone size and text scale is tested without a device (playingLayoutNumbers.test.ts).
//
//   * The pinned stack (steer, why, up next; "end set" on the up-next line) is the screen's footer: outside the list and its mask, always
//     on the screen. Its bottoms are `STACK_BOTTOM` (90) plus the three-button lift, then +4 and +2 at normal text (the prototype's 142 and
//     192), 8 apart at large text (LAYL's `y - 8 - h`).
//   * The list above it (top row, the AI notice, the cover, the title, the progress line, the transport) holds what is left. The cover is as
//     big as the room allows (a scale of the whole card, its logo room kept), never bigger than its own size, and hidden under .3 of it.
//   * With the notice and the progress line counted, 384 x 832 and 390 x 844 at normal text with either bar do not scroll. At 200% the list
//     may scroll, but the transport is in it above a viewport that is never shorter than the transport (the stack gives way: `compact`).
import { layout, space, tabBarClearance, type as ptype } from '../../../app/theme/pebble';
import { NOTE_PAD_X_DP, navLift } from '../../../design/pg/components/metrics';
import { lineHeightFor, sizeSp } from '../../../design/pg/type/typeScale';

/** The card's side margin on top of the frame's own (ArtCard marginHorizontal). */
const CARD_INSET = 18;
/** The full Spotify logo on the cover card: where it stands and how high it is drawn (ArtCard reads these, so the two cannot drift). */
export const CARD_LOGO_TOP = space.s12;
export const CARD_LOGO_RIGHT = 22;
export const CARD_LOGO_H = space.s24;
/** Spotify's rule: clear space of half the icon's height on every side. */
const LOGO_CLEAR = CARD_LOGO_H / 2;
/** The cover starts no higher than this: the logo and its clear space, whatever the card's scale. */
export const LOGO_ROOM = CARD_LOGO_TOP + CARD_LOGO_H + LOGO_CLEAR;
/** The narrowest card: the logo (the official file is 3432 x 940), its place from the right and its clear space on the left. */
const CARD_MIN_W = Math.round(CARD_LOGO_H * (3432 / 940)) + CARD_LOGO_RIGHT + LOGO_CLEAR;
/** With the cover hidden the mark stands over OPEN SPOTIFY in the title row (TitleRow): the logo at its smallest, half of it clear, the pill. */
export const TITLE_LOGO_H = space.s20;
export const TITLE_LOGO_CLEAR = TITLE_LOGO_H / 2;
export const COVER_MIN = 0.3; // L1431: under it the cover is hidden
export const LARGE_TEXT = 1.3;
/** The up-next bar's bottom over the frame's bottom (L537 `bottom:90px`): the tab bar's top (82) and 8. */
export const STACK_BOTTOM = tabBarClearance - space.s32;
/** The screen starts under a bar of the connection or the server (ScreenFrame's own .isoff). */
export const UNDER_BANNER = 112;

/** The glass bar over the top (StatusBarNote): 8 over and under its words, a glyph and a gap before them, the action (a 48 high link) after. */
const BAR_SIDE = space.s16;
const BAR_PAD_Y = space.s12;
const BAR_GLYPH = space.s16;
const BAR_ACTION_W = 64;

const TOP_BAR = 48;
const TRANSPORT = 72;
const STEER = 56;
const TARGET = 48;
/** The gaps of the pinned stack at normal text: up next to why 4 (90+48 -> 142), why to steer 2 (142+48 -> 192). */
const GAP_UP_WHY = space.s4;
const GAP_WHY_STEER = space.s2;
/** LAYL stacks the parts 8 apart once the text is large. */
const GAP_LARGE = space.s8;
/** The notice's plate: 4 over and under, a 1 line, 13sp on a 1.3 line; a glyph is about .52 of its size wide (Hebrew and Latin alike). */
const PLATE_PAD_Y = space.s4 + 1;
const GLYPH = 0.52;
const NOTICE_LINE = 1.3;
/** The progress bar: 4 over, 5 high, 6 between it and the clock, the clock at least 18. */
const PROGRESS_BAR = space.s4 + 5 + 6;
const PROGRESS_CLOCK = 18;

export const PLAYING_TARGETS = ['topBar', 'transport', 'steer', 'offerButtons', 'why', 'upNext', 'endSet'] as const;
export type PlayingTarget = typeof PLAYING_TARGETS[number];

export type PlayingIn = {
  /** The surface's own frame (the window less what the system draws over it). */
  width: number;
  height: number;
  /** The navigation bar's height (the system inset at the bottom): 24 a gesture bar, 48 three buttons. */
  navBottom: number;
  fontScale: number;
  ended: boolean;
  /** The heart-rate offer card is on the screen (it stands in place of the steering, the why row and up next). */
  offer: boolean;
  /** A note of the music's state stands in the place of the progress line (stopped, outside pause, offline). */
  note: boolean;
  /** The length of the AI notice's words (DEC-216): with the body sentence while body data is live. */
  noticeChars: number;
  /** A bar of the connection or the server is over the top: the screen starts at 112. */
  bannerUp: boolean;
  /** How far the bar's bottom is under 112 (`bannerExtraOf`): a longer sentence, a bigger text. */
  bannerExtra?: number;
  /** The why row is hidden (the "what did not fit" card is open at the end). */
  asking: boolean;
  /** The set is playing: "end set" is drawn. */
  endSet: boolean;
  /** The most lines any title of the queue takes beside OPEN SPOTIFY (1 or 2, see `titleLinesOf`): reserved for the whole set, so the cover does not change from one song to the next. */
  titleLines: 1 | 2;
};

export type CoverNatural = { cardWidth: number; side: number; padTop: number; padH: number; padBottom: number; height: number };
/** The card as the prototype draws it: 40 in from the screen's edge, 40 over the cover and 20 under it (ended: 44, 95 in and 26). */
export function coverNatural(width: number, ended: boolean): CoverNatural {
  const cardWidth = width - 2 * (layout.screenX + CARD_INSET);
  const padTop = ended ? 44 : 40;
  const padH = ended ? 95 : 40;
  const padBottom = ended ? 26 : 20;
  const side = Math.max(0, cardWidth - 2 * padH);
  return { cardWidth, side, padTop, padH, padBottom, height: padTop + side + padBottom };
}

export type CoverFit = { hidden: boolean; scale: number; cardWidth: number; side: number; padTop: number; padH: number; padBottom: number; height: number };

/** The card at a scale: its width and its paddings follow the scale, but the cover starts clear of the Spotify mark whatever it is,
 *  and the card is never narrower than the mark. */
function coverAt(n: CoverNatural, k: number): CoverFit {
  if (k < COVER_MIN) return { hidden: true, scale: 0, cardWidth: 0, side: 0, padTop: 0, padH: 0, padBottom: 0, height: 0 };
  const padTop = Math.max(n.padTop * k, LOGO_ROOM);
  const side = n.side * k;
  const padBottom = n.padBottom * k;
  const cardWidth = Math.max(n.cardWidth * k, CARD_MIN_W);
  return { hidden: false, scale: k, cardWidth, side, padTop, padH: (cardWidth - side) / 2, padBottom, height: padTop + side + padBottom };
}

/** The scale at which the card is exactly `room` high: its height is max(k * padTop, LOGO_ROOM) + k * (side + padBottom). */
function scaleFor(n: CoverNatural, room: number): number {
  const rest = n.side + n.padBottom;
  const a = room / (n.padTop + rest);
  if (n.padTop * a >= LOGO_ROOM) return a;
  return Math.max(0, (room - LOGO_ROOM) / rest);
}

/** OPEN SPOTIFY at 12/600 in capitals with its padding (an estimate): what the title does not have beside it. */
const OPEN_SPOTIFY_W = 134;
/** The most lines of any title (1 or 2: the title is clamped to two), by the glyph's mean width at the title's size and scale. */
export function titleLinesOf(titleChars: readonly number[], width: number, fontScale: number): 1 | 2 {
  const room = width - 2 * layout.screenX - space.s12 + space.s2 - OPEN_SPOTIFY_W;
  const size = sizeSp('voice.m', fontScale);
  return titleChars.some((c) => linesOf(c, room, size) > 1) ? 2 : 1;
}

/** How far the top glass bar's bottom (plus a gap) is under the 112 the screen starts at: 0 for the short bars, more for a long sentence with its link or a big text. */
export function bannerExtraOf({ chars, width, fontScale, top }: { chars: number; width: number; fontScale: number; top: number }): number {
  if (chars <= 0) return 0;
  const textW = width - 2 * BAR_SIDE - 2 * NOTE_PAD_X_DP - BAR_GLYPH - 2 * space.s8 - BAR_ACTION_W * fontScale;
  const lh = lineHeightFor('caption', fontScale);
  const h = Math.max(TARGET, linesOf(chars, textW, sizeSp('caption', fontScale)) * lh + 2 * BAR_PAD_Y);
  return bannerExtraFrom({ top, height: h });
}

/** The same, from the bar's own height as the screen measured it (onLayout): the estimate is only the first frame's value. */
export function bannerExtraFrom({ top, height }: { top: number; height: number }): number {
  return Math.max(0, Math.ceil(top + height + space.s8 - UNDER_BANNER));
}

/** How many lines `chars` letters of `sizePx` take in `widthDp`: an estimate by the glyph's mean width. */
export function linesOf(chars: number, widthDp: number, sizePx: number): number {
  if (chars <= 0) return 0;
  return Math.max(1, Math.ceil((chars * GLYPH * sizePx) / Math.max(1, widthDp)));
}

export type PlayingLayout = {
  cover: CoverFit;
  large: boolean;
  /** From the frame's top to the first part of the list. */
  start: number;
  noticeHeight: number;
  /** The title and artist (two lines of title reserved, so the cover does not change size from one song to the next). */
  titleHeight: number;
  /** What is in the list under the cover: the title, the progress line or a note, the transport (and "end set" at large text). */
  below: number;
  /** The list's own height: its parts and the gaps, from the frame's top to its end. */
  content: number;
  /** The pinned stack's parts, their gaps and what stands under them. */
  stack: number;
  footer: number;
  /** The viewport the list has: the frame less the footer. */
  viewport: number;
  /** The list's content over the viewport: over 0 it scrolls. */
  overflow: number;
  scrolls: boolean;
  /** The stack was too tall for large text and gave "up next" up to the list so the transport has room (see `compact`). */
  compact: boolean;
  /** "End set" is on the up-next line (normal text) and not under the transport in the list. */
  endSetInline: boolean;
  /** Where each pinned part's bottom stands over the frame's bottom. */
  bottoms: { upNext: number; why: number; steer: number; offer: number };
  heights: { steer: number; why: number; upNext: number; offer: number };
  targets: Record<PlayingTarget, number>;
};

export function playingLayout(i: PlayingIn): PlayingLayout {
  const fs = i.fontScale;
  const G = layout.gap;
  const lh = (step: Parameters<typeof lineHeightFor>[0]) => lineHeightFor(step, fs);
  const lift = navLift(i.navBottom);
  const large = fs >= LARGE_TEXT;
  const n = coverNatural(i.width, i.ended);
  const start = i.bannerUp ? UNDER_BANNER + Math.max(0, i.bannerExtra ?? 0) : layout.screenTop;

  const noticeW = i.width - 2 * layout.screenX - 2 * NOTE_PAD_X_DP - 2;
  const noticeHeight = i.noticeChars > 0 ? linesOf(i.noticeChars, noticeW, ptype.notice * fs) * ptype.notice * fs * NOTICE_LINE + 2 * PLATE_PAD_Y : 0;
  const titleHeight = Math.max(TARGET, i.titleLines * lh('voice.m')) + lh('body');
  const endCard = 24 + 3 * lh('label') + 50 + TARGET + 2 * G;
  const noteH = 24 + 3 * lh('label') + TARGET;
  const progressH = i.note ? noteH : PROGRESS_BAR + Math.max(PROGRESS_CLOCK, lh('caption'));

  const lines = fs >= 1.9 ? 3 : fs >= LARGE_TEXT ? 2 : 1;
  const steer = Math.max(STEER, large ? 2 * lh('label') + 16 : STEER);
  const why = Math.max(TARGET, lines * lh('label') + 16);
  const upNext = TARGET;
  const offerButtons = large ? 2 * TARGET + 8 : TARGET;
  const offer = 24 + 3 * lh('label') + 8 + offerButtons + 8 + 2 * lh('caption');

  // The pinned stack. Ended: the why row alone (bottom 90). An offer: the card alone. Playing: steer, why, up next.
  const parts = (withUpNext: boolean): { h: number; gaps: number } => {
    if (i.ended) return { h: i.asking ? 0 : why, gaps: 0 };
    if (i.offer) return { h: offer + (!large && i.endSet ? TARGET : 0), gaps: 0 };
    const gUW = large ? GAP_LARGE : GAP_UP_WHY;
    const gWS = large ? GAP_LARGE : GAP_WHY_STEER;
    return withUpNext ? { h: steer + why + upNext, gaps: gUW + gWS } : { h: steer + why, gaps: gWS };
  };
  const bottom = STACK_BOTTOM + lift;
  const endSetInline = !large && i.endSet;
  const footerOf = (withUpNext: boolean) => {
    const p = parts(withUpNext);
    const stack = p.h + p.gaps;
    // The frame's footer has a padding of 12 over its content; the stack takes it back (the screen gives the stack a margin of -12), so the list's own end padding is the gap.
    return { stack, footer: stack + bottom };
  };

  // What the list holds besides the cover; the cover then takes what is left.
  const endSetRow = !endSetInline && i.endSet && !i.ended ? G + TARGET : 0;
  const listMinusCover = (withUpNext: boolean) => {
    const foot = footerOf(withUpNext);
    const body = i.ended ? titleHeight + G + endCard : titleHeight + G + progressH + G + TRANSPORT + endSetRow;
    // top row, [notice], [cover], title ... ; the cover and its gap are added by the caller.
    const fixed = TOP_BAR + (noticeHeight ? G + noticeHeight : 0) + G + body;
    return { foot, fixed, body };
  };

  let upNextInStack = true;
  let { foot, fixed, body } = listMinusCover(true);
  let viewport = i.height - foot.footer;
  let compact = false;
  // On a screen so short that the list cannot show the transport with the top row over it, "up next" goes into the list (still one tap away).
  if (large && !i.ended && !i.offer && viewport - start < 2 * TRANSPORT) {
    upNextInStack = false;
    compact = true;
    ({ foot, fixed, body } = listMinusCover(false));
    viewport = i.height - foot.footer;
  }
  const upNextInList = compact ? G + upNext : 0;
  const room = viewport - start - G /* the list's end */ - fixed - G /* the cover's gap */ - upNextInList;
  const fit = scaleFor(n, Math.max(0, room));
  const cover = fit < COVER_MIN ? coverAt(n, 0) : coverAt(n, Math.min(1, fit));
  // With the cover hidden the title row holds Spotify's mark too: the row is as high as the taller of the words and the mark over the pill.
  const markRise = cover.hidden ? Math.max(0, TITLE_LOGO_H + TITLE_LOGO_CLEAR + TARGET - titleHeight) : 0;
  const content = start + fixed + markRise + (cover.hidden ? 0 : G + cover.height) + upNextInList + G;
  const overflow = content - viewport;
  const below = body + markRise;

  const gUW = large ? GAP_LARGE : GAP_UP_WHY;
  const gWS = large ? GAP_LARGE : GAP_WHY_STEER;
  const upBottom = bottom;
  const whyBottom = upBottom + (upNextInStack && !i.ended && !i.offer ? upNext + gUW : 0);
  const steerBottom = whyBottom + why + gWS;
  return {
    cover, large, start, noticeHeight, titleHeight: titleHeight + markRise, below, content, stack: foot.stack, footer: foot.footer, viewport, overflow, scrolls: overflow > 0.5,
    compact, endSetInline, bottoms: { upNext: upBottom, why: whyBottom, steer: steerBottom, offer: bottom + (i.offer && endSetInline ? TARGET : 0) },
    heights: { steer, why, upNext, offer },
    targets: { topBar: TOP_BAR, transport: TARGET, steer, offerButtons: Math.max(TARGET, offerButtons / (large ? 2 : 1)), why, upNext, endSet: TARGET },
  };
}
