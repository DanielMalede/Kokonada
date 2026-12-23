// N-05 Strap — the CompanionDeviceManager picker for a Bluetooth heart-rate device (docs/contracts/native.md N-05).
// Seam SM-6: the JS fallback. isSupported() is false; associate() answers as if the picker was cancelled and
// there are no associations. Track 5 wires the native module behind these signatures.

export type StrapAssociation = { associationId: number; address: string; name: string };

export function isSupported(): boolean {
  return false;
}

export async function associate(): Promise<StrapAssociation | { cancelled: true }> {
  return { cancelled: true };
}

export async function associations(): Promise<StrapAssociation[]> {
  return [];
}

export async function disassociate(_associationId: number): Promise<void> {}
