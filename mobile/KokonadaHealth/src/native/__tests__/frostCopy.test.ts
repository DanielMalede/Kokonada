// MB-886: the glass's picture of the screen from Android's own copy of this app's window (PixelCopy, "KokonadaFrost"), made as
// small as the frost uses it, off the main thread. The facade gives the copy as RGBA bytes, or null on anything else, at once
// when there is no module, so the caller pictures the screen as before.
import { NativeModules, Platform } from 'react-native';
import { windowCopier } from '../frostCopy';
import { FROST_COPY_WAIT_MS } from '../../design/pg/glass/windowCopy';

// RA-A32, RA-A37: the wait covers the measurement and the copy together, so it is the layer's (FrostLayer.copy.test.tsx); the
// facade answers what the module answered, and a late answer is never a refusal.

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaFrost; (Platform as { OS: string }).OS = os; });

const BOX = { x: 0, y: 0, width: 8, height: 4 };
/** Android's pixels: one int a pixel, alpha in the top byte (Bitmap.getPixels), as the bridge hands them over (signed). */
const argb = (a: number, r: number, g: number, b: number) => ((a << 24) | (r << 16) | (g << 8) | b) | 0;

describe('windowCopier', () => {
  it('no module: none, so the caller pictures the screen at once', () => {
    expect(windowCopier()).toBeNull();
    (Platform as { OS: string }).OS = 'ios';
    NM.KokonadaFrost = { copyWindow: async () => [] };
    expect(windowCopier()).toBeNull();
  });

  it('asks for the box and the grid, and gives the pixels as RGBA bytes', async () => {
    const asked: unknown[] = [];
    NM.KokonadaFrost = { copyWindow: async (...a: unknown[]) => { asked.push(a); return [argb(255, 10, 20, 30), argb(255, 200, 100, 0)]; } };
    const copy = await windowCopier()!(BOX, 2, 1);
    expect(asked).toEqual([[0, 0, 8, 4, 2, 1]]);
    expect(copy).toEqual({ cols: 2, rows: 1, rgba: new Uint8Array([10, 20, 30, 255, 200, 100, 0, 255]) });
  });

  it('a refusal, a wrong count or an odd answer: null', async () => {
    NM.KokonadaFrost = { copyWindow: async () => { throw new Error('no window'); } };
    expect(await windowCopier()!(BOX, 2, 1)).toBeNull();
    NM.KokonadaFrost = { copyWindow: async () => [argb(255, 0, 0, 0)] };
    expect(await windowCopier()!(BOX, 2, 1)).toBeNull();
    NM.KokonadaFrost = { copyWindow: async () => null };
    expect(await windowCopier()!(BOX, 2, 1)).toBeNull();
    NM.KokonadaFrost = { copyWindow: async () => ['x', 'y'] };
    expect(await windowCopier()!(BOX, 2, 1)).toBeNull();
  });

  it('waits long enough for a copy that comes a few frames late', () => {
    expect(FROST_COPY_WAIT_MS).toBeGreaterThanOrEqual(400);
  });

  it('a box that cannot be copied is not asked for', async () => {
    const copyWindow = jest.fn(async () => [argb(255, 0, 0, 0)]);
    NM.KokonadaFrost = { copyWindow };
    expect(await windowCopier()!({ ...BOX, width: 0 }, 1, 1)).toBeNull();
    expect(await windowCopier()!({ ...BOX, x: Number.NaN }, 1, 1)).toBeNull();
    expect(await windowCopier()!(BOX, 0, 1)).toBeNull();
    expect(copyWindow).not.toHaveBeenCalled();
  });
});
