// MB-401: "a request that waited for a connection is complete". The outbox worker posts it natively, only after the
// server confirmed a queued withdrawal or deletion, when the person turned it on and the app is not on screen. This
// hands native the setting and the catalog's words, and deliberately does NOT take them back when the store goes away:
// the last request of a signed-out account (its deletion) finishes after the app is gone.
import { Background } from '../native';
import { t } from '../i18n/v3/t';
import type { AppState as StoreState, AppStore } from '../state/v3/appStore';

export function requestDoneConfig(s: StoreState) {
  return {
    enabled: s.device.prefs.notifyRequestDone,
    appLockOn: s.appLock.on,
    texts: { title: t('notif.reqDone', s.lang), body: t('ntf.reqDoneBody', s.lang) },
  };
}

export function mountRequestDoneSync(store: AppStore): () => void {
  let sent: string | null = null;
  const sync = () => {
    const cfg = requestDoneConfig(store.getState());
    const key = JSON.stringify(cfg);
    if (key === sent) return;
    sent = key;
    void Background.configureRequestDone(cfg);
  };
  const un = store.subscribe(sync);
  sync();
  return un;
}
