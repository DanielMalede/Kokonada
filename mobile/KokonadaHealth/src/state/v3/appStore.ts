// The v3 app store (zustand, vanilla): navigation, the board, the set, the next-set draft, moments, consent and
// the toasts, driven by injected services so tests run it against a stateful fake server and player. The set
// itself is the pure reducer in setMachine.ts; this file wires the server's answers and the player into it.
// Prototype: the S object and A.* actions (docs/build-plan/prototype.html); digest/state.md, actions.md.
import { createStore, type StoreApi } from 'zustand/vanilla';
import type {
  PulseStateV3, BodyState, ContextKey, Features, Fit, Lang, LearnedFacet, MomentDetail, MomentSummary, NextPlan, PutAnswersBody, Reason,
  SetEndReasonPhone, SetEndReasonServer, Tap,
} from '../../net/wire';
import type { SetClient, PlanApi, SetSourceWire } from '../../net/setClient';
import type { OfferClient } from '../../net/offerClient';
import type { MomentsApi } from '../../net/momentsApi';
import type { LearnedApi } from '../../net/learnedApi';
import type { PulseClient } from './pulseClient';
import type { PlayerPort, PlayerState } from '../../app/ports/player';
import { newId } from '../../app/ids';
import { BUILD_WATCHDOG_MS, PAUSE_END_MIN, SET_PLAYING_RETRY_MS } from '../../app/params';
import type { StrKey } from '../../i18n/v3/strings';
import type { ConsentClient } from './consentClient';
import { defaultPrefs, type Decision, type DeviceServices, type HcAvailability, type HcGrant, type Prefs, type SpotifyStatus } from './deviceServices';
import { addTap, clearTaps, toggleTap, undoTap } from './plate';
import { applyConsumed, endAgainChoice } from './planDraft';
import { initialSetState, setReducer, type BuildFailure, type SetEvent, type SetState } from './setMachine';
import { owedKey, pendingKey, setKey } from './accountKeys';
import { createAccountSlice, type AccountSlice } from './accountSlice';
import type { AccountPort, AppLockPort, DevicePort, OutboxPort } from './accountPort';

export type AppServices = {
  set: SetClient;
  plan: PlanApi;
  offers: OfferClient;
  moments: MomentsApi;
  learned: LearnedApi;
  consent: ConsentClient;
  player: PlayerPort;
  /** Spotify's link, Health Connect, the strap, notifications and settings; absent in a build with none of them. */
  device?: DeviceServices;
  /** The Body screen's read (H-26). */
  pulse?: PulseClient;
  /** The existing grant flow (src/health/consentApi.ts, H-23, owner (c)); resolves to the new grantId or null. */
  grantConsent?: () => Promise<string | null>;
  now?: () => Date;
  // ── lane B: sign-in, account and privacy (accountPort.ts). All optional: a store built without them has no account.
  account?: AccountPort;
  /** The phone's side doors the account screens use: mail, copy, the phone's settings, the share card and the export. */
  phone?: DevicePort;
  appLock?: AppLockPort;
  outbox?: OutboxPort;
  /** The device id the outbox items carry (H-25). */
  deviceId?: () => string;
  /** EMAIL_ACCOUNTS_ENABLED (src/app/flags.ts): email sign-up and sign-in. */
  emailAccounts?: boolean;
  /**
   * The encrypted on-phone store (src/storage/secureStore, opened by the boot): an owed consent withdrawal per account
   * (SEC-378-2) and the onboarding mark. Absent: nothing outlives the store.
   */
  local?: LocalStore;
  /** Ends this session's services (the socket); the store calls it when its session ends (SEC-378-1). */
  close?: () => void;
};
/** The shape of src/storage/secureStore.ts's SecureStore the store uses. */
export type LocalStore = { getItem(key: string): string | null; setItem(key: string, value: string): boolean; removeItem(key: string): void };

export type Screen =
  | 'splash' | 'onb' | 'session' | 'genesis' | 'playing' | 'archive' | 'you' | 'learned' | 'consent' | 'about'
  | 'connect' | 'receipt' | 'music' | 'body' | 'hcentry' | 'notif'
  // lane B
  | 'signin' | 'email' | 'age' | 'blocked' | 'vault' | 'lock' | 'applock' | 'doc' | 'delpend' | 'remote' | 'termsno';
/** What the notification question was asked for: the screen-off offers, or one of the notification switches. */
export type NtfAfter = 'none' | 'bg' | 'remind' | 'req' | 'ready';
export type Sheet =
  | { kind: 'moment'; momentId: string }
  | { kind: 'pick' } | { kind: 'context' } | { kind: 'setplan' } | { kind: 'why' } | { kind: 'upnext' }
  | { kind: 'spotify' } | { kind: 'nopremium' } | { kind: 'spnotlisted' } | { kind: 'spreconn' } | { kind: 'spotoff' }
  | { kind: 'trackfull' } | { kind: 'pmoment'; clientId: string }
  | { kind: 'blepick' } | { kind: 'bleloc' } | { kind: 'hcdisc' } | { kind: 'os' }
  | { kind: 'ntfask'; after: NtfAfter } | { kind: 'ntfsys'; after: NtfAfter } | { kind: 'bgintro' }
  // lane B
  | { kind: 'logout' } | { kind: 'del' } | { kind: 'wdheldel' } | { kind: 'share'; momentId: string } | { kind: 'photodeny'; momentId: string }
  | { kind: 'exp' } | { kind: 'expauth'; then: 'export' | 'delete' } | { kind: 'expired' } | { kind: 'stepup'; back: Sheet | null }
  | { kind: 'pwchg' } | { kind: 'emchg' } | { kind: 'nomail' } | { kind: 'notme' } | { kind: 'notme2' } | { kind: 'lost' }
  | { kind: 'remotewd' } | { kind: 'rights' } | { kind: 'support' } | { kind: 'bio'; for: 'exp' | 'unlock' | 'lockon' | 'lockoff' | 'del' }
  | { kind: 'termschg' } | { kind: 'polchg' } | { kind: 'aireport'; sentence: string };
export type Toast = { key: StrKey; vars?: Record<string, string | number>; id: number };
export type PendingMoment = { clientId: string; taps: Tap[]; contextKey: ContextKey | null; clientAt?: string };
export type MomentsView = { state: 'idle' | 'loading' | 'list' | 'empty' | 'error'; items: MomentSummary[] };
export type EditResult = 'ok' | 'conflict' | 'error';
export type WithdrawResult = 'done' | 'pending' | 'erasure_pending';
export type GrantResult = 'ok' | 'offline' | 'error';
export type DeleteResult = 'done' | 'queued' | 'failed';
export type SpotifyFlow = 'idle' | 'waiting' | 'denied' | 'no_answer';
export type DeviceView = {
  loaded: boolean;
  spotify: SpotifyStatus | 'unknown';
  /** Disconnected less than 5 days ago: connecting again deletes what is left first. */
  spotifyRecent: boolean;
  spotifyFlow: SpotifyFlow;
  /** B1: the Spotify app is on the phone (null: not known yet, or it cannot be told). */
  spotifyInstalled: boolean | null;
  hcAvailability: HcAvailability | 'unknown';
  hcGrant: HcGrant | 'unknown';
  /** The person did not allow it in the Health Connect sheet (in this session). */
  hcDenied: boolean;
  /** Times that sheet was answered "no": after two, Android shows nothing more. */
  hcDenials: number;
  /** Access was removed in the phone's settings after it was given. */
  hcLost: boolean;
  strap: { name: string | null; state: 'idle' | 'searching' | 'notFound' | 'unsupported' };
  notif: { enabled: boolean; channelBlocked: boolean; denied: boolean };
  prefs: Prefs;
};
export type PulseView = { state: 'idle' | 'loading' | 'ready' | 'error'; data: PulseStateV3 | null };
export type ReceiptView = { momentId: string | null; back: 'playing' | 'archive'; state: 'idle' | 'loading' | 'ready' | 'gone' | 'error' };
export type LearnedView = { state: 'idle' | 'loading' | 'list' | 'empty' | 'error'; facets: LearnedFacet[]; resetAt: string | null };

