// MB-401: the two small ways the phone's notification layer meets the app, mounted with the set service
// (src/app/setService.ts):
//  - the four channels are named with the catalog's words, so the phone's settings read "תזכורת" and not
//    "kokonada.reminder" (prototype :1040), again whenever the language changes;
//  - a tap on one of our notifications opens the app where it said (the set that plays, or the board): native
//    hands over the tap's target (`takeLaunchTarget`, once), and it is applied only when the app is open past
//    its lock, so a tap never skips the Kokonada lock (spec: every entry passes through the lock).
import { Background } from '../native';
import type { ChannelKey, LaunchTarget } from '../native';
import { t } from '../i18n/v3/t';
import type { Lang } from '../net/wire';
import { GATE_SCREENS, type AppState as StoreState, type AppStore } from '../state/v3/appStore';
import type { AppVisibility } from './setService';

/** The catalog's word for each channel (settings.notif: the ongoing head, the reminder, the set, the request). */
export function channelNames(lang: Lang): Record<ChannelKey, string> {
  return {
    bg_tuning: t('notif.ongoingHead', lang),
    reminder: t('notif.remind', lang),
    set_ready: t('notif.setReady', lang),
    request_done: t('notif.reqDone', lang),
  };
}

const isLocked = (s: StoreState): boolean => s.locked || s.screen === 'applock';

/**
 * Where a tap lands: the playing set when one plays, genesis for "הסט מוכן" while the set still waits there for its
 * press, else the board. A set that plays by the time of the tap opens as the playing set, never as a second start.
 */
export function landingOf(target: LaunchTarget, s: StoreState): 'playing' | 'genesis' | 'session' {
  if (target === 'playing' && s.set.phase === 'playing') return 'playing';
  if (target === 'genesis') {
    if (s.set.phase === 'ready') return 'genesis';
    if (s.set.phase === 'playing') return 'playing';
  }
  return 'session';
}

export function mountNotifEntry(store: AppStore, visibility: AppVisibility): () => void {
  let disposed = false;
  let named: Lang | null = null;
  let pending: LaunchTarget | null = null;

  const name = () => {
    const lang = store.getState().lang;
    if (named === lang) return;
    named = lang;
    void Background.ensureChannels(channelNames(lang));
  };

  const apply = () => {
    if (!pending) return;
    const s = store.getState();
    // Not yet: the store is booting, a gate screen is up, or the Kokonada lock is closed. The target waits.
    if (!s.ready || isLocked(s) || GATE_SCREENS.includes(s.screen)) return;
    const landing = landingOf(pending, s);
    pending = null;
    if (s.screen !== landing) s.go(landing);
  };

  const take = async () => {
    const target = await Background.takeLaunchTarget();
    if (disposed || !target) return;
    pending = target;
    apply();
  };

  const sub = Background.addListener('launchTarget', (e) => {
    pending = e.target;
    apply();
  });
  const unStore = store.subscribe(() => { name(); apply(); });
  let lastVisible = visibility.current();
  const unVisible = visibility.subscribe(() => {
    const now = visibility.current();
    if (now === 'active' && lastVisible !== 'active') void take();
    lastVisible = now;
  });
  name();
  void take();

  return () => {
    disposed = true;
    sub.remove();
    unStore();
    unVisible();
  };
}
