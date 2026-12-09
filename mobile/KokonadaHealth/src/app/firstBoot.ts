// v2's first-boot purge (B1 P1 charter §1): the legacy device-wide onboarding flag `koko.onboarding.seen`
// (src/onboarding/onboardingStore.ts:16; C8's per-account key replaces it, and it never counts as seen,
// RA-38) and the retired pre-migration Keychain service `com.kokonadahealth.jwt`
// (src/experience/profile/profileServices.ts:24). Each purge is best effort and independent; running it
// again changes nothing. No log line.

export const LEGACY_ONBOARDING_KEY = 'koko.onboarding.seen';
export const LEGACY_JWT_SERVICE = 'com.kokonadahealth.jwt';

export interface FirstBootDeps {
  /** The encrypted store the boot opened, or null when none opened. */
  readonly kv: { removeItem(key: string): void } | null;
  readonly resetKeychain: (service: string) => Promise<unknown>;
}

export async function runFirstBoot({ kv, resetKeychain }: FirstBootDeps): Promise<void> {
  try { kv?.removeItem(LEGACY_ONBOARDING_KEY); } catch { /* best effort */ }
  try { await resetKeychain(LEGACY_JWT_SERVICE); } catch { /* best effort */ }
}