type CoreState = {
  ready: boolean;
  lang: Lang;
  screen: Screen;
  sheet: Sheet | null;
  onbStep: number;
  firstRun: boolean;
  taps: Tap[];
  afterMode: boolean;
  boardTaps: Tap[] | null;
  contextKey: ContextKey | null;
  bodyState: BodyState | null;
  online: boolean;
  serverDown: boolean;
  features: Features;
  grantId: string | null;
  nextPlan: NextPlan | null;
  set: SetState;
  tracks: Array<{ uri: string; title: string | null; artist: string | null }>;
  player: PlayerState;
  lastSetMomentId: string | null;
  toast: Toast | null;
  moments: MomentsView;
  momentDetail: MomentDetail | null;
  pendingMoments: PendingMoment[];
  pendingDeletes: Array<{ momentId: string; forget: boolean }>;
  /** RA-3: a set this account left playing (an app kill mid-set) that the server still has playing; it can be ended. */
  orphanSet: string | null;
  /** A1: OPEN SPOTIFY was pressed and Spotify is waking; another press does nothing until it answered. */
  spotifyWaking: boolean;
  /** A withdrawn grant the server has not confirmed yet: readings stopped on the phone already (DEC-214). */
  withdrawPending: string | null;
  learned: LearnedView;
  device: DeviceView;
  pulse: PulseView;
  receipt: ReceiptView;
  /** Where the consent screen came from, and what to do once it is given (Health Connect or the strap). */
  consentFrom: Screen | null;
  consentIntent: 'hc' | 'strap' | null;

  boot(): Promise<void>;
  go(screen: Screen): void;
  back(): void;
  openSheet(sheet: Sheet): void;
  closeSheet(): void;
  setLang(lang: Lang): void;
  onbNext(): void;
  /** Leaves onboarding ("להתחיל" or "דילוג"): marks it seen and goes on (designer must-fix 11). */
  onbFinish(): void;
  tapPlate(t: Tap): void;
  pickTap(t: Tap): void;
  undo(): void;
  clear(): void;
  setContext(k: ContextKey | null): void;
  setOnline(v: boolean): void;
  setServerDown(v: boolean): void;
  canBuild(): boolean;
  makeSet(): Promise<void>;
  retryBuild(): Promise<void>;
  backToBoard(): void;
  saveWithoutMusic(): Promise<void>;
  playLastSet(): Promise<void>;
  saveMoment(): Promise<void>;
  flushPending(): Promise<void>;
  editPlan(fn: (p: NextPlan) => NextPlan): Promise<EditResult>;
  steer(dir: -1 | 1): Promise<void>;
  pause(): Promise<void>;
  /** RA-7: lets go of every subscription, the pause timer, the player adapter and the session's socket. */
  dispose(): void;
  resume(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  endSet(reason: SetEndReasonPhone): Promise<void>;
  /** RA-3: ends the set left playing before (orphanSet), so a new one can start. */
  endOrphan(): Promise<void>;
  volunteerFit(): void;
  answerFit(fit: Fit): Promise<void>;
  toggleReason(r: Reason): void;
  saveReasons(): Promise<void>;
  skipReasons(): Promise<void>;
  /** Sends the end-of-set answers again after H-07 refused them (the card's "לנסות שוב"). */
  retryAnswers(): Promise<void>;
  startAfter(): void;
  saveAfter(): Promise<void>;
  again(): Promise<void>;
  newSet(): void;
  offerShown(): Promise<void>;
  answerOffer(accept: boolean): Promise<void>;
  loadMoments(): Promise<void>;
  openMoment(momentId: string): Promise<void>;
  showToast(key: StrKey, vars?: Toast['vars']): void;
  clearToast(id: number): void;
  setGrant(grantId: string): void;
  giveConsent(): Promise<GrantResult>;
  withdrawConsent(): Promise<WithdrawResult>;
  loadLearned(): Promise<void>;
  forgetFacet(facetKey: string): Promise<void>;
  resetLearned(): Promise<void>;
  deleteMoment(momentId: string, opts?: { forget?: boolean }): Promise<DeleteResult>;
  loadDevice(): Promise<void>;
  spotifyOpen(): void;
  spotifyGo(): Promise<void>;
  spotifyCancel(): void;
  spotifyNoMusic(): void;
  spotifyReconnect(): void;
  spotifyDisconnect(): Promise<SpotifyDisconnectOutcome>;
  spotifyOpenApp(uri?: string): Promise<void>;
  /** MB-479: "OPEN SPOTIFY" on a set Spotify did not start: wake it (a pressed connect) and play the set again. */
  spotifyWake(): Promise<void>;
  hcLink(): Promise<void>;
  hcAnswer(decision?: Decision): Promise<void>;
  hcDisconnect(): Promise<void>;
  strapLink(): Promise<void>;
  strapPicked(decision?: 'pick' | 'cancel'): Promise<void>;
  strapLocationOk(): Promise<void>;
  strapForget(): Promise<void>;
  ntfAsk(after: NtfAfter): void;
  ntfGo(): Promise<void>;
  ntfAnswer(decision?: Decision): Promise<void>;
  ntfNo(): void;
  notifToggle(kind: 'remind' | 'req' | 'ready'): Promise<void>;
  setPrefs(patch: Partial<Prefs>): Promise<void>;
  bgToggle(): Promise<void>;
  bgYes(): Promise<void>;
  bgNo(): Promise<void>;
  refreshPulse(): Promise<void>;
  openReceipt(momentId: string, back: 'playing' | 'archive'): Promise<void>;
  deletePending(clientId: string): void;
  /** The consent screen, opened from `from`; "חזרה" returns there. */
  openConsent(from: Screen): void;
  openNotifSettings(): Promise<void>;
};
export type SpotifyDisconnectOutcome = 'done' | 'queued' | 'failed';

export type AppState = CoreState & AccountSlice;

export type AppStore = StoreApi<AppState>;

const BUILD_FAILURE: Record<string, BuildFailure> = {
  CLIENT_TIMEOUT: 'timeout', TIMEOUT: 'timeout', DISCONNECTED: 'offline', OFFLINE_SERVER: 'server',
  NO_PROVIDER: 'no_provider', SPOTIFY_NOT_PREMIUM: 'not_premium', SET_ALREADY_PLAYING: 'already_playing',
  PLAN_VERSION_CONFLICT: 'plan_conflict',
};
/** Where "חזרה" leads from each screen (the prototype's back:* targets). */
const PARENT: Partial<Record<Screen, Screen>> = {
  learned: 'you', consent: 'you', about: 'you', you: 'session', archive: 'session', playing: 'session',
  connect: 'session', music: 'you', notif: 'you', body: 'session', receipt: 'archive',
  vault: 'you', doc: 'you', lock: 'you', signin: 'age', email: 'signin',
};
/**
 * The gate screens (designer round 2, N1): the splash, onboarding, the age check and its block, the app lock, the remote end
 * of a session, the terms refusal and a pending deletion have no parent. Back never leaves them for the board; Android's
 * back leaves the app from them (PebbleRoot).
 */
export const GATE_SCREENS: readonly Screen[] = ['splash', 'onb', 'age', 'blocked', 'applock', 'remote', 'termsno', 'delpend'];
const initialDevice = (): DeviceView => ({
  loaded: false, spotify: 'unknown', spotifyRecent: false, spotifyFlow: 'idle', spotifyInstalled: null, hcAvailability: 'unknown', hcGrant: 'unknown',
  hcDenied: false, hcDenials: 0, hcLost: false, strap: { name: null, state: 'idle' }, notif: { enabled: false, channelBlocked: false, denied: false },
  prefs: defaultPrefs(),
});
const safe = <T,>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);
/** The room Android gives the Health Connect sheet: it is not shown a third time. */
const HC_SHEET_LIMIT = 2;

const SERVER_END_REASONS: readonly string[] = ['other_phone', 'session_revoked', 'account_deleted'] satisfies readonly SetEndReasonServer[];
/** RA-24: the waits between the offline queue's retries while the socket stays up (each ±25% jitter). */
const FLUSH_RETRY_MS: readonly number[] = [5_000, 15_000, 45_000, 120_000, 300_000];
const failureOf = (code: string | null | undefined): BuildFailure => (code && BUILD_FAILURE[code]) || 'server';
// The per-account keys (owedKey, pendingKey, setKey) live in ./accountKeys, where the deletion teardown reads their prefixes.
/** The device has shown the onboarding (designer must-fix 11); cleared when the account is deleted. */
export const ONB_SEEN_KEY = 'pebble.onb.seen';

