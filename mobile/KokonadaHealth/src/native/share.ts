// N-09 Share: the picture of a moment, saved to the phone's photos or handed to the system share sheet.
// Android: the Kotlin ShareModule ("KokonadaShare", Android package `share`). It takes the PNG itself, cleans it of any
// text, EXIF or time data, and writes it as Kokonada.png: no moment id, date or word is passed. Nothing is logged.
//
// Saving needs no permission on Android 10 and up. Below that it would need one the app does not ask for, so there
// canSave() is false and only sharing is offered. 'denied' is the phone refusing to store the picture.

import { Platform } from 'react-native';
import { call, nativeModule } from './nativeModule';

export type SaveImageResult = 'ok' | 'denied' | 'failed' | 'unsupported';
/** 'ok': the system's share sheet opened. The phone does not say whether the person sent the picture. */
export type ShareImageResult = 'ok' | 'failed' | 'unsupported';

type Native = {
  saveImage(pngBase64: string): Promise<SaveImageResult>;
  shareImage(pngBase64: string, title: string): Promise<ShareImageResult>;
  clearShared(): Promise<void>;
};

const mod = () => nativeModule<Native>('KokonadaShare');
const SAVE: readonly SaveImageResult[] = ['ok', 'denied', 'failed'];
const SHARE: readonly ShareImageResult[] = ['ok', 'failed'];
const FIRST_API_THAT_SAVES = 29;

export function isSupported(): boolean {
  return mod() !== null;
}

export function canSave(): boolean {
  return isSupported() && Number(Platform.Version) >= FIRST_API_THAT_SAVES;
}

export async function saveImage(pngBase64: string): Promise<SaveImageResult> {
  const m = mod();
  if (!m || !canSave()) return 'unsupported';
  const r = await call(() => m.saveImage(pngBase64), 'failed' as SaveImageResult);
  return SAVE.includes(r) ? r : 'failed';
}

/** `title` is the share sheet's own heading; Android 10 and up may not show it. */
export async function shareImage(pngBase64: string, title: string): Promise<ShareImageResult> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.shareImage(pngBase64, title), 'failed' as ShareImageResult);
  return SHARE.includes(r) ? r : 'failed';
}

/** Removes the file the last share left for the receiving app. Called at sign-out and at account deletion. */
export async function clearShared(): Promise<void> {
  const m = mod();
  if (m) await call(() => m.clearShared(), undefined);
}
