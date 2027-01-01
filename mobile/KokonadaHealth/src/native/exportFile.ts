// N-11 ExportFile: the copy of the person's data (http.md H-49) as two files of this phone, the data (JSON) and a page to read
// (HTML, src/app/exportHtml.ts), saved in the folder the person picks in the system's own picker or handed to the share sheet.
// Android: the Kotlin ExportModule ("KokonadaExport", Android package `share`). It keeps the two files encrypted in the app's
// private storage, out of every backup, for 24 hours; the journal of this phone is added to what is saved or shared and to
// nothing else. No storage permission, nothing is sent by the app, nothing is logged. The files are removed by the next
// export, after their time, and at a sign-out or an account deletion (share.ts clearShared).

import { call, nativeModule } from './nativeModule';

/**
 * 'gone': the kept copy was already removed, so the export has to be asked for again. 'left_behind': not saved, and a file that is
 * empty or not whole may have stayed in the folder, because its owner refused to delete it.
 */
export type SaveFileResult = 'ok' | 'cancelled' | 'no_space' | 'gone' | 'failed' | 'left_behind' | 'unsupported';
/** 'ok': the system's share sheet opened. The phone does not say whether the person sent the files. */
export type ShareFileResult = Exclude<SaveFileResult, 'cancelled' | 'left_behind'>;

type Native = {
  keep(json: string, html: string): Promise<{ handle: string; size: number } | null>;
  save(handle: string, journal: string, rows: string): Promise<SaveFileResult>;
  share(handle: string, journal: string, rows: string, title: string): Promise<ShareFileResult>;
};

const mod = () => nativeModule<Native>('KokonadaExport');
const SAVE: readonly SaveFileResult[] = ['ok', 'cancelled', 'no_space', 'gone', 'left_behind'];
const SHARE: readonly ShareFileResult[] = ['ok', 'no_space', 'gone'];

export function isSupported(): boolean {
  return mod() !== null;
}

/**
 * Keeps both files and answers their handle and their size together in bytes; null when the phone could not keep them.
 * The handle holds the key the files are encrypted with: it stays in the app's encrypted store and is never logged.
 */
export async function keep(json: string, html: string): Promise<{ handle: string; size: number } | null> {
  const m = mod();
  const r = m ? await call(() => m.keep(json, html), null) : null;
  return typeof r?.handle === 'string' && r.handle && typeof r.size === 'number' ? { handle: r.handle, size: r.size } : null;
}

/** `journal`: a JSON array of { momentId, at, words }, "[]" for none. `rows`: the same words as rows of the page, "" for none. */
export async function save(handle: string, journal: string, rows: string): Promise<SaveFileResult> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.save(handle, journal, rows), 'failed' as SaveFileResult);
  return SAVE.includes(r) ? r : 'failed';
}

/** `title` is the share sheet's own heading; Android 10 and up may not show it. */
export async function share(handle: string, journal: string, rows: string, title: string): Promise<ShareFileResult> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.share(handle, journal, rows, title), 'failed' as ShareFileResult);
  return SHARE.includes(r) ? r : 'failed';
}
