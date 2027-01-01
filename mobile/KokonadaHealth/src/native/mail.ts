// The phone's mail inbox (docs/contracts/native.md N-14). The Kotlin module ("KokonadaMail") opens it as its icon does; nothing
// is handed to it. Without the module, or on a phone with no mail app, both answer false.
import { call, nativeModule } from './nativeModule';

type Native = { inboxAvailable(): Promise<unknown>; openInbox(): Promise<unknown> };
const ask = async (run: (m: Native) => Promise<unknown>): Promise<boolean> => {
  const m = nativeModule<Native>('KokonadaMail');
  return !!m && (await call<unknown>(() => run(m), false)) === true;
};

export const inboxAvailable = (): Promise<boolean> => ask((m) => m.inboxAvailable());
export const openInbox = (): Promise<boolean> => ask((m) => m.openInbox());
