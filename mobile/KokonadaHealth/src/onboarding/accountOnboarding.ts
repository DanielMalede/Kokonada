// C8 (B1 P10 charter §2): the onboarding seen flag, per account, under `koko.onboarding.<uid>.seen`.
// It is additive: v1's device-wide onboardingStore.ts (`koko.onboarding.seen`) stays until the cutover,
// whose firstBoot.ts is the only place the legacy key is deleted. That key never counts as seen here
// (RA-38).
//
// - hydrate(uid) reads the persisted flag into memory; isSeen(uid) answers from memory, then the store.
// - markSeen(uid) is one-way for this process: a failed write still completes in memory and returns
//   {ok:false}, so the onboarding shows again at the next launch (RA-42; P10 §4).
// - forget(uid) removes the account's key; C9's teardown calls it on an account deletion (PR-TD).
// - A value other than '1', or a store that cannot be read, reads as unseen: it fails toward showing.
//
// The key builder stays private to this module: C9 owns which per-account prefixes an account deletion
// removes (profileServices.accountKeyPrefixes, PR-TD; MB-312: ONBOARDING_KEY_PREFIX is on it).

import type { WriteResult } from '../app/ports/common';
import type { SecureStore } from '../storage/secureStore';

/** The part of the real SecureStore C8 uses: setItem answers its own write; getItem never throws. */
export type OnboardingKV = Pick<SecureStore, 'getItem' | 'setItem' | 'removeItem'>;

export interface AccountOnboarding {
  hydrate(uid: string): void;
  isSeen(uid: string): boolean;
  markSeen(uid: string): WriteResult;
  forget(uid: string): WriteResult;
}

const SEEN = '1';
const OK: WriteResult = { ok: true };
const FAILED: WriteResult = { ok: false };

// A uid with a dot, a space or nothing in it would leave its own `koko.onboarding.<uid>.` family, so
// a removal by that prefix could reach another account's key; one past 64 characters is no account id
// (they are 24 hex). Such a uid is refused, never read or written (#337 RA-3).
const UID = /^[A-Za-z0-9_-]{1,64}$/;
/** C8's family prefix: C9 removes `${ONBOARDING_KEY_PREFIX}.<uid>.` on an account deletion (MB-312). */
export const ONBOARDING_KEY_PREFIX = 'koko.onboarding';
const seenKey = (uid: string): string => `${ONBOARDING_KEY_PREFIX}.${uid}.seen`;

export function createAccountOnboarding(kv: OnboardingKV): AccountOnboarding {
  // What this process decided per account, so a failed write cannot undo a completed onboarding.
  const seen = new Map<string, boolean>();

  const read = (uid: string): boolean => kv.getItem(seenKey(uid)) === SEEN;

  return {
    hydrate(uid) {
      if (!UID.test(uid) || seen.get(uid) === true) return;
      seen.set(uid, read(uid));
    },
    isSeen(uid) {
      if (!UID.test(uid)) return false;
      if (!seen.has(uid)) seen.set(uid, read(uid));
      return seen.get(uid) === true;
    },
    markSeen(uid) {
      if (!UID.test(uid)) return FAILED;
      seen.set(uid, true);
      return kv.setItem(seenKey(uid), SEEN) ? OK : FAILED;
    },
    forget(uid) {
      if (!UID.test(uid)) return FAILED;
      seen.delete(uid);
      kv.removeItem(seenKey(uid));
      // SecureStore.removeItem answers nothing, so the result is the read-back: a key still there is a
      // failed removal (MB-311 records the read-back's blind spot).
      return kv.getItem(seenKey(uid)) === null ? OK : FAILED;
    },
  };
}
