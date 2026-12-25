// The export on this phone (http.md H-49), between the store's names and the native files (src/native/exportFile.ts). The page
// to read is made here from the server's answer. The journal that lives on this phone alone is read here, at the moment of
// saving or sharing, and goes to native code only.

import * as ExportFile from '../native/exportFile';
import type { Lang } from '../i18n/v3/t';
import type { DevicePort } from '../state/v3/accountPort';
import { exportHtml, onPhoneRows } from './exportHtml';

export function sizeLabelOf(bytes: number): string {
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${Math.round(kb / 102.4) / 10} MB`;
}

type KeepExport = (data: unknown) => Promise<{ handle: string; sizeLabel: string }>;

/** Absent while this build cannot keep a file: then nothing is asked of the server (accountCalls.ts). `lang`: the app's language now. */
export function exportKeeper(lang: () => Lang): { keepExport?: KeepExport } {
  if (!ExportFile.isSupported()) return {};
  return {
    async keepExport(data) {
      const kept = await ExportFile.keep(JSON.stringify(data), exportHtml(data, lang()));
      if (!kept) throw new Error('the phone did not keep the export');
      return { handle: kept.handle, sizeLabel: sizeLabelOf(kept.size) };
    },
  };
}

type OnPhone = Parameters<DevicePort['saveExport']>[1];
/** The words for each file: a JSON array for the data, rows for the page. */
function wordsOf(onPhone: OnPhone): [journal: string, rows: string] {
  const read = onPhone.map((r) => ({ momentId: r.momentId, at: r.at, words: r.words.read() }));
  return [JSON.stringify(read), onPhoneRows(read)];
}

export const exportDoors: Pick<DevicePort, 'saveExport' | 'shareExport'> = {
  saveExport: async (handle, onPhone) => ExportFile.save(handle, ...wordsOf(onPhone)),
  shareExport: async (handle, onPhone) => ExportFile.share(handle, ...wordsOf(onPhone), 'Kokonada'),
};
