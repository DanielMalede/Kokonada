// How a facade finds its Kotlin module (docs/contracts/native.md). Android only: iOS is frozen, and a build
// without the module (jest, a stripped build) gets null, so each facade answers its JS fallback. The module is
// looked up at every call, never cached at import, so a host reload that re-registers it is picked up.
//
// Events: the Kotlin modules emit through RCTDeviceEventEmitter, which on Android is what DeviceEventEmitter
// listens to (NativeEventEmitter on Android is a thin wrapper over it). Event names are the contract's.

import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { inertSubscription, type Subscription } from './subscription';

export function nativeModule<T>(name: string): T | null {
  if (Platform.OS !== 'android') return null;
  const mod = (NativeModules as Record<string, unknown> | undefined)?.[name];
  return mod ? (mod as T) : null;
}

/** Calls the module; any rejection or throw becomes `fallback`. A facade never throws to its caller. */
export async function call<T>(run: () => Promise<T> | T, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

export function listen<P>(moduleName: string, event: string, listener: (payload: P) => void): Subscription {
  if (!nativeModule(moduleName)) return inertSubscription();
  const sub = DeviceEventEmitter.addListener(event, listener as (p: unknown) => void);
  return { remove: () => sub.remove() };
}
