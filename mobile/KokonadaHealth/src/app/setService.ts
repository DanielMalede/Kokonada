// MB-401, the screen-off part: the set's foreground service and its ongoing notification follow the store from
// outside (docs/contracts/native.md N-01, docs/adr/0022-android-background-runtime.md). The store knows nothing of
// this file; it is mounted next to the store with one line:
//
//   useEffect(() => mountSetService(built.store, built.services), [built]);   (src/app/PebbleApp.tsx)
//
// and the cleanup it returns is the teardown: a sign-out, a revoked session or a deleted account rebuilds the store,
// which unmounts this and stops the service and every notification of ours.
//
// What it does, from the store's state alone:
//  - starts the service when a set plays, the strap is the phone's, the person turned screen-off offers on, a grant
//    exists, the server gave this set an offer token and the app is visible (Android 12+ forbids a background start);
//  - stops it when any of those goes (the set ended, consent withdrawn, the setting off, the strap forgotten);
//  - on a pause it tells the service `playing: false` (it runs only while the set plays) and starts it again on the
//    resume, from the visible app;
//  - posts the store's offer on the notification and takes it down when the store drops it;
//  - an accept or keep answered from the notification was sent over HTTP by the native side (H-21); here it only
//    reaches the store, through the store's own reducer, so the card shows the same and nothing is sent twice.
//
// Not here: any text of its own (every word is the catalog's), any heart-rate value, track name or state word.
import { AppState } from 'react-native';
import { Background } from '../native';
import type { NotifTexts } from '../native';
import { BACKEND_URL } from '../health/config';
import { t } from '../i18n/v3/t';
import type { Lang } from '../net/wire';
import { setReducer, type SetEvent } from '../state/v3/setMachine';
import type { AppState as StoreState, AppStore } from '../state/v3/appStore';
import { mountNotifEntry } from './notifEntry';
import { mountReminderSync } from './reminderSync';
import { mountRequestDoneSync } from './requestDoneSync';
import { mountSetReadySync } from './setReadySync';

/** Whether the app is on screen. Android 12+ allows a foreground service to start only from there. */
export type AppVisibility = { current(): 'active' | 'background'; subscribe(cb: () => void): () => void };

const reactNativeVisibility: AppVisibility = {
  current: () => (AppState.currentState === 'active' ? 'active' : 'background'),
  subscribe: (cb) => {
    const sub = AppState.addEventListener('change', cb);
    return () => sub.remove();
  },
};

/** The part of the services this needs: set_playing's ack carries the offer token (S-03), the only place it comes from. */
type TappableSet = { playing: (...args: any[]) => Promise<any> };

export type SetServiceOptions = {
  /** The store's SetClient: the offer token of its set_playing ack is kept here for the native answers. */
  set?: TappableSet;
  apiBase?: string;
  appState?: AppVisibility;
  now?: () => number;
};

/** Two readings of the strap further apart than this are two readings, never one told twice. */
const NEW_READING_MS = 1_000;
/** The service gives a silent strap 30 s and then stops with the same reason as Android's own stop (StrapLink.kt GRACE_MS): a strap heard
 *  less than this long ago was not silent, so Android did it. */
const STRAP_HEARD_MS = 25_000;

type Wanted = { setId: string; appLockOn: boolean; texts: NotifTexts; lang: Lang };

const offerWords = (lang: Lang): NotifTexts['offer'] => ({
  softer: t('offer.softer', lang), livelier: t('offer.livelier', lang), slower_rise: t('offer.slower_rise', lang),
});

/** Every visible string of the notification, from the catalog (N-01): the native side adds none. */
export function notifTexts(lang: Lang): NotifTexts {
  const idle = t('lock.setOn', lang);
  return {
    title: t('lock.active', lang),
    idle,
    locked: t('ntf.locked', lang),
    stop: t('ntf.stop', lang),
    accept: t('offer.accept', lang),
    keep: t('offer.keep', lang),
    offer: offerWords(lang),
    lastOffer: t('ntf.lastOffer', lang),
    // The prototype's notification goes back to its idle line once an offer is answered or gone (ONGB, :1020).
    afterAccept: { next: idle, after_next: idle },
    expired: idle,
    continues: t('lock.continues', lang),
    open: t('ntf.open', lang),
    acceptStart: t('offer.accept.start', lang),
    keepStart: t('offer.keep.start', lang),
  };
}

