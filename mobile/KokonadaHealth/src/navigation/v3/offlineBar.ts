// The root's offline bar (prototype :693): while there is no connection one bar stands over every screen but the splash, with
// the words of the screen under it. Keys only; the root draws it.
import type { StrKey } from '../../i18n/v3/t';
import type { Screen } from '../../state/v3/appStore';

/** prototype LEGAL (:382) and "אישי": the plain line. */
const QUIET: readonly Screen[] = ['vault', 'about', 'lock', 'doc', 'delpend', 'notif', 'applock', 'remote', 'termsno', 'you'];
/** prototype ENTRY_SCR (:383), with the Health Connect entry: nothing goes on without the internet. */
const ENTRY: readonly Screen[] = ['onb', 'age', 'blocked', 'signin', 'email', 'connect', 'consent', 'hcentry'];

export function offlineLineOf(screen: Screen, spotifyOk: boolean): StrKey | null {
  if (screen === 'splash') return null;
  if (QUIET.includes(screen)) return 'banner.offlineQuiet';
  if (ENTRY.includes(screen)) return 'banner.entryOffline';
  return spotifyOk ? 'banner.offlineBoard' : 'banner.offlineLocal';
}
