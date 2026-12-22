// N-04 AppLock — BiometricPrompt for Kokonada lock (docs/contracts/native.md N-04).
// Seam SM-6: the JS fallback. isSupported() is false; it cannot authenticate, and authenticate() answers
// 'error', never 'ok', so a build without the module can never unlock by default. Track 5 wires the native
// module behind these signatures.

import { inertSubscription, type Subscription } from './subscription';

export type CanAuthenticate = 'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported';
export type AuthenticateResult = 'ok' | 'cancel' | 'error';

export type AppLockEvents = {
  deviceLockRemoved: Record<string, never>;
};

export function isSupported(): boolean {
  return false;
}

export async function canAuthenticate(): Promise<CanAuthenticate> {
  return 'unsupported';
}

export async function authenticate(_texts: { title: string; cancel: string }): Promise<AuthenticateResult> {
  return 'error';
}

/** The lock timer clock. The fallback reads the JS monotonic clock; the native one is SystemClock.elapsedRealtime. */
export function elapsedRealtime(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

export function addListener<E extends keyof AppLockEvents>(
  _event: E,
  _listener: (payload: AppLockEvents[E]) => void,
): Subscription {
  return inertSubscription();
}
