// Whether the phone has a connection, as Android itself knows it. JavaScript cannot tell "no connection" from "the server
// does not answer": both are a request with no status. The Kotlin module ("KokonadaConnectivity": isOnline(), and the event
// connectivityChanged { online }) answers true only for a network the system has validated, not for one that is merely
// connected (a captive portal or a dead Wi-Fi is false). Where the module is absent (iOS, a test) subscribe() never calls
// back: the app then counts as connected, as before.
import { call, listen, nativeModule } from './nativeModule';

type Native = { isOnline(): Promise<boolean> };
const NAME = 'KokonadaConnectivity';

/** Tells the state now, then each change. An answer that is not a boolean tells nothing. Returns the unsubscribe. */
export function subscribe(cb: (online: boolean) => void): () => void {
  const m = nativeModule<Native>(NAME);
  if (!m) return () => undefined;
  let open = true;
  let heard = false; // a change that came first is newer than the first answer
  const tell = (v: unknown) => { if (open && typeof v === 'boolean') cb(v); };
  const sub = listen<{ online: boolean }>(NAME, 'connectivityChanged', (p) => { heard = true; tell(p?.online); });
  void call<boolean | null>(() => m.isOnline(), null).then((v) => { if (!heard) tell(v); });
  return () => { open = false; sub.remove(); };
}
