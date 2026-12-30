// The body screen's own measures (prototype V.body, L550-L554): values no shared scale has a step for, named once.

/** The title row stands at y 46 (`.ab` top:46px); the screen frame starts its content at the screen padding's 58, so the head rises by the difference. */
export const BODY_RISE = 12;
/** The block under the pebble fades out over its last 28 (`mask-image: ... calc(100% - 28px)`, L554). */
export const BODY_FADE = 28;
/** The block under the pebble is inset 18 from the sides, the head 22 (`inset-inline:18px`, L554 against L550): it reaches 4 further out. */
export const BODY_INSET_DIFF = 4;
/** The tiles of that block stand 10 apart (`gap:10px`, L554). */
export const BODY_BLOCK_GAP = 10;
/** The room under the pebble when a caption follows: the caption stands 6 under the pebble (L550, 282 under 276) once the head's 12 gap is added. */
export const BODY_CAPTION_TAIL = -6;
