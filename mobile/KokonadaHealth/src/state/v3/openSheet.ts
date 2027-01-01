// Which sheet is open, for whoever comes back after waiting for an answer (RA-9). A sheet the person closes falls first, and the store
// lets it go when it is down: until then it is still in the store, so the screens draw it, but it is closed from the press on.
import type { Sheet } from './appStore';

/** The sheets that were closed and still fall. Kept beside the store, not in it: a change there would draw the page again before the fall. */
const falling = new WeakSet<Sheet>();

export const closing = {
  mark: (sheet: Sheet): void => { falling.add(sheet); },
  /** It is opened again, or it was not let go after all. */
  clear: (sheet: Sheet): void => { falling.delete(sheet); },
};

/** The kind of the sheet that is open; undefined when there is none, or when the person has closed the one that is there. */
export const openKind = ({ sheet }: { sheet: Sheet | null }): Sheet['kind'] | undefined => (sheet && !falling.has(sheet) ? sheet.kind : undefined);
