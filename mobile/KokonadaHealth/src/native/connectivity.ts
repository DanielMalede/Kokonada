// Whether the phone has a connection, as Android itself knows it. JavaScript cannot tell "no connection" from "the server
// does not answer": both are a request with no status. The Kotlin module ("KokonadaConnectivity": isOnline(), and the event
// connectivityChanged { online }) answers true only for a network the system has validated, not for one that is merely
// connected (a captive portal or a dead Wi-Fi is false). Where the module is absent (iOS, a test) subscribe() never calls
// back: the app then counts as connected, as before.
import { call, listen, nativeModule } from './nativeModule';

type Native = { isOnline(): Promise<boolean>; isCaptivePortal?(): Promise<boolean> };
const NAME = 'KokonadaConnectivity';
const phone = () => nativeModule<Native>(NAME);

/** Tells the state now, then each change. An answer that is not a boolean tells nothing. Returns the unsubscribe. */
export function subscribe(cb: (online: boolean) => void): () => void {
  const m = phone();
  if (!m) return () => undefined;
  let open = true;
  let heard = false; // a change that came first is newer than the first answer
  const tell = (v: unknown) => { if (open && typeof v === 'boolean') cb(v); };
  const sub = listen<{ online: boolean }>(NAME, 'connectivityChanged', (p) => { heard = true; tell(p?.online); });
  void call<boolean | null>(() => m.isOnline(), null).then((v) => { if (!heard) tell(v); });
  return () => { open = false; sub.remove(); };
}

/**
 * UI-1159: whether the network the phone is on has a sign-in page, by Android's own captive-portal flag (a network it found one on
 * and has not validated). true or false only when the module says so; no module, no such method, a failed or odd answer: null,
 * "cannot tell", which draws nothing. The down screen's captive variant rests on a true alone.
 */
export async function captivePortal(): Promise<boolean | null> {
  const m = phone();
  if (!m || typeof m.isCaptivePortal !== 'function') return null;
  const v = await call<boolean | null>(() => m.isCaptivePortal!(), null);
  return typeof v === 'boolean' ? v : null;
}