export function createAppStore(svc: AppServices): AppStore {
  const now = svc.now ?? (() => new Date());
  let toastSeq = 0;
  let playingSentFor: string | null = null;
  /** S-04: a pause longer than PAUSE_END_MIN ends the set (pause_timeout). */
  let pauseTimer: ReturnType<typeof setTimeout> | null = null;
  const clearPause = () => { if (pauseTimer) { clearTimeout(pauseTimer); pauseTimer = null; } };
  /** RA-17: the build watchdog of the build in progress. */
  let watchdog: ReturnType<typeof setTimeout> | null = null;
  const clearWatchdog = () => { if (watchdog) { clearTimeout(watchdog); watchdog = null; } };
  /** The wait for Spotify's answer the person is in; leaving it makes a late answer stale. */
  let spotifyWait = 0;

  const store = createStore<AppState>()((setS, get) => {
    const dispatch = (e: SetEvent) => setS((s) => ({ set: setReducer(s.set, e) }));
    const toast = (key: StrKey, vars?: Toast['vars']) => { toastSeq += 1; setS({ toast: { key, vars, id: toastSeq } }); };
    const reachable = () => get().online && !get().serverDown;
    const accountId = (): string | null => get().session?.id ?? null;
    /** The withdrawal this account owes, kept in the encrypted store until the server took it. */
    const owe = (g: string | null) => {
      const id = accountId();
      if (!svc.local || !id) return;
      if (g) svc.local.setItem(owedKey(id), g); else svc.local.removeItem(owedKey(id));
    };
    const owed = (): string | null => {
      const id = accountId();
      return svc.local && id ? svc.local.getItem(owedKey(id)) : null;
    };
    /** RA-3: remembers (or forgets) the set this account has playing. */
    const rememberSet = (setId: string | null) => {
      const id = accountId();
      if (!svc.local || !id) return;
      if (setId) svc.local.setItem(setKey(id), setId); else svc.local.removeItem(setKey(id));
    };
    /** RA-3: a set left playing before this store: the server's word (H-03) decides whether there is one to end. */
    const findOrphan = async () => {
      const id = accountId();
      const left = svc.local && id ? svc.local.getItem(setKey(id)) : null;
      if (!left) return;
      const r = await svc.plan.set(left);
      if (r.ok && r.data.status === 'playing') setS({ orphanSet: left });
      else if (r.ok || r.status === 404) rememberSet(null);
    };
    /** RA-20, RA-21: a set the phone left (or gave up on) that the server may hold as playing is ended there, best
     * effort; its mark is cleared only once the server took the end, so findOrphan can still offer it otherwise. */
    const endLeftSet = async (setId: string) => {
      // The server may have taken its set_playing and consumed the draft (S-01's planVersion and one-shots): the next
      // build must send the current version, so the draft is read again.
      await reloadPlan();
      const ack = await svc.set.end(setId, 'user_stopped');
      if (!ack.ok) return;
      const id = accountId();
      if (svc.local && id && svc.local.getItem(setKey(id)) === setId) rememberSet(null);
    };
    /** RA-5: writes this account's offline queue to the encrypted store (removes it when empty). */
    const keepPending = () => {
      const id = accountId();
      if (!svc.local || !id) return;
      const { pendingMoments, pendingDeletes } = get();
      if (!pendingMoments.length && !pendingDeletes.length) svc.local.removeItem(pendingKey(id));
      else svc.local.setItem(pendingKey(id), JSON.stringify({ moments: pendingMoments, deletes: pendingDeletes }));
    };
    /** RA-5: this account's offline queue from the encrypted store, merged with what the store holds. */
    const loadPending = () => {
      const id = accountId();
      const raw = svc.local && id ? svc.local.getItem(pendingKey(id)) : null;
      if (!raw) return;
      try {
        const q = JSON.parse(raw) as { moments?: PendingMoment[]; deletes?: Array<{ momentId: string; forget: boolean }> };
        setS((st) => ({
          pendingMoments: st.pendingMoments.concat((q.moments ?? []).filter((m) => !st.pendingMoments.some((x) => x.clientId === m.clientId))),
          pendingDeletes: st.pendingDeletes.concat((q.deletes ?? []).filter((d) => !st.pendingDeletes.some((x) => x.momentId === d.momentId))),
        }));
      } catch { /* unreadable: kept as it is, never sent half */ }
    };
    /** RA-6 (socket.md rule 1): after a reconnect, the live set is read again before anything is sent for it. */
    const resyncSet = async () => {
      const st = get().set;
      if ((st.phase !== 'playing' && st.phase !== 'ready') || !st.setId) return;
      const r = await svc.plan.set(st.setId);
      if (get().set.setId !== st.setId) return;
      // RA-22: H-03's typed 404 is the server saying it holds no such set: it is over, as 'ended' is. A 404 without
      // the code (an unmounted route, a proxy) proves nothing and changes nothing.
      const gone = !r.ok && r.status === 404 && r.code === 'NOT_FOUND';
      if (!r.ok && !gone) return;
      if (gone || (r.ok && r.data.status === 'ended')) {
        rememberSet(null);
        clearPause();
        dispatch({ type: 'ended', fitAsk: false });
        await safe(svc.player.stop(), undefined);
      }
    };

    /** The offline queue's one pass: the owed withdrawal first, then the deletions, then the notes. */
    const flushOnce = async () => {
      flushing += 1;
      try { await flushBody(); } finally { flushing -= 1; }
    };
    const flushBody = async () => {
      if (!reachable()) return;
      // Nobody signed in (an expired sign-in): nothing is sent; it waits for its own account (SEC-378-1).
      if (svc.account && !get().session) return;
      // Pending moments upload only after a pending withdrawal was answered (H-25, spec r20).
      const g = get().withdrawPending;
      if (g) {
        const r = await svc.consent.withdraw(g);
        // SEC-378-11: a 404 GRANT_NOT_FOUND is the server saying it holds no such grant: there is nothing left to
        // withdraw, so the debt is settled and the queue goes on. SEC-378-12: only that typed answer settles it; a
        // 404 without it (an unmounted route, a proxy, an older server) stays owed. 401, 5xx and no network stay owed
        // and wait; so does any other answer, since nothing in this queue settles a refusal it cannot read.
        if (!r.ok && !(r.status === 404 && r.code === 'GRANT_NOT_FOUND')) return;
        setS({ withdrawPending: null });
        owe(null);
      }
      for (const d of get().pendingDeletes) {
        const r = await svc.moments.remove(d.momentId, { forget: d.forget });
        if (r.ok) { setS((st) => ({ pendingDeletes: st.pendingDeletes.filter((x) => x.momentId !== d.momentId) })); keepPending(); }
      }
      for (const item of get().pendingMoments) {
        const r = await svc.moments.saveNote(item);
        if (r.ok) { setS((st) => ({ pendingMoments: st.pendingMoments.filter((x) => x.clientId !== item.clientId) })); keepPending(); }
      }
    };
    /** RA-24: what is owed is sent again on a bounded backoff with jitter while the server is reachable, not only at
     * boot, sign-in and a reconnect; dispose cancels it. Past the last wait it waits for the next trigger. */
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let flushTries = 0;
    let flushing = 0;
    let disposed = false;
    const owesServer = () => { const s = get(); return !!s.withdrawPending || s.pendingMoments.length > 0 || s.pendingDeletes.length > 0; };
    const armFlush = () => {
      if (flushTimer || disposed) return;
      if (!owesServer() || !reachable() || (svc.account && !get().session)) { flushTries = 0; return; }
      if (flushTries >= FLUSH_RETRY_MS.length) return;
      const wait = FLUSH_RETRY_MS[flushTries] * (0.75 + Math.random() * 0.5);
      flushTries += 1;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        if (disposed) return;
        if (flushing) { armFlush(); return; } // a pass is running: never two at once
        void flushOnce().then(armFlush);
      }, wait);
    };
    /** Something new is owed while the server answers: the backoff starts from its first wait. */
    const owedNow = () => { flushTries = 0; armFlush(); };

    /** Leaving "ואיך עכשיו?" any way but saving cancels it and puts the board's taps back (prototype go()). */
    const cancelAfter = () => {
      const s = get();
      if (!s.afterMode) return;
      setS({ afterMode: false, taps: s.boardTaps ?? [], boardTaps: null });
    };

    /** A refused build; no Premium goes back to the board with its sheet, the points kept (prototype A.well). */
    const buildFailed = (reqId: number, failure: BuildFailure) => {
      dispatch({ type: 'build_failed', reqId, failure });
      if (failure === 'not_premium' && get().set.phase === 'failed') {
        dispatch({ type: 'reset' });
        setS({ screen: 'session', sheet: { kind: 'nopremium' } });
      }
    };

    const startBuild = async (source: SetSourceWire) => {
      const s = get();
      const reqId = svc.set.newReqId();
      dispatch({ type: 'build_requested', reqId, source });
      if (get().set.reqId !== reqId) return;
      setS({ tracks: [] });
      // RA-17: the result comes on playlist_ready / playlist_error; a drop mid-build must not hold genesis forever.
      clearWatchdog();
      watchdog = setTimeout(() => {
        watchdog = null;
        const st = get().set;
        if (st.phase === 'building' && st.reqId === reqId) buildFailed(reqId, 'timeout');
      }, BUILD_WATCHDOG_MS);
      const taps = source.kind === 'next' ? s.taps : [];
      const { ack } = await svc.set.start({ reqId, source, planVersion: s.nextPlan?.planVersion ?? 0, taps, contextKey: s.contextKey, lang: s.lang });
      if (ack.ok) return;
      if (get().set.reqId === reqId) clearWatchdog();
      buildFailed(reqId, failureOf(ack.code));
      // RA-21: a set this account left playing (a lost answer, a failed end) is looked for now, so the end button shows.
      if (ack.code === 'SET_ALREADY_PLAYING') await findOrphan();
      // The draft moved under us: re-read it, so the next try sends the current version (S-01).
      if (ack.code === 'PLAN_VERSION_CONFLICT') await reloadPlan();
    };

    const playerDid = async (fn: () => Promise<void>): Promise<boolean> => {
      try { await fn(); return true; } catch { toast('play.noControl'); return false; }
    };

    const reloadPlan = async () => {
      const r = await svc.plan.get();
      if (r.ok) setS({ nextPlan: r.data });
    };

    /** H-07; true only when the server kept the answers (designer 4: no "saved" for an answer that was not). */
    const putAnswers = async (): Promise<boolean> => {
      const s = get();
      const e = s.set.end;
      if (!e) return false;
      if (!s.set.momentId || !e.fit) { dispatch({ type: 'answers_result', ok: false }); return false; }
      const body: PutAnswersBody = {
        fit: e.fit, reasons: e.reasons, howNow: e.afterTaps?.length ? e.afterTaps[e.afterTaps.length - 1] : null,
        mode: e.volunteered ? 'volunteered' : 'asked',
      };
      // The card's claim follows this outcome (item 4): pending while the request is out, ok only when the server kept it.
      dispatch({ type: 'answers_sending' });
      const ok = await svc.moments.putAnswers(s.set.momentId, body).then((r) => r.ok, () => false);
      if (get().set.momentId === s.set.momentId) dispatch({ type: 'answers_result', ok });
      return ok;
    };

    /** RA-12: an offer for the ready set that came before the set_playing ack (the server sends it while playing). */
    let earlyOffer: { setId: string; offer: Omit<NonNullable<SetState['offer']>, 'shown'> } | null = null;
    /** RA-20: the set whose music Spotify started (player.play resolved true for it). */
    let musicFor: string | null = null;
    /** RA-23: socket connects that cleared serverDown (a boot's late plan read never undoes one). */
    let connects = 0;
    /** RA-9: the steer press in flight; a second press of the same direction sends nothing more. */
    let steering: -1 | 1 | null = null;

    const sendPlaying = async (setId: string) => {
      const startedAt = now().toISOString();
      const still = () => get().set.phase === 'ready' && get().set.setId === setId;
      // RA-21: remembered before the first set_playing, so a set whose answers are all lost can still be found.
      rememberSet(setId);
      let ack = await svc.set.playing(setId, startedAt);
      // RA-2: a lost ack is sent again with the same setId (idempotent, S-03) on a bounded backoff; a refusal, or no
      // answer after the last wait, stops the music and the set has failed (never music with no set behind it).
      for (const wait of SET_PLAYING_RETRY_MS) {
        if (ack.ok || !still()) break;
        if (ack.code !== 'CLIENT_TIMEOUT' && ack.code !== 'DISCONNECTED') break;
        await new Promise((r) => setTimeout(r, wait));
        if (!still()) break;
        ack = await svc.set.playing(setId, startedAt);
      }
      // RA-20: the phone left this set while set_playing was out: the server may hold it as playing; it is ended there.
      // An end already sent for it (endSet, or the server's own set_ended) is not repeated.
      if (!still()) {
        const cur = get().set;
        if (!(cur.setId === setId && cur.phase === 'ended')) await endLeftSet(setId);
        return;
      }
      if (!ack.ok) {
        dispatch({ type: 'play_failed', setId, failure: 'server' });
        earlyOffer = null;
        await safe(svc.player.stop(), undefined);
        // RA-21: no answer is not "not taken": a set_playing the server took is ended (a refusal leaves nothing to end).
        if (ack.code === 'CLIENT_TIMEOUT' || ack.code === 'DISCONNECTED') await endLeftSet(setId);
        else rememberSet(null);
        return;
      }
      dispatch({ type: 'playing_ack', setId, momentId: ack.momentId });
      if (get().set.momentId !== ack.momentId) return;
      rememberSet(setId);
      if (earlyOffer?.setId === setId) { dispatch({ type: 'offer_candidate', offer: earlyOffer.offer }); }
      earlyOffer = null;
      setS((st) => ({
        nextPlan: st.nextPlan ? applyConsumed(st.nextPlan, ack) : st.nextPlan,
        screen: st.screen === 'genesis' ? 'playing' : st.screen,
        firstRun: false,
        lastSetMomentId: ack.momentId,
      }));
    };

    /** RA-15: the store's own pause or resume is in progress (so a change it causes is not taken for an outside one). */
    let ownControl = false;
    let extPaused = false;
    const startPauseTimer = (id: string) => {
      clearPause();
      pauseTimer = setTimeout(() => {
        pauseTimer = null;
        if (get().set.setId === id && get().set.phase === 'playing') void get().endSet('pause_timeout');
      }, PAUSE_END_MIN * 60_000);
    };

    const onPlayer = (p: PlayerState, cause: 'natural' | 'skip' | 'previous' | null) => {
      const before = get().player;
      setS({ player: p });
      const st = get().set;
      // RA-15: Spotify paused or resumed on its own (a call, headphones out, another app): S-04 ext_paused and the
      // P-11 timer, as for the person's own pause.
      if (st.phase === 'playing' && st.setId && cause === null && !ownControl && p.index === before.index) {
        if (before.playing && !p.playing) {
          extPaused = true;
          svc.set.playback(st.setId, 'ext_paused', now().toISOString());
          startPauseTimer(st.setId);
        } else if (!before.playing && p.playing && extPaused) {
          extPaused = false;
          clearPause();
          svc.set.playback(st.setId, 'playing', now().toISOString());
        }
      }
      if (st.phase === 'ready' && st.setId && p.playing && p.index === 0 && playingSentFor !== st.setId) {
        playingSentFor = st.setId;
        void sendPlaying(st.setId);
        return;
      }
      if (st.phase !== 'playing' || !st.setId || cause === null) return;
      if (p.index >= p.count) { void get().endSet('completed'); return; }
      dispatch({ type: 'boundary', toIndex: p.index });
      void svc.set.boundary(st.setId, p.index, cause);
    };

    const unPlayer = svc.player.subscribe(onPlayer);
    const unSet = svc.set.subscribe({
      building: (e) => dispatch({ type: 'build_progress', reqId: e.reqId, code: e.code ?? '' }),
      error: (e) => {
        if (e.reqId === get().set.reqId) clearWatchdog();
        buildFailed(e.reqId, failureOf(e.reason));
        if (e.reason === 'SET_ALREADY_PLAYING') void findOrphan(); // RA-21
      },
      ready: (e) => {
        if (e.reqId === get().set.reqId) clearWatchdog();
        dispatch({ type: 'ready', reqId: e.reqId, setId: e.setId, plan: e.plan });
        const st = get().set;
        if (st.phase !== 'ready' || st.setId !== e.setId) return;
        setS({ tracks: e.tracks.map((t) => ({ uri: t.uri, title: t.title, artist: t.artist })) });
        void svc.player.play(e.tracks.map((t) => t.uri)).then((ok) => {
          const now = get().set;
          if (!ok) { dispatch({ type: 'play_failed', setId: e.setId }); return; }
          // RA-1: the person left this set before the music started: nothing plays for a set the phone left.
          // RA-29: only when no newer set owns the player (its own play started it); a late answer never stops it.
          if (now.setId !== e.setId) {
            const newer = !!now.setId && (now.phase === 'ready' || now.phase === 'playing');
            if (!newer) void svc.player.stop();
            return;
          }
          musicFor = e.setId; // RA-20: leaving this set while it is still 'ready' stops this music
        });
      },
      ended: (e) => {
        // RA-4: another phone, a revoked session or a deleted account ended this set: it ends here and the music stops.
        const st = get().set;
        if (e.setId !== st.setId || (st.phase !== 'playing' && st.phase !== 'ready')) return;
        if (!SERVER_END_REASONS.includes(e.reason)) return;
        clearPause();
        dispatch({ type: 'ended_by_server', reason: e.reason });
        rememberSet(null);
        void safe(svc.player.stop(), undefined);
      },
      offerCandidate: (e) => {
        const s = get();
        if (!s.features.hrOffers || !s.grantId || e.setId !== s.set.setId) return;
        if (s.set.phase === 'ready') { earlyOffer = { setId: e.setId, offer: { offerId: e.offerId, kind: e.kind, dir: e.dir, isLast: e.isLast } }; return; }
        dispatch({ type: 'offer_candidate', offer: { offerId: e.offerId, kind: e.kind, dir: e.dir, isLast: e.isLast } });
      },
      offerWithdrawn: (e) => dispatch({ type: 'offer_withdrawn', offerId: e.offerId, reason: e.reason }),
      offerAnswered: (e) => dispatch({ type: 'offer_answered', offerId: e.offerId, accept: e.accept }),
      bodyState: (e) => setS({ bodyState: get().grantId ? e.bodyState : null }),
      consentWithdrawn: () => { dispatch({ type: 'consent_withdrawn' }); setS({ grantId: null, bodyState: null, pulse: { state: 'idle', data: null } }); },
      authRevoked: (e) => get().endedRemotely(e.reason),
      // RA-5: the socket is the app's line to the server; while it is down nothing can be built or sent.
      disconnected: () => setS({ serverDown: true }),
      connected: () => {
        void (async () => {
          await resyncSet();
          if (!get().nextPlan) await reloadPlan();
          connects += 1;
          get().setServerDown(false);
        })();
      },
    });

    const setDevice = (patch: Partial<DeviceView>) => setS((st) => ({ device: { ...st.device, ...patch } }));
    const afterOf = (): NtfAfter => {
      const sh = get().sheet;
      return sh && (sh.kind === 'ntfask' || sh.kind === 'ntfsys') ? sh.after : 'none';
    };

    /** Health Connect: only after the consent. The system sheet is Android's (native) or the prototype's illustration. */
    const startHc = async () => {
      const d = svc.device;
      if (!d) return;
      const av = await safe(d.healthConnect.availability(), 'unknown' as HcAvailability);
      setDevice({ hcAvailability: av });
      // C2: a status that could not be read is asked again on the next press, never shown as unsupported.
      if (av === 'unknown') { toast('connect.hc.error'); return; }
      // Not installed or too old: Health Connect's page in the store; there is nothing to ask yet.
      if (av === 'notInstalled' || av === 'needsUpdate') { await d.healthConnect.openSettings(); return; }
      if (av !== 'available') return;
      // Android shows its sheet at most twice; after that only Health Connect's own settings can grant it.
      if (get().device.hcDenials >= HC_SHEET_LIMIT) { await d.healthConnect.openSettings(); return; }
      if (d.systemDialogs === 'illustrated') { setS({ sheet: { kind: 'os' } }); return; }
      await get().hcAnswer(undefined);
    };

    const searchStrap = async () => {
      const d = svc.device;
      if (!d) return;
      if (d.systemDialogs === 'illustrated') { setS({ sheet: { kind: 'blepick' } }); return; }
      await get().strapPicked('pick');
    };

    const startStrap = async () => {
      const d = svc.device;
      if (!d) return;
      // Android 8 to 11: a strap search needs the location permission, asked in our words first.
      if (await safe(d.strap.needsLocation(), false)) { setS({ sheet: { kind: 'bleloc' } }); return; }
      await searchStrap();
    };

    const needsConsentFirst = (intent: 'hc' | 'strap'): boolean => {
      const st = get();
      if (st.withdrawPending) { toast('connect.afterWd'); return true; }
      if (!st.grantId) { setS({ consentFrom: st.screen, consentIntent: intent, screen: 'consent', sheet: null }); return true; }
      return false;
    };

    return {
      ready: false,
      lang: 'he',
      screen: 'splash',
      sheet: null,
      onbStep: 0,
      firstRun: true,
      taps: [],
      afterMode: false,
      boardTaps: null,
      contextKey: null,
      bodyState: null,
      online: true,
      serverDown: false,
      features: { hrOffers: false },
      grantId: null,
      nextPlan: null,
      set: initialSetState(),
      tracks: [],
      player: { index: -1, playing: false, msToTrackEnd: 0, count: 0 },
      lastSetMomentId: null,
      toast: null,
      moments: { state: 'idle', items: [] },
      momentDetail: null,
      pendingMoments: [],
      pendingDeletes: [],
      withdrawPending: null,
      orphanSet: null,
      spotifyWaking: false,
      learned: { state: 'idle', facets: [], resetAt: null },
      device: initialDevice(),
      pulse: { state: 'idle', data: null },
      receipt: { momentId: null, back: 'playing', state: 'idle' },
      consentFrom: null,
      consentIntent: null,

      async boot() {
        const connectsBefore = connects;
        const [plan, features, consent] = await Promise.all([svc.plan.get(), svc.offers.features(), svc.consent.status()]);
        const current = consent.ok ? consent.data.grantId ?? null : null;
        // SEC-378-2: a withdrawal owed from before (an offline withdrawal, then a sign-out, a remote end or a kill):
        // that grant stays withdrawn on the phone whatever the server still says, until the server took it.
        const wd = owed();
        loadPending();
        // RA-23: a socket connect while these were out may have read the plan and cleared serverDown already: a failed
        // (or older) read here never undoes it.
        const had = get().nextPlan;
        const reconnected = connects > connectsBefore;
        setS({
          nextPlan: plan.ok && (!had || plan.data.planVersion >= had.planVersion) ? plan.data : had,
          features,
          grantId: wd && current === wd ? null : current,
          withdrawPending: wd,
          serverDown: plan.ok ? false : reconnected ? get().serverDown : true,
          ready: true,
        });
        void get().loadDevice();
        await findOrphan();
        if (wd || get().pendingMoments.length || get().pendingDeletes.length) void get().flushPending();
      },

      go(to) {
        // Onboarding seen on this phone (the encrypted store): the splash goes to the board instead.
        const screen: Screen = to === 'onb' && svc.local?.getItem(ONB_SEEN_KEY) ? 'session' : to;
        if (screen !== 'session') cancelAfter();
        setS({ screen, sheet: null });
        if (screen === 'connect' || screen === 'music' || screen === 'notif') void get().loadDevice();
        if (screen === 'body') { void get().loadDevice(); void get().refreshPulse(); }
      },

      back() {
        const s = get();
        if (s.sheet) { setS({ sheet: null }); return; }
        if (s.screen === 'genesis' && s.set.phase === 'building') {
          dispatch({ type: 'reset' });
          setS({ screen: 'session' });
          toast('gen.cancelled');
          return;
        }
        if (s.screen === 'genesis') { get().backToBoard(); return; }
        cancelAfter();
        if (s.screen === 'receipt') { setS({ screen: s.receipt.back }); return; }
        if (s.screen === 'consent' && s.consentFrom) { setS({ screen: s.consentFrom, consentFrom: null, consentIntent: null }); return; }
        if (s.screen === 'doc') { setS({ screen: s.doc.back }); return; }
        if (GATE_SCREENS.includes(s.screen)) return;
        const parent = PARENT[s.screen];
        // With an account and nobody signed in, the board is not a place to fall back to (N1).
        if (!parent && svc.account && !s.session) return;
        setS({ screen: parent ?? 'session' });
      },

      openSheet(sheet) { setS({ sheet }); },
      closeSheet() { setS({ sheet: null }); },
      setLang(lang) { setS({ lang }); },

      onbNext() {
        const s = get();
        if (s.onbStep < 2) setS({ onbStep: s.onbStep + 1 });
        else get().onbFinish();
      },

      onbFinish() {
        svc.local?.setItem(ONB_SEEN_KEY, '1');
        // The prototype's order: onboarding -> (sign-in) -> connect while Spotify is not connected -> the board.
        const sp = get().device.spotify;
        const next: Screen = svc.account && !get().session ? 'age' : svc.device && sp !== 'connected' ? 'connect' : 'session';
        setS({ screen: next, sheet: null });
        if (next === 'connect') void get().loadDevice();
      },

      tapPlate(t) { setS((s) => ({ taps: addTap(s.taps, t) })); },
      pickTap(t) { setS((s) => ({ taps: toggleTap(s.taps, t) })); },
      undo() { setS((s) => ({ taps: undoTap(s.taps) })); },
      clear() { setS({ taps: clearTaps() }); },
      setContext(k) { setS({ contextKey: k }); },

      setOnline(v) { setS({ online: v }); if (v) void get().flushPending(); },
      setServerDown(v) { setS({ serverDown: v }); if (!v) void get().flushPending(); },

      canBuild() {
        const s = get();
        return reachable() && s.taps.length > 0 && s.nextPlan !== null && s.set.phase !== 'building' && s.set.phase !== 'playing';
      },

      async makeSet() {
        if (!get().canBuild()) return;
        // Spotify is known to be off: ask for the link instead of building a set that cannot play (prototype A.well).
        const sp = get().device.spotify;
        if (sp === 'not_connected' || sp === 'revoked' || sp === 'expired') { get().spotifyOpen(); return; }
        setS({ sheet: null, screen: 'genesis' });
        await startBuild({ kind: 'next' });
      },

      async retryBuild() {
        const src = get().set.source ?? { kind: 'next' as const };
        setS({ screen: 'genesis' });
        await startBuild(src);
      },

      backToBoard() {
        const { phase: ph, setId } = get().set;
        // RA-20: a ready set whose music already started: the music stops with it (sendPlaying ends it on the server).
        if (ph === 'ready' && setId && musicFor === setId) { musicFor = null; void safe(svc.player.stop(), undefined); }
        if (ph === 'building' || ph === 'failed' || ph === 'ready') dispatch({ type: 'reset' });
        setS({ screen: 'session', sheet: null });
      },

      async saveWithoutMusic() {
        dispatch({ type: 'reset' });
        setS({ screen: 'session' });
        await get().saveMoment();
      },

      async playLastSet() {
        const id = get().lastSetMomentId;
        if (!id) return;
        toast('toast.playingLast');
        setS({ screen: 'genesis' });
        await startBuild({ kind: 'repeat', momentId: id });
      },

      async saveMoment() {
        const s = get();
        if (!s.taps.length) return;
        const item: PendingMoment = { clientId: newId(), taps: s.taps, contextKey: s.contextKey, clientAt: now().toISOString() };
        setS({ taps: [], firstRun: false });
        if (reachable()) {
          const r = await svc.moments.saveNote(item);
          if (r.ok) { toast('toast.savedOnline'); return; }
        }
        setS((st) => ({ pendingMoments: st.pendingMoments.concat(item) }));
        keepPending();
        owedNow();
        toast('toast.savedOffline');
      },

      async flushPending() {
        flushTries = 0; // a trigger from outside (boot, sign-in, a reconnect) starts the backoff again
        await flushOnce();
        armFlush();
      },

      async editPlan(fn) {
        const cur = get().nextPlan;
        if (!cur) return 'error';
        const r = await svc.plan.put(fn(cur));
        if (r.ok) { setS({ nextPlan: r.data }); return 'ok'; }
        if (r.code === 'PLAN_VERSION_CONFLICT') { await reloadPlan(); return 'conflict'; }
        return 'error';
      },

      async steer(dir) {
        const s = get();
        if (s.set.phase !== 'playing' || !s.set.setId) return;
        if (!s.online) { toast('steer.offline'); return; }
        if (s.serverDown) { toast('steer.server'); return; }
        if (s.set.steer.waiting === dir) { toast('steer.already'); return; }
        if (steering === dir) return;
        steering = dir;
        const ack = await svc.set.steer(s.set.setId, dir, s.player.msToTrackEnd).finally(() => { if (steering === dir) steering = null; });
        if (!ack.ok) {
          if (ack.code === 'CLIENT_TIMEOUT' || ack.code === 'DISCONNECTED') toast('steer.server');
          return;
        }
        dispatch({ type: 'steer_applied', dir, appliesFrom: ack.appliesFrom });
        toast(dir < 0 ? 'steer.toast.softer' : 'steer.toast.livelier');
      },

      async pause() {
        const id = get().set.setId;
        // Spotify did not answer (App Remote lost its link): nothing changed, so nothing is reported as paused.
        ownControl = true;
        const done = await playerDid(() => svc.player.pause()).finally(() => { ownControl = false; });
        if (!done) return;
        if (!id || get().set.phase !== 'playing') return;
        extPaused = false;
        svc.set.playback(id, 'paused', now().toISOString());
        startPauseTimer(id);
      },
      dispose() {
        unPlayer();
        unSet();
        clearPause();
        clearWatchdog();
        disposed = true;
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
        try { svc.player.dispose?.(); } catch { /* already released */ }
        try { svc.close?.(); } catch { /* already closed */ }
      },
      async resume() {
        const id = get().set.setId;
        clearPause();
        ownControl = true;
        const done = await playerDid(() => svc.player.resume()).finally(() => { ownControl = false; });
        if (!done) return;
        extPaused = false;
        if (id && get().set.phase === 'playing') svc.set.playback(id, 'playing', now().toISOString());
      },
      async next() {
        if (get().set.phase !== 'playing') return;
        toast('play.skipToast');
        await svc.player.next();
      },
      async previous() {
        if (get().set.phase !== 'playing') return;
        await svc.player.previous();
      },

      async endSet(reason) {
        const s = get();
        if ((s.set.phase !== 'playing' && s.set.phase !== 'ready') || !s.set.setId) return;
        clearPause();
        const ack = await svc.set.end(s.set.setId, reason);
        dispatch({ type: 'ended', fitAsk: ack.ok ? ack.fitAsk : false });
        if (ack.ok) rememberSet(null);
        if (reason !== 'completed') await svc.player.stop();
      },

      async endOrphan() {
        const left = get().orphanSet;
        if (!left) return;
        const ack = await svc.set.end(left, 'user_stopped');
        // RA-31: the server saying it holds no such set, or that the set no longer plays, is the end done.
        const done = ack.ok || ack.code === 'SET_NOT_FOUND' || ack.code === 'SET_NOT_PLAYING';
        if (!done) {
          console.warn('[koko] endOrphan refused', ack.code); // the code only: never the set or the account
          if (ack.code === 'CLIENT_TIMEOUT' || ack.code === 'DISCONNECTED') { toast('play.noEndOffline'); return; }
          // Any other refusal: the server's word (H-03) decides whether a set is still there to end.
          const r = await svc.plan.set(left);
          if (get().orphanSet !== left) return;
          const gone = (r.ok && r.data.status !== 'playing') || (!r.ok && r.status === 404 && r.code === 'NOT_FOUND');
          if (!gone) { toast('play.noEnd'); return; }
        }
        rememberSet(null);
        setS({ orphanSet: null });
        toast('play.endedOther');
      },

      volunteerFit() { dispatch({ type: 'fit_volunteer' }); },

      async answerFit(fit) {
        const e = get().set.end;
        if (!e) return;
        dispatch({ type: 'fit', fit, volunteered: e.volunteered });
        if (fit === 'yes') {
          if (!(await putAnswers())) { toast('end.notSaved'); return; }
          toast(e.noLearn ? 'end.savedMoment' : 'end.savedLearn');
        }
      },

      toggleReason(r) { dispatch({ type: 'reason_toggle', reason: r }); },

      async saveReasons() {
        dispatch({ type: 'reasons_done' });
        if (!(await putAnswers())) { toast('end.notSaved'); return; }
        toast(get().set.end?.noLearn ? 'end.savedMoment' : 'end.savedLearn');
      },

      async skipReasons() {
        dispatch({ type: 'reasons_skip' });
        if (!(await putAnswers())) toast('end.notSaved');
      },

      async retryAnswers() {
        const e = get().set.end;
        if (!e || e.saved !== 'failed') return;
        if (!(await putAnswers())) { toast('end.notSaved'); return; }
        toast(e.noLearn ? 'end.savedMoment' : 'end.savedLearn');
      },

      startAfter() {
        const s = get();
        setS({ boardTaps: s.taps, taps: [], afterMode: true, screen: 'session', sheet: null });
      },

      async saveAfter() {
        const s = get();
        if (!s.afterMode) return;
        dispatch({ type: 'after_saved', taps: s.taps });
        setS({ afterMode: false, taps: s.boardTaps ?? [], boardTaps: null, screen: 'playing' });
        toast((await putAnswers()) ? 'toast.afterSaved' : 'end.notSaved');
      },

      async again() {
        const s = get();
        if (s.set.phase !== 'ended' || !s.set.plan || !s.nextPlan) return;
        const choice = endAgainChoice(s.nextPlan, s.set.plan);
        setS({ screen: 'genesis' });
        if (choice.kind === 'same' && s.set.momentId) await startBuild({ kind: 'repeat', momentId: s.set.momentId });
        else await startBuild({ kind: 'next' });
      },

      newSet() {
        cancelAfter();
        dispatch({ type: 'reset' });
        setS({ screen: 'session', sheet: null });
      },

      async offerShown() {
        const s = get();
        const o = s.set.offer;
        if (!o || o.shown || !s.set.setId) return;
        const ack = await svc.offers.shown(s.set.setId, o.offerId);
        if (ack.ok) dispatch({ type: 'offer_shown', offerId: o.offerId, isLast: ack.isLast });
        else if (ack.code === 'OFFER_EXPIRED') dispatch({ type: 'offer_cleared', offerId: o.offerId }); // RA-19
      },

      async answerOffer(accept) {
        const s = get();
        const o = s.set.offer;
        if (!o || !s.set.setId) return;
        const ack = await svc.offers.answer(s.set.setId, o.offerId, accept);
        if (!ack.ok) { dispatch({ type: 'offer_cleared', offerId: o.offerId }); return; }
        dispatch({ type: 'offer_answered', offerId: o.offerId, accept: ack.accept });
        const start = o.dir === 'slower_rise';
        if (ack.accept) toast(start ? 'offer.toast.startOk' : 'offer.toast.ok');
        else toast(start ? 'offer.toast.startNo' : o.isLast ? 'offer.toast.noLast' : 'offer.toast.no');
      },

      async loadMoments() {
        setS((st) => ({ moments: { ...st.moments, state: 'loading' } }));
        const r = await svc.moments.list();
        if (!r.ok) { setS((st) => ({ moments: { ...st.moments, state: 'error' } })); return; }
        setS({ moments: { state: r.data.items.length ? 'list' : 'empty', items: r.data.items } });
      },

      async openMoment(momentId) {
        setS({ sheet: { kind: 'moment', momentId }, momentDetail: null });
        const r = await svc.moments.get(momentId);
        const sh = get().sheet;
        if (r.ok && sh?.kind === 'moment' && sh.momentId === momentId) setS({ momentDetail: r.data }); // RA-11
      },

      showToast(key, vars) { toast(key, vars); },
      clearToast(id) { if (get().toast?.id === id) setS({ toast: null }); },

      setGrant(grantId) { setS({ grantId }); },

      async giveConsent() {
        if (!reachable()) return 'offline';
        const g = svc.grantConsent ? await svc.grantConsent() : null;
        if (!g) { toast('consent.notSaved'); return 'error'; }
        setS({ grantId: g });
        // The consent was asked for by Health Connect or the strap: go back to where it started and go on.
        const { consentIntent: intent, consentFrom: from } = get();
        if (intent) {
          setS({ consentIntent: null, consentFrom: null, screen: from ?? 'connect' });
          await (intent === 'hc' ? startHc() : startStrap());
        }
        return 'ok';
      },

      async withdrawConsent() {
        const g = get().grantId ?? get().withdrawPending;
        // Readings stop on the phone at once, whatever the network says (prototype A.wdnext, PURGEHR).
        dispatch({ type: 'consent_withdrawn' });
        setS({ grantId: null, bodyState: null, withdrawPending: g, pulse: { state: 'idle', data: null } });
        if (!g) return 'done';
        owe(g); // kept in the encrypted store until the server took it: survives a sign-out, a remote end, a kill
        if (!reachable()) { toast('wd.offlineDone'); return 'pending'; }
        const r = await svc.consent.withdraw(g);
        if (!r.ok) { toast(get().online ? 'wd.retryServer' : 'wd.retryOffline'); owedNow(); return 'pending'; }
        setS({ withdrawPending: null });
        owe(null);
        // An erasure step that failed is owed by the server's sweep; it is never reported as done (spec r15).
        if (r.data.erasure !== 'done') { toast('wd.retryServer'); return 'erasure_pending'; }
        toast('wd.done');
        return 'done';
      },

      async loadLearned() {
        setS((st) => ({ learned: { ...st.learned, state: 'loading' } }));
        const r = await svc.learned.get();
        if (!r.ok) { setS((st) => ({ learned: { ...st.learned, state: 'error' } })); return; }
        setS({ learned: { state: r.data.facets.length ? 'list' : 'empty', facets: r.data.facets, resetAt: r.data.resetAt } });
      },

      async forgetFacet(facetKey) {
        if (!reachable()) { toast('learned.offline'); return; }
        const r = await svc.learned.forget(facetKey);
        if (!r.ok) return;
        setS((st) => {
          const facets = st.learned.facets.filter((f) => f.facetKey !== facetKey);
          return { learned: { ...st.learned, facets, state: facets.length ? 'list' : 'empty' } };
        });
        toast('learned.forgotten');
      },

      async resetLearned() {
        if (!reachable()) { toast('learned.offline'); return; }
        const r = await svc.learned.reset();
        // An erasure request the server did not take is said so, never dropped silently (SEC-378-6).
        if (!r.ok) { toast('lrnreset.failed'); return; }
        setS({ learned: { state: 'empty', facets: [], resetAt: now().toISOString() }, sheet: null });
        toast('lrnreset.done');
      },

      async deleteMoment(momentId, opts) {
        const forget = opts?.forget ?? true;
        const finish = async () => {
          const st = get();
          setS({
            moments: { ...st.moments, items: st.moments.items.filter((m) => m.momentId !== momentId) },
            sheet: st.sheet?.kind === 'moment' && st.sheet.momentId === momentId ? null : st.sheet,
            lastSetMomentId: st.lastSetMomentId === momentId ? null : st.lastSetMomentId,
          });
          // The set playing from this moment stops (prototype A.mdelgo, mdel.stopsSet).
          if (st.set.momentId === momentId) {
            dispatch({ type: 'reset' });
            setS({ taps: [] });
            await svc.player.stop();
          }
        };
        if (!reachable()) {
          setS((st) => ({ pendingDeletes: st.pendingDeletes.concat({ momentId, forget }) }));
          keepPending(); // an erasure request: kept in the encrypted store until it is sent (RA-5)
          await finish();
          toast('mdel.offline');
          return 'queued';
        }
        const r = await svc.moments.remove(momentId, { forget });
        if (!r.ok) return 'failed';
        await finish();
        toast(forget ? 'mdel.doneForgot' : 'mdel.done');
        return 'done';
      },

      async loadDevice() {
        const d = svc.device;
        if (!d) return;
        const prev = get().device;
        const [sp, av, g, strap, ntf, prefs, installed] = await Promise.all([
          safe(d.spotify.status(), { status: 'not_connected' as SpotifyStatus, recentlyDisconnected: false }),
          safe(d.healthConnect.availability(), 'unknown' as HcAvailability),
          safe(d.healthConnect.granted(), 'none' as HcGrant),
          safe(d.strap.current(), null),
          safe(d.notifications.state(), { enabled: false, channelBlocked: false }),
          safe(d.prefs.load(), prev.prefs),
          safe(d.spotify.installed(), null),
        ]);
        const hadAccess = prev.hcGrant === 'all' || prev.hcGrant === 'partial';
        setS((st) => ({
          device: {
            ...st.device, loaded: true, spotify: sp.status, spotifyRecent: sp.recentlyDisconnected, spotifyInstalled: installed,
            hcAvailability: av, hcGrant: g,
            hcLost: g === 'none' ? (st.device.hcLost || hadAccess) : false,
            strap: { ...st.device.strap, name: strap?.name ?? null },
            notif: { ...st.device.notif, enabled: ntf.enabled, channelBlocked: ntf.channelBlocked },
            prefs,
          },
        }));
      },

      spotifyOpen() {
        const d = get().device;
        setDevice({ spotifyFlow: 'idle' });
        setS({ sheet: d.spotifyRecent && d.spotify !== 'connected' ? { kind: 'spreconn' } : { kind: 'spotify' } });
      },

      spotifyReconnect() {
        setDevice({ spotifyFlow: 'idle' });
        setS({ sheet: { kind: 'spotify' } });
      },

      async spotifyGo() {
        const d = svc.device;
        if (!d) return;
        if (!reachable()) return; // the sheet says there is no connection; nothing is sent
        spotifyWait += 1;
        const mine = spotifyWait;
        setDevice({ spotifyFlow: 'waiting' });
        const r = await safe(d.spotify.connect(), 'error' as const);
        if (mine !== spotifyWait) return; // the person left the wait; a late answer is dropped
        if (r === 'connected') {
          setDevice({ spotify: 'connected', spotifyRecent: false, spotifyFlow: 'idle' });
          setS({ sheet: null });
          toast('spotify.ok');
        } else if (r === 'not_listed') {
          setDevice({ spotifyFlow: 'idle' });
          setS({ sheet: { kind: 'spnotlisted' } });
        } else if (r === 'no_premium') {
          setDevice({ spotifyFlow: 'idle' });
          setS({ sheet: { kind: 'nopremium' } });
        } else if (r === 'no_answer') setDevice({ spotifyFlow: 'no_answer' });
        else if (r === 'offline') setDevice({ spotifyFlow: 'idle' });
        else setDevice({ spotifyFlow: 'denied' });
      },

      spotifyCancel() {
        spotifyWait += 1;
        svc.device?.spotify.cancel();
        setDevice({ spotifyFlow: 'idle' });
        setS({ sheet: null });
        toast('spotify.cancelled');
      },

      spotifyNoMusic() {
        spotifyWait += 1;
        setDevice({ spotifyFlow: 'idle' });
        setS({ sheet: null });
      },

      async spotifyDisconnect() {
        const d = svc.device;
        if (!d) return 'failed';
        const r = await safe(d.spotify.disconnect(), 'failed' as const);
        if (r === 'failed') { toast('spoff.failed'); return r; }
        // The music stops now and a set playing from it ends (prototype A.spotoff).
        const st = get().set;
        clearPause();
        if ((st.phase === 'playing' || st.phase === 'ready') && st.setId) await svc.set.end(st.setId, 'user_stopped');
        await svc.player.stop();
        dispatch({ type: 'reset' });
        setDevice({ spotify: 'not_connected', spotifyRecent: true, spotifyFlow: 'idle' });
        setS({ sheet: null });
        toast(r === 'queued' ? 'spoff.queued' : 'spoff.done');
        return r;
      },

      async spotifyOpenApp(uri) { await svc.device?.spotify.open(uri); },

      async spotifyWake() {
        // A pressed connect wakes Spotify and may show its one-time sign-in (MB-478); linked, the set is built and
        // played again. Not installed: its Play listing (the device layer opens it only then). Otherwise it says so.
        // A1: one press at a time; the screen shows it pending.
        if (get().spotifyWaking) return;
        setS({ spotifyWaking: true });
        try {
          const r = svc.player.connect ? await safe(svc.player.connect({ interactive: true }), 'failed' as const) : 'failed';
          if (r === 'connected') { await get().retryBuild(); return; }
          // A3: each answer its own line; the Play listing only after saying Spotify is not on this phone.
          if (r === 'needs_sign_in') { toast('play.wake.signIn'); return; }
          if (r === 'not_installed') { toast('play.wake.notInstalled'); await svc.device?.spotify.open(); return; }
          toast('play.noControl');
        } finally {
          setS({ spotifyWaking: false });
        }
      },

      async hcLink() {
        if (needsConsentFirst('hc')) return;
        await startHc();
      },

      async hcAnswer(decision) {
        const d = svc.device;
        if (!d) return;
        setS({ sheet: null });
        const g = await safe(d.healthConnect.request(decision), 'error' as HcGrant);
        // C3: a request that failed is not a refusal: nothing is counted toward Android's two sheets.
        if (g === 'error') { toast('connect.hc.error'); return; }
        if (g === 'none') setDevice({ hcGrant: 'none', hcDenied: true, hcDenials: get().device.hcDenials + 1 });
        else {
          setDevice({ hcGrant: g, hcDenied: false, hcDenials: 0, hcLost: false });
          if (g === 'all') toast('connect.hc.ok');
        }
      },

      async hcDisconnect() {
        const d = svc.device;
        if (!d) return;
        const ok = await safe(d.healthConnect.disconnect(), false);
        if (!ok) return;
        setDevice({ hcGrant: 'none', hcLost: false, hcDenied: false, hcDenials: 0 });
        setS({ sheet: null });
        toast('hcd.done');
      },

      async strapLink() {
        if (needsConsentFirst('strap')) return;
        await startStrap();
      },

      async strapPicked(decision = 'pick') {
        const d = svc.device;
        if (!d) return;
        setS({ sheet: null });
        setDevice({ strap: { ...get().device.strap, state: 'searching' } });
        const r = await safe(d.strap.associate(decision), 'cancelled' as const);
        if (typeof r === 'object') {
          setDevice({ strap: { name: r.name, state: 'idle' } });
          toast('connect.strap.toast');
        } else setDevice({ strap: { name: get().device.strap.name, state: r === 'unsupported' ? 'unsupported' : 'notFound' } });
      },

      async strapLocationOk() {
        const d = svc.device;
        if (!d) return;
        const ok = await safe(d.strap.requestLocation(), false);
        setS({ sheet: null });
        if (ok) await searchStrap();
      },

      async strapForget() {
        const d = svc.device;
        if (!d) return;
        await safe(d.strap.forget(), undefined);
        setDevice({ strap: { name: null, state: 'idle' } });
        toast('connect.strap.off');
      },

      ntfAsk(after) { setS({ sheet: { kind: 'ntfask', after } }); },

      async ntfGo() {
        const after = afterOf();
        if (svc.device?.systemDialogs === 'illustrated') { setS({ sheet: { kind: 'ntfsys', after } }); return; }
        await get().ntfAnswer(undefined);
      },

      async ntfAnswer(decision) {
        const d = svc.device;
        if (!d) return;
        const after = afterOf();
        const granted = await safe(d.notifications.request(decision), false);
        const st = await safe(d.notifications.state(), { enabled: granted, channelBlocked: false });
        setDevice({ notif: { enabled: st.enabled, channelBlocked: st.channelBlocked, denied: !granted } });
        setS({ sheet: null });
        if (!granted) { toast('notif.denied'); return; }
        if (after === 'bg') { toast('bgi.toastYes'); return; }
        const key = after === 'remind' ? 'reminder' : after === 'req' ? 'notifyRequestDone' : after === 'ready' ? 'notifySetReady' : null;
        if (key) await get().setPrefs({ [key]: true } as Partial<Prefs>);
        if (after === 'remind') toast('notif.reminderOn');
      },

      ntfNo() {
        const after = afterOf();
        setS({ sheet: null });
        if (after === 'bg') toast('bgi.toastYes');
      },

      async notifToggle(kind) {
        const key = kind === 'remind' ? 'reminder' : kind === 'req' ? 'notifyRequestDone' : 'notifySetReady';
        const { prefs, notif } = get().device;
        if (prefs[key]) { await get().setPrefs({ [key]: false } as Partial<Prefs>); return; }
        if (!notif.enabled) { get().ntfAsk(kind); return; }
        if (notif.channelBlocked) { toast('notif.offInSettings'); return; }
        await get().setPrefs({ [key]: true } as Partial<Prefs>);
        if (kind === 'remind') toast('notif.reminderOn');
      },

      async setPrefs(patch) {
        const next = { ...get().device.prefs, ...patch };
        setDevice({ prefs: next });
        await safe(svc.device?.prefs.save(next) ?? Promise.resolve(), undefined);
      },

      async bgToggle() {
        if (get().device.prefs.bgOffers) { await get().setPrefs({ bgOffers: false }); return; }
        setS({ sheet: { kind: 'bgintro' } });
      },

      async bgYes() {
        await get().setPrefs({ bgOffers: true });
        if (get().device.notif.enabled) { setS({ sheet: null }); toast('bgi.toastYes'); return; }
        setS({ sheet: { kind: 'ntfask', after: 'bg' } });
      },

      async bgNo() {
        await get().setPrefs({ bgOffers: false });
        setS({ sheet: null });
        toast('bgi.toastNo');
      },

      async refreshPulse() {
        const api = svc.pulse;
        if (!api) return;
        // The consent is the gate: with no current grant nothing is asked of the server and nothing is kept.
        if (!get().grantId) { setS({ pulse: { state: 'idle', data: null } }); return; }
        setS((st) => ({ pulse: { ...st.pulse, state: 'loading' } }));
        const r = await api.state();
        if (!get().grantId) { setS({ pulse: { state: 'idle', data: null } }); return; }
        if (r.ok) setS({ pulse: { state: 'ready', data: r.data } });
        else setS((st) => ({ pulse: { ...st.pulse, state: 'error' } }));
      },

      async openReceipt(momentId, back) {
        cancelAfter();
        setS({ screen: 'receipt', sheet: null, momentDetail: null, receipt: { momentId, back, state: 'loading' } });
        const r = await svc.moments.get(momentId);
        if (get().receipt.momentId !== momentId) return;
        if (r.ok) setS({ momentDetail: r.data, receipt: { momentId, back, state: 'ready' } });
        else setS({ receipt: { momentId, back, state: r.status === 404 || r.code === 'NOT_FOUND' ? 'gone' : 'error' } });
      },

      openConsent(from) { setS({ consentFrom: from, consentIntent: null, screen: 'consent', sheet: null }); },

      async openNotifSettings() { await safe(svc.device?.notifications.openSettings() ?? Promise.resolve(), undefined); },

      deletePending(clientId) {
        setS((st) => ({ pendingMoments: st.pendingMoments.filter((m) => m.clientId !== clientId), sheet: null }));
        keepPending();
        toast('pm.done');
      },
      // ── lane B: sign-in, account and privacy (accountSlice.ts) ──
      ...createAccountSlice({
        svc, set: setS, get, toast, reachable, now,
        wipeLocal: async () => {
          clearPause();
          dispatch({ type: 'reset' });
          setS({
            taps: [], boardTaps: null, afterMode: false, contextKey: null, nextPlan: null, grantId: null, bodyState: null, tracks: [],
            lastSetMomentId: null, moments: { state: 'idle', items: [] }, momentDetail: null, pendingMoments: [], pendingDeletes: [],
            withdrawPending: null, orphanSet: null, learned: { state: 'idle', facets: [], resetAt: null },
            device: { ...get().device, prefs: defaultPrefs() },
          });
          // An owed withdrawal is not forgotten here: it stays in the encrypted store for its account (SEC-378-2).
          // The on-phone settings and the Spotify disconnect time are the account's (SEC-378-5).
          await safe(svc.device?.clearLocal() ?? Promise.resolve(), undefined);
          await svc.player.stop();
        },
        onSignedIn: async () => {
          const wd = owed();
          if (wd) setS({ withdrawPending: wd, grantId: get().grantId === wd ? null : get().grantId });
          loadPending();
          await get().flushPending();
        },
        closeSession: () => { try { svc.close?.(); } catch { /* already closed */ } },
        forgetAccount: (id) => {
          svc.local?.removeItem(owedKey(id));
          svc.local?.removeItem(pendingKey(id));
          svc.local?.removeItem(setKey(id));
          svc.local?.removeItem(ONB_SEEN_KEY);
        },
      }),
    };
  });
  return store;
}
