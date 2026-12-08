import { runFirstBoot, LEGACY_ONBOARDING_KEY, LEGACY_JWT_SERVICE } from '../firstBoot';

// firstBoot.ts (B1 P1 charter §1): v2's first boot purges v1's device-wide onboarding flag and the
// retired pre-migration JWT. Each purge is best effort and independent; a second run is harmless.

describe('firstBoot', () => {
  it('removes the legacy MMKV key and resets the legacy Keychain service', async () => {
    const kv = new Map([[LEGACY_ONBOARDING_KEY, '1'], ['koko.onboarding.' + 'a'.repeat(24) + '.seen', '1']]);
    const reset: string[] = [];
    await runFirstBoot({ kv: { removeItem: (k) => { kv.delete(k); } }, resetKeychain: async (service) => { reset.push(service); } });
    expect(kv.has(LEGACY_ONBOARDING_KEY)).toBe(false);
    expect(kv.size).toBe(1); // the per-account flag stays
    expect(reset).toEqual([LEGACY_JWT_SERVICE]);
    expect(LEGACY_ONBOARDING_KEY).toBe('koko.onboarding.seen');
    expect(LEGACY_JWT_SERVICE).toBe('com.kokonadahealth.jwt');
  });

  it('a failing step never blocks the other, and nothing throws; with no store the key purge is skipped', async () => {
    const reset: string[] = [];
    await expect(runFirstBoot({ kv: { removeItem: () => { throw new Error('x'); } }, resetKeychain: async (s) => { reset.push(s); } })).resolves.toBeUndefined();
    expect(reset).toEqual([LEGACY_JWT_SERVICE]);
    await expect(runFirstBoot({ kv: null, resetKeychain: async () => { throw new Error('y'); } })).resolves.toBeUndefined();
  });
});
