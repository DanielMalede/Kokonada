// N-11 ExportFile: the copy of the person's data (http.md H-49) as a file of this phone, saved where they choose in the
// system's own document picker or handed to the share sheet. Android: the Kotlin ExportModule ("KokonadaExport", Android
// package `share`). It keeps the server's answer in the app's private cache; the journal of this phone is added to what is
// saved or shared and to nothing else. No storage permission, nothing is sent by the app, nothing is logged. The files are
// removed by the next export, after an hour, and at a sign-out or an account deletion (share.ts clearShared).

import { call, nativeModule } from './nativeModule';

/** 'gone': the kept copy was already removed, so the export has to be asked for again. */
export type SaveFileResult = 'ok' | 'cancelled' | 'no_space' | 'gone' | 'failed' | 'unsupported';
/** 'ok': the system's share sheet opened. The phone does not say whether the person sent the file. */
export type ShareFileResult = Exclude<SaveFileResult, 'cancelled'>;

type Native = {
  keep(json: string): Promise<{ handle: string; size: number } | null>;
  save(handle: string, journal: string): Promise<SaveFileResult>;
  share(handle: string, journal: string, title: string): Promise<ShareFileResult>;
};

const mod = () => nativeModule<Native>('KokonadaExport');
const SAVE: readonly SaveFileResult[] = ['ok', 'cancelled', 'no_space', 'gone'];
const SHARE: readonly ShareFileResult[] = ['ok', 'no_space', 'gone'];

export function isSupported(): boolean {
  return mod() !== null;
}

/** Keeps the file and answers its handle and its size in bytes; null when the phone could not keep it. */
export async function keep(json: string): Promise<{ handle: string; size: number } | null> {
  const m = mod();
  const r = m ? await call(() => m.keep(json), null) : null;
  return typeof r?.handle === 'string' && r.handle && typeof r.size === 'number' ? { handle: r.handle, size: r.size } : null;
}

/** `journal`: a JSON array of { momentId, at, words }, "[]" for none. */
export async function save(handle: string, journal: string): Promise<SaveFileResult> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.save(handle, journal), 'failed' as SaveFileResult);
  return SAVE.includes(r) ? r : 'failed';
}

/** `title` is the share sheet's own heading; Android 10 and up may not show it. */
export async function share(handle: string, journal: string, title: string): Promise<ShareFileResult> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.share(handle, journal, title), 'failed' as ShareFileResult);
  return SHARE.includes(r) ? r : 'failed';
}
