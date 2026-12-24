// UI-840: "הסט מוכן". A set that is built while the app is not on screen is posted on its own channel, quietly, from
// the live process alone: no foreground service, no wake lock, no new permission. It follows the store from outside, as
// the rest of the notification layer does (src/app/setService.ts mounts it):
//  - when the store's set becomes `ready` and the app is not on screen, and the person turned the switch on, native is
//    asked once for that set (native posts only with the app away, notifications allowed and the channel on);
//  - it comes down when the app comes forward, when the set is no longer waiting there (it plays, ends or fails), when
//    the switch goes off, and with the store (a sign-out rebuilds it);
//  - a tap opens genesis (src/app/notifEntry.ts), where the set waits for the press.
// Honest limit: this runs only while the app's process is alive. A process Android has already ended posts nothing.
// Words are the catalog's two keys, nothing else: no heart-rate value, track name or state word.
import { Background } from '../native';
import { t } from '../i18n/v3/t';
import type { AppState as StoreState, AppStore } from '../state/v3/appStore';
import type { AppVisibility } from './setService';

export function setReadyConfig(s: StoreState) {
  return {
    appLockOn: s.appLock.on,
    texts: { title: t('notif.setReady', s.lang), body: t('ntf.setReadyBody', s.lang) },
  };
}

export function mountSetReadySync(store: AppStore, visibility: AppVisibility): () => void {
  let announced: string | null = null; // the set whose notification was asked for: once per set
  let up = false;

  const down = () => {
    if (!up) return;
    up = false;
    void Background.clearSetReady();
  };

  const sync = () => {
    const s = store.getState();
    const waiting = s.set.phase === 'ready' ? s.set.setId : null;
    if (!waiting || !s.device.prefs.notifySetReady || visibility.current() === 'active') { down(); return; }
    if (announced === waiting) return;
    announced = waiting;
    up = true;
    void Background.postSetReady(setReadyConfig(s)).then((r) => { if (!r.posted && announced === waiting) up = false; });
  };

  const unStore = store.subscribe(sync);
  const unVisible = visibility.subscribe(sync);
  return () => {
    unStore();
    unVisible();
    down();
  };
}
