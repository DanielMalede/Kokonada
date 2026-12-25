// P13 the crash screen's connection reader (UI-1111, SC-crash-13). The screen is drawn when the app itself failed, so it may
// import nothing that can be what failed: this reads the network module straight, through react-native alone, and every step
// is guarded so that nothing here can throw. The connection that is not known (no module, an iOS build, a failed or odd
// answer) is simply not told: the screen draws no line then.
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

type Tell = (online: boolean) => void;

/** Tells `tell` the connection now and at each change, until the returned function is called. It never throws, and never tells what it does not know. */
export function watchOnline(tell: Tell): () => void {
  let live = true;
  let heard = false;
  const say = (online: unknown) => {
    if (!live || typeof online !== 'boolean') return;
    try {
      tell(online);
    } catch {
      // the screen's own state setter failing must not reach the app
    }
  };
  let sub: { remove: () => void } | null = null;
  try {
    if (Platform.OS === 'android') {
      sub = DeviceEventEmitter.addListener('connectivityChanged', (e: { online?: unknown } | null | undefined) => {
        if (typeof e?.online !== 'boolean') return;
        heard = true;
        say(e.online);
      });
      const mod = (NativeModules as Record<string, { isOnline?: unknown } | undefined>).KokonadaConnectivity;
      const asked = typeof mod?.isOnline === 'function' ? (mod.isOnline as () => unknown).call(mod) : undefined;
      Promise.resolve(asked).then((online) => { if (!heard) say(online); }, () => undefined);
    }
  } catch {
    // no module, a throwing module: unknown
  }
  return () => {
    live = false;
    try {
      sub?.remove();
    } catch {
      // nothing to let go
    }
  };
}
