// The P9 screens' own measures: prototype values that no shared scale has a step for, named once so a style reads a name and
// not a bare number. Each one is the prototype's own number (its CSS line is beside it); a value that a token already holds is
// read from the token in the screen, never repeated here.

/** `.chip` gap between the tick and the label (prototype L88). */
export const CHIP_GAP = 6;
/** The row of chips: the gap between chips (prototype `.chips{gap:6px}`). */
export const CHIPS_GAP = 6;
/** The account avatar's width and height, and so its round corner (prototype `.avatar` 80). */
export const AVATAR_SIZE = 80;
export const AVATAR_RADIUS = AVATAR_SIZE / 2;
/** The account line under the pebble: 18 at weight 500 (prototype L578). */
export const ACCOUNT_LINE_SIZE = 18;
/** The tile's two-line label: 9 over 9.9 (prototype `.tile` text). */
export const TILE_TEXT_SIZE = 9;
export const TILE_TEXT_LEADING = 9.9;
/** The small dot on a pill and its round corner (prototype `.dot` 6). */
export const DOT_SIZE = 6;
export const DOT_RADIUS = DOT_SIZE / 2;
/** The status chip's caption: 12 (prototype `.chip small`). */
export const CHIP_CAPTION_SIZE = 12;
/** A switch that reads off because the phone's permission was taken away: opacity .4 (prototype `.sw[aria-disabled=true]`, L163). */
export const SWITCH_DIM = 0.4;
/** The plain message screens (prototype `PLAIN`, L885): their text scrolls above the buttons and its last 24dp fade, with no fade at the top. */
export const PLAIN_END_FADE = 24;