const lockOn = (s: StoreState): boolean => s.appLock.on;

export function mountSetService(store: AppStore, opts: SetServiceOptions = {}): () => void {
  const apiBase = opts.apiBase ?? BACKEND_URL;
  const visibility = opts.appState ?? reactNativeVisibility;

  /** The offer token of each set, from its set_playing ack. */
  const tokens = new Map<string, string>();
  let restore: (() => void) | null = null;
  if (opts.set) {
    const target = opts.set;
    const original = target.playing;
    target.playing = async (...args: any[]) => {
      const ack = await original.apply(target, args);
      if (ack && ack.ok === true && typeof ack.offerToken === 'string' && typeof args[0] === 'string') tokens.set(args[0], ack.offerToken);
      return ack;
    };
    restore = () => { target.playing = original; };
  }

  /** What is running now: the set, and the last things told to it. */
  let run: { setId: string; appLockOn: boolean; lang: Lang; offerId: string | null } | null = null;
  /** The set whose service was told of a pause: `run` is null then, and its end still owes the native side a stop. */
  let pausedSet: string | null = null;
  /** The inputs of the last refused start: not tried again until one of them, or the app's return, changes. */
  let refused: string | null = null;
  const clock = opts.now ?? Date.now;
  /** The set during which Android stopped the service (UI-1127). */
  let cutSet: string | null = null;
  /** RA-B15: the service stopped for a lost strap; the strap's last reading as it was then. A newer one lifts the refusal. */
  let strapStop: { seenAt: number | null } | null = null;
  /** Sets whose offers the person stopped from the notification: no restart for them. */
  const stopped = new Set<string>();
  let disposed = false;
  let busy = false;
  let again = false;

  const wanted = (s: StoreState): Wanted | null => {
    const setId = s.set.setId;
    if (s.set.phase !== 'playing' || !setId || stopped.has(setId)) return null;
    if (!s.grantId || !s.features.hrOffers || !s.device.prefs.bgOffers || !s.device.strap.name) return null;
    if (!tokens.has(setId)) return null;
    return { setId, appLockOn: lockOn(s), texts: notifTexts(s.lang), lang: s.lang };
  };

  const stopNow = async () => {
    run = null;
    pausedSet = null;
    await Background.stopSetService();
  };

  const settle = async () => {
    const s = store.getState();
    const want = wanted(s);
    const visible = visibility.current() === 'active';

    // The set is over, or offers are off for it: there is nothing to say about offers that did not come.
    if (cutSet && want?.setId !== cutSet) { cutSet = null; store.setState({ bgKilledPlaying: false }); }

    // Paused first or not: endSet stops the player before the server answers, so an end is seen here as a pause and then an end.
    const held = run?.setId ?? pausedSet;
    if (held && (!want || want.setId !== held)) await stopNow();

    if (run && want) {
      if (!s.player.playing) {
        // A pause: the service stops itself (it runs only while the set plays); the resume starts it from the app.
        pausedSet = run.setId;
        run = null;
        await Background.updateSetService({ playing: false });
      } else if (want.appLockOn !== run.appLockOn || want.lang !== run.lang) {
        run.appLockOn = want.appLockOn;
        run.lang = want.lang;
        await Background.updateSetService({ appLockOn: want.appLockOn, texts: want.texts });
      }
    }

    const seenAt = s.device.strapSeenAt;
    // The same reading is told again with a moment's difference, so a new one has to be clearly later.
    if (strapStop && seenAt !== null && (strapStop.seenAt === null || seenAt - strapStop.seenAt > NEW_READING_MS)) {
      strapStop = null;
      refused = null;
    }

    if (!run && want && visible && s.player.playing) {
      const key = `${want.setId}|${want.appLockOn}|${s.device.strap.name}|${visible}`;
      if (refused !== key) {
        const result = await Background.startSetService({
          setId: want.setId, offerToken: tokens.get(want.setId) ?? null, apiBase, texts: want.texts, appLockOn: want.appLockOn,
        });
        if (result === 'started') { run = { setId: want.setId, appLockOn: want.appLockOn, lang: want.lang, offerId: null }; pausedSet = null; refused = null; strapStop = null; }
        else refused = key;
      }
    }

    if (run) {
      const offer = store.getState().set.offer;
      if (offer && offer.offerId !== run.offerId) {
        const posted = run;
        if (posted.offerId) await Background.clearOffer(posted.offerId);
        posted.offerId = offer.offerId;
        await Background.postOffer({ offerId: offer.offerId, dir: offer.dir, isLast: offer.isLast });
      } else if (!offer && run.offerId) {
        const gone = run.offerId;
        run.offerId = null;
        await Background.clearOffer(gone);
      }
    }
  };

  /** One pass at a time; a change that arrives during a pass makes one more. */
  const reconcile = () => {
    if (disposed) return;
    if (busy) { again = true; return; }
    busy = true;
    void (async () => {
      try {
        do {
          again = false;
          await settle();
        } while (again && !disposed);
      } catch {
        // The facade never throws; a store read that did is not worth a crash of the app.
      } finally {
        busy = false;
      }
    })();
  };

  /** A native event about the offer the store holds: the same reducer the socket's events go through. */
  const apply = (event: SetEvent) => store.setState((s) => ({ set: setReducer(s.set, event) }));
  const current = (offerId: string) => {
    const o = store.getState().set.offer;
    return o && o.offerId === offerId ? o : null;
  };

  const subs = [
    Background.addListener('offerShown', (e) => {
      const o = current(e.offerId);
      if (o && !o.shown) apply({ type: 'offer_shown', offerId: o.offerId, isLast: o.isLast });
    }),
    Background.addListener('offerAnswered', (e) => {
      const o = current(e.offerId);
      if (!o) return;
      if (e.result === 'ok') apply({ type: 'offer_answered', offerId: o.offerId, accept: e.accept, applied: e.applied, changed: e.changed });
      else if (e.result === 'expired') apply({ type: 'offer_cleared', offerId: o.offerId });
      // 'consent' and 'error': the server's own word (a withdrawal event) or the card decides; nothing is guessed here.
    }),
    Background.addListener('offersStopped', (e) => {
      stopped.add(e.setId);
      run = null;
      reconcile();
    }),
    Background.addListener('serviceStopped', (e) => {
      const was = run;
      run = null;
      // A stop the app did not ask for is not undone until the next return to the app, or, for a lost strap, its next reading.
      if (was && e.reason !== 'user') {
        const { strap, strapSeenAt } = store.getState().device;
        if (e.reason === 'system' && strapSeenAt !== null && clock() - strapSeenAt < STRAP_HEARD_MS) { cutSet = was.setId; store.setState({ bgKilledPlaying: true }); }
        refused = `${was.setId}|${was.appLockOn}|${strap.name}|true`;
        strapStop = e.reason === 'not_allowed' ? null : { seenAt: strapSeenAt };
      }
      reconcile();
    }),
  ];

  const unEntry = mountNotifEntry(store, visibility);
  const unReminder = mountReminderSync(store, visibility);
  const unRequestDone = mountRequestDoneSync(store);
  const unSetReady = mountSetReadySync(store, visibility);
  const unStore = store.subscribe(reconcile);
  let lastVisible = visibility.current();
  const unVisible = visibility.subscribe(() => {
    const now = visibility.current();
    if (now === 'active' && lastVisible !== 'active') refused = null; // a return to the app is a new chance
    lastVisible = now;
    reconcile();
  });
  reconcile();

  return () => {
    disposed = true;
    unStore();
    unEntry();
    unReminder();
    unRequestDone();
    unSetReady();
    unVisible();
    subs.forEach((sub) => sub.remove());
    restore?.();
    run = null;
    void Background.stopSetService();
  };
}
