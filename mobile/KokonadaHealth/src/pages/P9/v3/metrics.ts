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
/** The masks of `.scr.scroll` (prototype L103): under the top edge the content is clear to 34 and whole again from 84, so the fade is 50 long. */
export const SCROLL_TOP_CLEAR = 34;
export const SCROLL_TOP_FADE = 50;
/** The plain message screens and the app lock (prototype L885, L1041): their block and their pinned button stand 30 from the sides and 48 from the bottom. */
export const PLAIN_SIDE = 30;
export const PLAIN_BOTTOM = 48;
/** The value column of the vault's "what is kept" card: every value starts at one edge (prototype L611, `grid-template-columns:1fr auto`). */
export const KEPT_VALUE_WIDTH = '48%';
/** The reminder's clock times, as the native plan has them (android ReminderPlan.hourOf: morning 9, midday 13, evening 20). */
export const REMINDER_CLOCK = { morning: '09:00', midday: '13:00', evening: '20:00' } as const;
/** The pebble is coloured once its mood mix is half or more (prototype L700: `cur.mk<0.5` keeps the screen's own text colour). */
export const COLOURED_FROM = 0.5;
/** The notification card of the reminder preview (prototype `.ntf` L162 and `.kico` L164): 14 over the sides, a 14 icon with a 1.5 ring, a 12 caption. */
export const NTF_PAD_Y = 14;
export const NTF_CAPTION_SIZE = 12;
export const ICON_SIZE = 14;
export const ICON_RING = 1.5;
/** A row of a list that is still loading (the learned rows: a title and a line under it). */
export const SKELETON_ROW = 64;
export const SKELETON_ROWS = 3;
export const ICON_RADIUS = ICON_SIZE / 2;
/** The loading tiles of a page (prototype L919: `[110,64,64,150]`, radius 20). */
export const LOADING_TILES = [110, 64, 64, 150] as const;
/**
 * The room under the pebble before a page's words (PebbleSpace's tail; the gap of the container it stands in follows it), against the
 * prototype's 844 high frame: "אישי" names the account 10 under the pebble (L579), "אודות" 16 (L631), the centred pages 26 (L627, L1041),
 * the message screens 36 (PLAIN at 400 and 20 of padding, L885 and L941). "אישי" has no gap after the space, the other pages 12.
 */
export const YOU_PEBBLE_TAIL = 10;
/** "אישי": the account block and the room under it, from the name at 178 to the list at 236 (L579, `.scr top:236`). */
export const YOU_BLOCK_MIN = 58;
export const ABOUT_PEBBLE_TAIL = 4;
export const CENTRED_PEBBLE_TAIL = 14;
export const PLAIN_PEBBLE_TAIL = 24;
