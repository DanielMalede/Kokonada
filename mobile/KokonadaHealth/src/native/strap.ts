// N-05 Strap — the CompanionDeviceManager picker for a Bluetooth heart-rate device (docs/contracts/native.md N-05).
// Android: the Kotlin StrapModule (Android package `strap`) ("KokonadaStrap"). The picker filters on the Heart Rate
// Service 0x180D: any Bluetooth heart-rate device is a strap (DEC-211). Without the module, or when it
// fails, associate() reads as cancelled and there are no associations.

import { call, nativeModule } from './nativeModule';

export type StrapAssociation = { associationId: number; address: string; name: string };

type Native = {
  associate(): Promise<StrapAssociation | { cancelled: true }>;
  associations(): Promise<StrapAssociation[]>;
  disassociate(associationId: number): Promise<boolean>;
};

const mod = () => nativeModule<Native>('KokonadaStrap');
const CANCELLED = { cancelled: true } as const;

export function isSupported(): boolean {
  return mod() !== null;
}

export async function associate(): Promise<StrapAssociation | { cancelled: true }> {
  const m = mod();
  if (!m) return CANCELLED;
  const r = await call(() => m.associate(), CANCELLED as StrapAssociation | { cancelled: true });
  return r && 'address' in r && typeof r.address === 'string' ? r : CANCELLED;
}

export async function associations(): Promise<StrapAssociation[]> {
  const m = mod();
  if (!m) return [];
  const r = await call(() => m.associations(), [] as StrapAssociation[]);
  return Array.isArray(r) ? r : [];
}

/**
 * True when the strap is no longer associated with this phone, false when it still is, or when there is no module or it
 * failed (RA-B11: the app never says "forgotten" while the phone may still connect to the strap).
 */
export async function disassociate(associationId: number): Promise<boolean> {
  const m = mod();
  if (!m) return false;
  return (await call(() => m.disassociate(associationId), false)) === true;
}
