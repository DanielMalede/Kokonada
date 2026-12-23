// N-04 AppLock — BiometricPrompt for Kokonada lock (docs/contracts/native.md N-04).
// Android: the Kotlin AppLockModule (Android package `security`) ("KokonadaAppLock"). Without it, or when it fails,
// authenticate() answers 'error', never 'ok': nothing unlocks by default. An answer outside the contract is
// 'error' too.

import { call, listen, nativeModule } from './nativeModule';
import type { Subscription } from './subscription';

export type CanAuthenticate = 'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported';
export type AuthenticateResult = 'ok' | 'cancel' | 'error';

export type AppLockEvents = {
  deviceLockRemoved: Record<string, never>;
};

type Native = {
  canAuthenticate(): Promise<CanAuthenticate>;
  authenticate(texts: { title: string; cancel: string }): Promise<AuthenticateResult>;
  elapsedRealtime(): number;
};

const NAME = 'KokonadaAppLock';
const mod = () => nativeModule<Native>(NAME);
const CAN: readonly CanAuthenticate[] = ['ok', 'none_enrolled', 'no_device_lock', 'unsupported'];
const AUTH: readonly AuthenticateResult[] = ['ok', 'cancel', 'error'];

export function isSupported(): boolean {
  return mod() !== null;
}

export async function canAuthenticate(): Promise<CanAuthenticate> {
  const m = mod();
  if (!m) return 'unsupported';
  const r = await call(() => m.canAuthenticate(), 'unsupported' as CanAuthenticate);
  return CAN.includes(r) ? r : 'unsupported';
}

export async function authenticate(texts: { title: string; cancel: string }): Promise<AuthenticateResult> {
  const m = mod();
  if (!m) return 'error';
  const r = await call(() => m.authenticate(texts), 'error' as AuthenticateResult);
  return AUTH.includes(r) ? r : 'error';
}

/** The lock timer clock: SystemClock.elapsedRealtime natively (it runs in deep sleep); the JS monotonic clock otherwise. */
export function elapsedRealtime(): number {
  const m = mod();
  if (m) {
    try {
      const v = m.elapsedRealtime();
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    } catch { /* fall through to the JS clock */ }
  }
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

export function addListener<E extends keyof AppLockEvents>(
  event: E,
  listener: (payload: AppLockEvents[E]) => void,
): Subscription {
  return listen(NAME, event, listener);
}
