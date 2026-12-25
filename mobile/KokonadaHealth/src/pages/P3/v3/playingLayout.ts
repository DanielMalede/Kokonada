// Playing on the phone's edges (prototype :192 body.nav3, :1427-:1433 LAYL). Three buttons scale the cover card to .82 from its top centre
// (.72 once the set has ended, `.part.pend`) and take the 52 it frees off the column (`.ptop` margin -52); at 130% and 200% text the parts stack up
// from the bottom, and the cover shrinks to the room that is left (`k = room / height`), hidden under .3 of its size. Pure, so every phone size and
// text scale is tested without a device (playingLayout.test.ts). The screen is a column that scrolls, so nothing can overlap: this decides how much
// of the cover there is room for, and the two things the prototype lacks (the progress line, the quiet "end set") are left to scroll.
import { layout, tabBarClearance } from '../../../app/theme/pebble';
import { navLift } from '../../../design/pg/components/metrics';
import { lineHeightFor } from '../../../design/pg/type/typeScale';

/** The card's side margin on top of the frame's own (ArtCard marginHorizontal). */
const CARD_INSET = 18;
/** The Spotify mark sits 12 from the top and is 20 high: the cover starts no higher than this, whatever the card's scale. */
export const LOGO_ROOM = 36;
export const COVER_MIN = 0.3; // L1431: under it the cover is hidden
export const NAV3_SCALE = 0.82; // :192
export const NAV3_SCALE_ENDED = 0.72;
export const LARGE_TEXT = 1.3;
/** The system navigation bar's height from which the phone has three buttons (the surface's rule, navLift). */
const THREE_BUTTONS_FROM = 40;

const TOP_BAR = 48;
const TRANSPORT = 72;
const STEER = 56;
const TARGET = 48;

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
  /** The heart-rate offer card is on the screen (it stands in place of the steering pill and the two links). */
  offer: boolean;
  /** A note of the music's state stands under the title (stopped, outside pause, offline). */
  note: boolean;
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

/** The card at a scale: its width and its paddings follow the scale, but the cover starts under the Spotify mark whatever it is. */
function coverAt(n: CoverNatural, k: number): CoverFit {
  if (k < COVER_MIN) return { hidden: true, scale: 0, cardWidth: 0, side: 0, padTop: 0, padH: 0, padBottom: 0, height: 0 };
  const padTop = Math.max(n.padTop * k, LOGO_ROOM);
  const side = n.side * k;
  const padBottom = n.padBottom * k;
  return { hidden: false, scale: k, cardWidth: n.cardWidth * k, side, padTop, padH: n.padH * k, padBottom, height: padTop + side + padBottom };
}

/** The scale at which the card is exactly `room` high: its height is max(k * padTop, LOGO_ROOM) + k * (side + padBottom). */
function scaleFor(n: CoverNatural, room: number): number {
  const rest = n.side + n.padBottom;
  const a = room / (n.padTop + rest);
  if (n.padTop * a >= LOGO_ROOM) return a;
  return Math.max(0, (room - LOGO_ROOM) / rest);
}

export type PlayingLayout = {
  cover: CoverFit;
  nav3: boolean;
  large: boolean;
  /** From the frame's top to the top of the cover. */
  top: number;
  /** What stands under the cover down to the bottom stack: the title, the artist, the transport (or the end card), a note. */
  below: number;
  /** The bottom stack: the steering pill and the two links, or the offer card. */
  stack: number;
  /** Where the content may end: the frame's height less the tab bar's clearance. */
  limit: number;
  /** The column's height less `limit`: over 0 it scrolls. */
  overflow: number;
  titleHeight: number;
  targets: Record<PlayingTarget, number>;
};

export function playingLayout(i: PlayingIn): PlayingLayout {
  const fs = i.fontScale;
  const G = layout.gap;
  const lh = (step: Parameters<typeof lineHeightFor>[0]) => lineHeightFor(step, fs);
  const nav3 = i.navBottom >= THREE_BUTTONS_FROM;
  const large = fs >= LARGE_TEXT;
  const n = coverNatural(i.width, i.ended);
  const limit = i.height - (tabBarClearance + navLift(i.navBottom));
  const top = layout.screenTop + TOP_BAR + G;

  const titleHeight = 2 * lh('voice.m') + lh('body');
  const noteH = i.note ? G + 24 + 3 * lh('label') + TARGET : 0;
  const endCard = 24 + 3 * lh('label') + 50 + TARGET + 2 * G;
  const below = G + titleHeight + (i.ended ? G + endCard : G + TRANSPORT) + noteH;

  const lines = fs >= 1.9 ? 3 : fs >= LARGE_TEXT ? 2 : 1;
  const steer = Math.max(STEER, large ? 2 * lh('label') + 16 : STEER);
  const why = Math.max(TARGET, lines * lh('label') + 16);
  const upNext = Math.max(TARGET, lh('label') + 16);
  const offerButtons = large ? 2 * TARGET + 8 : TARGET;
  const offer = 24 + 3 * lh('label') + 8 + offerButtons + 8 + 2 * lh('caption');
  const stack = G + (i.ended ? why : i.offer ? offer : steer + G + why + G + upNext);

  const base = nav3 ? (i.ended ? NAV3_SCALE_ENDED : NAV3_SCALE) : 1;
  let cover = coverAt(n, base);
  if (large) {
    // L1429-L1433: the room between the cover's top and the title, once the stack stands from the bottom. The card drawn here is as high as
    // it is (the prototype's scaled box keeps its height and takes the 52 off with a margin), so the room is the card's own height: it never
    // grows past the three-button scale, and it shrinks to the room that is left.
    const room = limit - stack - below - top;
    const fit = scaleFor(n, Math.max(0, room));
    if (fit < base) cover = coverAt(n, fit);
  }
  const used = top + cover.height + below + stack;
  return {
    cover, nav3, large, top, below, stack, limit, overflow: used - limit, titleHeight,
    targets: { topBar: TOP_BAR, transport: TARGET, steer, offerButtons: Math.max(TARGET, offerButtons / (large ? 2 : 1)), why, upNext, endSet: TARGET },
  };
}
