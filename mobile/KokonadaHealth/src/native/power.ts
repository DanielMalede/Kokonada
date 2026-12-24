// Whether the phone is in battery saver, as Android itself knows it (UI-773 / UI-705): the app quiets its own motion then.
// The Kotlin module ("KokonadaPower": isPowerSave(), and the event powerSaveChanged { on }) reads PowerManager only; no
// permission, no battery level, no charging state. Without the module (jest, iOS, a build without it) subscribe() never
// calls back: the app counts as not saving, as before.
import { call, listen, nativeModule } from './nativeModule';

type Native = { isPowerSave(): Promise<boolean> };
const NAME = 'KokonadaPower';

/** Tells the state now, then each change. An answer that is not a boolean tells nothing. Returns the unsubscribe. */
export function subscribe(cb: (on: boolean) => void): () => void {
  const m = nativeModule<Native>(NAME);
  if (!m) return () => undefined;
  let open = true;
  let heard = false; // a change that came first is newer than the first answer
  const tell = (v: unknown) => { if (open && typeof v === 'boolean') cb(v); };
  const sub = listen<{ on: boolean }>(NAME, 'powerSaveChanged', (p) => { heard = true; tell(p?.on); });
  void call<boolean | null>(() => m.isPowerSave(), null).then((v) => { if (!heard) tell(v); });
  return () => { open = false; sub.remove(); };
}
