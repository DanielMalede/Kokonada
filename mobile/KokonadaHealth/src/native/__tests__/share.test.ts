// The share facade (S2, S3): the picture of a moment, saved to the phone's photos or handed to the system share sheet.
// Without the Kotlin module it answers 'unsupported'; it never throws, and no answer outside the contract gets through.
import { NativeModules, Platform } from 'react-native';
import * as Share from '../share';
import { Broken } from './__fixtures__/fakes';

const PNG = 'iVBORw0KGgo=';

/** The module as the Kotlin side behaves: one shared file at a time, replaced by the next share, cleared on demand. */
function fakeShare(broken = new Broken()) {
  const s = { photos: [] as string[], shared: null as string | null, titles: [] as string[], photosAllowed: true };
  const mod = {
    saveImage: jest.fn((b64: string) => {
      if (!s.photosAllowed) return broken.guard('denied');
      s.photos.push(b64);
      return broken.guard('ok');
    }),
    shareImage: jest.fn((b64: string, title: string) => { s.shared = b64; s.titles.push(title); return broken.guard('ok'); }),
    clearShared: jest.fn(() => { s.shared = null; return broken.guard(null); }),
  };
  return { mod, s, broken };
}

const install = (mod: object) => { (NativeModules as Record<string, unknown>).KokonadaShare = mod; };
const api = (v: number) => Object.defineProperty(Platform, 'Version', { configurable: true, get: () => v });
const versionBefore = Object.getOwnPropertyDescriptor(Platform, 'Version');

beforeEach(() => { (Platform as any).OS = 'android'; api(34); });
afterEach(() => {
  delete (NativeModules as Record<string, unknown>).KokonadaShare;
  (Platform as any).OS = 'ios';
  if (versionBefore) Object.defineProperty(Platform, 'Version', versionBefore);
});

describe('Share', () => {
  it('no module answers unsupported and never throws', async () => {
    expect(Share.isSupported()).toBe(false);
    expect(Share.canSave()).toBe(false);
    await expect(Share.saveImage(PNG)).resolves.toBe('unsupported');
    await expect(Share.shareImage(PNG, 't')).resolves.toBe('unsupported');
    await expect(Share.clearShared()).resolves.toBeUndefined();
  });

  it('saves the picture it was given, and says when the phone refuses', async () => {
    const { mod, s } = fakeShare();
    install(mod);
    await expect(Share.saveImage(PNG)).resolves.toBe('ok');
    expect(s.photos).toEqual([PNG]);
    s.photosAllowed = false;
    await expect(Share.saveImage(PNG)).resolves.toBe('denied');
    expect(s.photos).toHaveLength(1);
  });

  it('shares the picture under the title, and clears it', async () => {
    const { mod, s } = fakeShare();
    install(mod);
    await expect(Share.shareImage(PNG, 'שיתוף הרגע')).resolves.toBe('ok');
    expect(s).toMatchObject({ shared: PNG, titles: ['שיתוף הרגע'] });
    await Share.clearShared();
    expect(s.shared).toBeNull();
  });

  it('Android 9 and below shares and does not save: saving there would need a permission the app does not ask for', async () => {
    const { mod } = fakeShare();
    install(mod);
    api(28);
    expect(Share.isSupported()).toBe(true);
    expect(Share.canSave()).toBe(false);
    await expect(Share.saveImage(PNG)).resolves.toBe('unsupported');
    expect(mod.saveImage).not.toHaveBeenCalled();
    await expect(Share.shareImage(PNG, 't')).resolves.toBe('ok');
    api(29);
    expect(Share.canSave()).toBe(true);
  });

  it('a module that rejects, or answers outside the contract, is failed and never ok', async () => {
    const { mod, broken } = fakeShare();
    install(mod);
    broken.on = true;
    await expect(Share.saveImage(PNG)).resolves.toBe('failed');
    await expect(Share.shareImage(PNG, 't')).resolves.toBe('failed');
    await expect(Share.clearShared()).resolves.toBeUndefined();
    broken.on = false;
    mod.saveImage.mockImplementation(() => Promise.resolve('OK'));
    mod.shareImage.mockImplementation(() => Promise.resolve('denied'));
    await expect(Share.saveImage(PNG)).resolves.toBe('failed');
    await expect(Share.shareImage(PNG, 't')).resolves.toBe('failed');
  });
});
