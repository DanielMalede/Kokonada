// N-11 facade over the Kotlin ExportModule: the export's file is kept, saved and shared by native code. Every answer
// outside the contract reads as a failure, never as saved.
import { NativeModules, Platform } from 'react-native';
import * as ExportFile from '../exportFile';

/** The module as the Kotlin side behaves: one kept pair of files, named by its handle; a new one replaces it. */
function fakeExport() {
  const s = { kept: null as { handle: string; json: string; html: string } | null, saved: [] as string[], n: 0, answer: null as unknown };
  const at = (h: string) => (s.kept?.handle === h ? s.kept : null);
  const mod = {
    keep: jest.fn(async (json: string, html: string) => { s.kept = { handle: `h${++s.n}`, json, html }; return { handle: s.kept.handle, size: Buffer.byteLength(json) + Buffer.byteLength(html) }; }),
    save: jest.fn(async (h: string, journal: string, rows: string) => { if (s.answer !== null) return s.answer; const k = at(h); if (k === null) return 'gone'; s.saved.push(k.json + journal, k.html + rows); return 'ok'; }),
    share: jest.fn(async (h: string, _journal: string, _rows: string, _title: string) => s.answer ?? (at(h) === null ? 'gone' : 'ok')),
  };
  return { mod, s };
}
const install = (mod: object) => { (NativeModules as Record<string, unknown>).KokonadaExport = mod; };

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { delete (NativeModules as Record<string, unknown>).KokonadaExport; (Platform as any).OS = 'ios'; });

describe('ExportFile', () => {
  it('without the module nothing is kept, saved or shared', async () => {
    expect(ExportFile.isSupported()).toBe(false);
    await expect(ExportFile.keep('{}', '<html>')).resolves.toBeNull();
    await expect(ExportFile.save('h', '[]', '')).resolves.toBe('unsupported');
    await expect(ExportFile.share('h', '[]', '', 't')).resolves.toBe('unsupported');
  });

  it('keeps the two files and says their handle and real size together; then saves and shares them by the handle', async () => {
    const { mod, s } = fakeExport();
    install(mod);
    const kept = await ExportFile.keep('{"a":"שלום"}', '<p>שלום');
    expect(kept).toEqual({ handle: 'h1', size: Buffer.byteLength('{"a":"שלום"}<p>שלום') });
    await expect(ExportFile.save('h1', '[1]', '<li>')).resolves.toBe('ok');
    expect(s.saved).toEqual(['{"a":"שלום"}[1]', '<p>שלום<li>']);
    await expect(ExportFile.share('h1', '[]', '', 'Kokonada')).resolves.toBe('ok');
    await ExportFile.keep('{}', '<html>');
    await expect(ExportFile.save('h1', '[1]', '<li>')).resolves.toBe('gone');
  });

  it.each(['cancelled', 'no_space', 'failed', 'left_behind'])('hands over %s from the picker', async (a) => {
    const { mod, s } = fakeExport();
    install(mod);
    s.answer = a;
    await expect(ExportFile.save('h', '[]', '')).resolves.toBe(a);
  });

  it.each([undefined, null, 'done', 42])('%p is a failure, never saved', async (a) => {
    install({ keep: async () => a, save: async () => a, share: async () => a });
    await expect(ExportFile.keep('{}', '<html>')).resolves.toBeNull();
    await expect(ExportFile.save('h', '[]', '')).resolves.toBe('failed');
    await expect(ExportFile.share('h', '[]', '', 't')).resolves.toBe('failed');
  });

  it('a module that rejects is a failure', async () => {
    const no = async () => { throw new Error('x'); };
    install({ keep: no, save: no, share: no });
    await expect(ExportFile.keep('{}', '<html>')).resolves.toBeNull();
    await expect(ExportFile.save('h', '[]', '')).resolves.toBe('failed');
    await expect(ExportFile.share('h', '[]', '', 't')).resolves.toBe('failed');
  });
});
