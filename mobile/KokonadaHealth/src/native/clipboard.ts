// Plain text to the phone's clipboard (MB-787). The Kotlin module ("KokonadaClipboard") only writes: the app never reads what
// is there. Hand it no identifier, no token and no health value: the clip is not marked sensitive, and other apps may read it.
import { call, nativeModule } from './nativeModule';

type Native = { copyText(text: string): Promise<unknown> };
/** 'shown': Android itself told the person (13 and up). 'copied': the app has to. */
export type Copied = 'copied' | 'shown';

/** Null: nothing was copied (no module, an empty text, or the phone refused). */
export async function copyText(text: string): Promise<Copied | null> {
  const m = nativeModule<Native>('KokonadaClipboard');
  if (!m || !text) return null;
  const v = await call<unknown>(() => m.copyText(text), null);
  return v === 'copied' || v === 'shown' ? v : null;
}
