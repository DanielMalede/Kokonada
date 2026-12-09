// The preferences adapter (B3 P5 charter §0.10 B3X-2 B′; P9 §3 "Living background"; P9-G device-local per
// account). It implements PreferencesPort over the encrypted store the boot opened, keyed
// `koko.prefs.<uid>.livingBackground` ('1' on, '0' off; absent reads on), so the deletion teardown's
// `koko.prefs.<uid>.` family removes it with the account and a logout keeps it.
// A failed write (SecureStore.setItem false) is kept in memory for its uid and retried by retryPending(),
// which the composition root calls at the next foreground.

import type { OnChange, Unsubscribe, WriteResult } from '../ports/common.ts';
import type { PreferencesPort } from '../ports/preferences.ts';

export const livingBackgroundKey = (uid: string): string => `koko.prefs.${uid}.livingBackground`;

export interface PrefsStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): boolean;
}

export interface PreferencesAdapterDeps {
  store(): PrefsStore | null;
  uid(): string | null;
}

export interface AppPreferencesPort extends PreferencesPort {
  /** Retries the writes that failed, for the current uid. */
  retryPending(): void;
}

export function createPreferencesAdapter(deps: PreferencesAdapterDeps): AppPreferencesPort {
  const pending = new Map<string, boolean>();
  const listeners = new Set<OnChange>();
  const notify = () => { for (const l of [...listeners]) l(); };

  const write = (uid: string, on: boolean): boolean => {
    const store = deps.store();
    if (store === null) return false;
    try {
      return store.setItem(livingBackgroundKey(uid), on ? '1' : '0') === true;
    } catch {
      return false;
    }
  };

  return {
    livingBackground() {
      const uid = deps.uid();
      if (uid === null) return true;
      const held = pending.get(uid);
      if (held !== undefined) return held;
      try {
        return deps.store()?.getItem(livingBackgroundKey(uid)) !== '0';
      } catch {
        return true;
      }
    },
    async setLivingBackground(on): Promise<WriteResult> {
      const uid = deps.uid();
      if (uid === null) return { ok: false };
      const ok = write(uid, on);
      if (ok) pending.delete(uid);
      else pending.set(uid, on);
      notify();
      return ok ? { ok: true } : { ok: false };
    },
    subscribe(onChange): Unsubscribe {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    retryPending() {
      const uid = deps.uid();
      if (uid === null) return;
      const held = pending.get(uid);
      if (held !== undefined && write(uid, held)) pending.delete(uid);
    },
  };
}

/** The production adapter, over the boot's encrypted store and the current account. Required lazily. */
export function createAppPreferencesAdapter(): AppPreferencesPort {
  /* eslint-disable @typescript-eslint/no-require-imports -- required lazily, so a test of the pure factory loads no native client */
  const { bootSecureStore } = require('../../prodBootstrap') as typeof import('../../prodBootstrap');
  const { getCurrentUserId } = require('../../auth/currentUser') as typeof import('../../auth/currentUser');
  /* eslint-enable @typescript-eslint/no-require-imports */
  return createPreferencesAdapter({ store: () => bootSecureStore(), uid: () => getCurrentUserId() });
}
