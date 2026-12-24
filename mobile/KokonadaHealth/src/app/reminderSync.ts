// MB-401: the reminder "רגע לעצור?" on the phone (spec, "ההתראות"). The store holds the setting; the phone keeps one
// inexact WorkManager job (no exact alarm, no new permission) that posts a quiet notification once a day at most,
// around the chosen time, never during a set nor on a day that had one. This keeps the two in step from outside the
// store, mounted with the set service (src/app/setService.ts):
//  - the setting, the time, the language and the Kokonada lock go to native whenever one of them changes, and again
//    every time the app comes to the front (so a changed time zone re-plans it);
//  - it is off without a grant (a withdrawal cancels it) and when the store goes away (a sign-out, a deletion,
//    another phone: the cleanup disables it);
//  - a set starting or ending is noted, so the day with a set is skipped;
//  - "לכבות את התזכורת" on the notification turned it off natively: the app turns the setting off too, with its own
//    toast (the store's reminderOff), when it hears of it (an event, or the next time it looks).
import { Background } from '../native';
import { t } from '../i18n/v3/t';
import type { AppState as StoreState, AppStore } from '../state/v3/appStore';
import type { AppVisibility } from './setService';

export function reminderConfig(s: StoreState) {
  const { reminder, reminderTime } = s.device.prefs;
  if (!reminder || !s.grantId) return { enabled: false as const };
  return {
    enabled: true as const,
    slot: reminderTime,
    appLockOn: s.appLock.on,
    texts: { title: t('lock.remind', s.lang), body: t('lock.remindTap', s.lang), off: t('ntf.remindOff', s.lang) },
  };
}

export function mountReminderSync(store: AppStore, visibility: AppVisibility): () => void {
  let disposed = false;
  let sent: string | null = null;
  let playing = false;

  const sync = (force = false) => {
    const cfg = reminderConfig(store.getState());
    const key = JSON.stringify(cfg);
    if (!force && key === sent) return;
    sent = key;
    void Background.configureReminder(cfg);
  };

  const noteSets = () => {
    const now = store.getState().set.phase === 'playing';
    if (now === playing) return;
    playing = now;
    void Background.noteSet(now);
  };

  const heardOff = () => {
    const s = store.getState();
    if (s.device.prefs.reminder) void s.reminderOff();
  };
  const lookForOff = async () => {
    if (await Background.takeReminderOff() && !disposed) heardOff();
  };

  const sub = Background.addListener('reminderOff', () => { void Background.takeReminderOff(); heardOff(); });
  const unStore = store.subscribe(() => { sync(); noteSets(); });
  let lastVisible = visibility.current();
  const unVisible = visibility.subscribe(() => {
    const now = visibility.current();
    if (now === 'active' && lastVisible !== 'active') { sync(true); void lookForOff(); }
    lastVisible = now;
  });
  noteSets();
  void lookForOff().then(() => { if (!disposed) sync(); });

  return () => {
    disposed = true;
    sub.remove();
    unStore();
    unVisible();
    // The store is going away (a sign-out, a deletion, another phone): the setting and the day facts are one account's.
    void Background.configureReminder({ enabled: false, forget: true });
  };
}
