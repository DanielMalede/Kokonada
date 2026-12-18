// N-03 Secure — window FLAG_SECURE and the recents screenshot (docs/contracts/native.md N-03).
// Android: the Kotlin SecureModule (Android package `security`) ("KokonadaSecure"). Without it isSupported() is false and
// both switches do nothing; neither ever throws.
//   setSecure(on): FLAG_SECURE while a sensitive screen is shown (the moment sheet, the body screen, the
//     vault, export, the consent record).
//   setRecentsHidden(on): with Kokonada lock on. API 33+ turns the recents screenshot off; API 26–32 keeps
//     FLAG_SECURE on for the whole session instead (the recents-thumbnail bypass, security F3).

import { nativeModule } from './nativeModule';

type Native = { setSecure(on: boolean): void; setRecentsHidden(on: boolean): void };
const mod = () => nativeModule<Native>('KokonadaSecure');

export function isSupported(): boolean {
  return mod() !== null;
}

export function setSecure(on: boolean): void {
  try { mod()?.setSecure(on); } catch { /* never throws to the caller */ }
}

export function setRecentsHidden(on: boolean): void {
  try { mod()?.setRecentsHidden(on); } catch { /* never throws to the caller */ }
}
