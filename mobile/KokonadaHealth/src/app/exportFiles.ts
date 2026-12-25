// The export on this phone (http.md H-49), between the store's names and the native file (src/native/exportFile.ts). The
// journal that lives on this phone alone is read here, at the moment of saving or sharing, and goes to native code only.

import * as ExportFile from '../native/exportFile';
import type { DevicePort, DeviceResult } from '../state/v3/accountPort';

export function sizeLabelOf(bytes: number): string {
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${Math.round(kb / 102.4) / 10} MB`;
}

async function keepExport(data: unknown): Promise<{ handle: string; sizeLabel: string }> {
  const kept = await ExportFile.keep(JSON.stringify(data));
  if (!kept) throw new Error('the phone did not keep the export');
  return { handle: kept.handle, sizeLabel: sizeLabelOf(kept.size) };
}

/** Absent while this build cannot keep a file: then nothing is asked of the server (accountCalls.ts). */
export const exportKeeper = (): { keepExport?: typeof keepExport } => (ExportFile.isSupported() ? { keepExport } : {});

type OnPhone = Parameters<DevicePort['saveExport']>[1];
const journalOf = (onPhone: OnPhone): string => JSON.stringify(onPhone.map((r) => ({ momentId: r.momentId, at: r.at, words: r.words.read() })));

/** The store has no answer for a kept copy that is gone or a write that failed: the sheet then says it cannot, never "saved". */
const asPort = (r: ExportFile.SaveFileResult): DeviceResult => (r === 'gone' || r === 'failed' ? 'unsupported' : r);

export const exportDoors: Pick<DevicePort, 'saveExport' | 'shareExport'> = {
  saveExport: async (handle, onPhone) => asPort(await ExportFile.save(handle, journalOf(onPhone))),
  shareExport: async (handle, onPhone) => asPort(await ExportFile.share(handle, journalOf(onPhone), 'Kokonada')),
};
