// N-10 Installation: this phone's id and its signing key, for the server's one-active-phone check (http.md H-34, H-51).
// Android: the Kotlin InstallationModule ("KokonadaInstallation", Android package `installation`). The key is made in
// AndroidKeyStore and never leaves it: JS gets the public half and a signature over the server's nonce, uses them in one
// request and keeps neither. A phone whose key store fails answers null. Nothing here is logged.

import type { Installation, InstallationPurpose } from '../auth/wire';
import { call, nativeModule } from './nativeModule';

type Native = {
  sign(purpose: InstallationPurpose, account: string, nonce: string): Promise<Omit<Installation, 'nonce'> | null>;
  installationId(): Promise<string | null>;
};

const mod = () => nativeModule<Native>('KokonadaInstallation');
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

export function isSupported(): boolean {
  return mod() !== null;
}

/** The record the server checks: its own nonce, signed with what it is for and for which account (http.md H-31). The key is made
 * at the first call. Null when this phone cannot sign. */
export async function sign(purpose: InstallationPurpose, account: string, nonce: string): Promise<Installation | null> {
  const m = mod();
  const r = m ? await call(() => m.sign(purpose, account, nonce), null) : null;
  if (!r || !isText(r.installationId) || !isText(r.publicKey) || !isText(r.sig)) return null;
  return { installationId: r.installationId, publicKey: r.publicKey, model: isText(r.model) ? r.model : '', nonce, sig: r.sig };
}

/** The id alone, or null while this phone has none (no sign-in was signed here yet). */
export async function installationId(): Promise<string | null> {
  const m = mod();
  const id = m ? await call(() => m.installationId(), null) : null;
  return isText(id) ? id : null;
}
