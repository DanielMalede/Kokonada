// The v3 app store (zustand, vanilla): navigation, the board, the set, the next-set draft, moments, consent and
// the toasts, driven by injected services so tests run it against a stateful fake server and player. The set
// itself is the pure reducer in setMachine.ts; this file wires the server's answers and the player into it.
// Prototype: the S object and A.* actions (docs/build-plan/prototype.html); digest/state.md, actions.md.
import { createStore, type StoreApi } from 'zustand/vanilla';
import type {
  SetTail, PulseStateV3, BodyState, ContextKey, Features, Fit, Lang, LearnedFacet, MomentDetail, MomentSummary, MomentTrackTitle, MomentTracksFailure, NextPlan, PutAnswersBody, Reason,
  ReportReason, SentenceKey, SetEndReasonPhone, SetEndReasonServer, StyleKey, Tap, ConsentStatusV3Fields,
} from '../../net/wire';
import { tailOf, type SetClient, type PlanApi, type SetSourceWire } from '../../net/setClient';
import type { OfferClient } from '../../net/offerClient';
import type { MomentsApi } from '../../net/momentsApi';
import type { LearnedApi } from '../../net/learnedApi';
import type { PulseClient } from './pulseClient';
import type { PlayerPort, PlayerSound, PlayerState } from '../../app/ports/player';
import { NO_ANSWER } from '../../app/spotifyPlayer';
import { newId } from '../../app/ids';
import { within } from '../../app/within';
import {
  BUILD_CEILING_MS, BUILD_WATCHDOG_MS, OTHER_SET_LOOK_MS, EXT_NOTE_MS, GEN_ASK_AGAIN_MS, AUTO_PLAY_MS, GEN_BUSY_RETRY_MS, OLD_MUSIC_MS, GEN_OFF_GRACE_MS, GEN_REPEAT_MS, GEN_SLOW_MS, GEN_STEP_2_MS,
  LATE_PAUSE_MS, PAUSE_ASK_AGAIN_MS, PAUSE_END_MIN, SET_PLAYING_RETRY_MS,
} from '../../app/params';
import type { StrKey } from '../../i18n/v3/strings';
import type { ConsentClient } from './consentClient';
import { defaultPrefs, SPOTIFY_HOME, type Decision, type DeviceServices, type HcAvailability, type HcGrant, type Prefs, type SpotifyDisconnectResult, type SpotifyStatus } from './deviceServices';
import { addTap, clearTaps, toggleTap, undoTap } from './plate';
import { meanOf } from './pebbleFace';
import { applyConsumed, endAgainChoice, toggleLike, toggleNo, withDir } from './planDraft';
import { lastSetOf } from './boardHeader';
import { initialSetState, isStartOffer, landsLater, setReducer, type BuildFailure, type SetEvent, type SetState } from './setMachine';
import { deletionKey, endKey, exportKey, OWED_LEFT_KEY, owedKey, pendingKey, setHeardKey, setKey, termsKey } from './accountKeys';
import { notifyHealthReadGateChanged } from '../../health/healthReadGate';
import { createJoined } from './joined';
import { phoneZone } from './phoneZone';
import { countSaving, createSaving } from './savingCalls';
import { NO_WITHDRAW_NOTES, readConsentRecord, readWithdrawInfo, watchBodyScreen, writeWithdrawInfo, type ConsentRecord, type WithdrawNotes } from './withdrawNotes';
import { END_OVER, OwedEnds } from './owedEnds';
import { NOTHING_DUE, watchLegal } from './legalVersions';
import { createAccountSlice, EMPTY_ENTRY, NO_EXPORT, type AccountSlice } from './accountSlice';
import { createUpdateSlice, watchVersion, type UpdateSlice, type VersionPort } from './updateSlice';
import type { AccountPort, AppLockPort, DevicePort, OutboxPort } from './accountPort';
import { NO_WORDS, OnPhoneWords, WordsStore, type WordsView } from '../../storage/wordsStore';
import { LockTimer, readAppLock, writeAppLock, type AppLockView, type LockAfter } from './appLockGate';
import type { LiveHr } from './bodyReading';
import { STRAP_LOST_MS } from './healthCards';
import { playNoteOf, type ExtKind, type PlayIssue } from './playNote';
import type { ExitCause, PauseCause } from '../../native';

/** UI-1026: the Health Connect history on its way to the server (health/healthSync.ts ImportState). */
export type HcImport = 'idle' | 'run' | 'part' | 'd30';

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
  /** MB-599: tells with each strap reading whether the strap is still settling (P-03). */
  strapWarming?: (cb: (warming: boolean) => void) => () => void;
  /** MB-600: why the last run of the app ended while a set was playing (N-12); null: it did not, or nobody knows. */
  lastExit?: () => Promise<ExitCause | null>;
  /** The existing grant flow (src/health/consentApi.ts, H-23, owner (c)); resolves to the new grantId or null. */
  grantConsent?: () => Promise<string | null>;
  now?: () => Date;
  // ── lane B: sign-in, account and privacy (accountPort.ts). All optional: a store built without them has no account.
  account?: AccountPort;
  /** The phone's side doors the account screens use: mail, copy, the phone's settings, the share card and the export. */
  phone?: DevicePort;
  appLock?: AppLockPort;
  outbox?: OutboxPort;
  /** UI-820: the version gate (src/app/versionPort.ts); absent, no update screen ever shows. */
  version?: VersionPort;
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
  // ── design round 3 ──
  /** The app came to the front (true) or left the screen (false): the Kokonada lock's trigger. */
  foreground?: (cb: (active: boolean) => void) => () => void;
  /** The phone's own word on its connection: now, then each change; one that never calls back counts as connected (MB-548). */
  connectivity?: (cb: (online: boolean) => void) => () => void;
  /** UI-1159: Android's own flag for a network with a sign-in page; null: the phone cannot tell (and nothing is guessed). */
  captivePortal?: () => Promise<boolean | null>;
  /** Nobody is signed in (MB-441): these services send nothing, so the boot reads nothing and the board is not a place to go. */
  signedOut?: boolean;
  /** The session was already on this phone when the app started: not a first run, so no onboarding. */
  restored?: boolean;
  /** The person signed in a moment ago: where this store starts, and what it says. */
  arrived?: { screen: 'connect' | 'session'; toast: StrKey };
  /** The age check before this sign-in gave 16-17 (MB-776). Handed over in memory only. */
  minor?: boolean;
  /** Stops the health lane and forgets this phone's wearable link: the consent was withdrawn, here or elsewhere. */
  stopHealth?: () => Promise<void>;
  /** MB-557: the health lane's own moments: a source was just linked, or taken away; whether this account linked one here. */
  health?: {
    linked(): Promise<void>; changed(): Promise<void>; isLinked(): boolean;
    /** UI-1026: how far the 30 days of Health Connect are; `holdImport`: a set is being made, so they wait (MB-789). */
    importState?(): HcImport; onImport?(cb: () => void): () => void; holdImport?(on: boolean): void;
  };
  /** MB-629: the Body screen opened (true) or was left (false), for a fresh reading between sets. */
  bodyScreen?: (open: boolean) => void;
  /** N-03 setRecentsHidden: with the Kokonada lock on, the recents picture shows nothing. */
  hideRecents?: (on: boolean) => void;
  /** This phone's own live strap reading (the warm lane). `ageMs`: how old the held one is. Display only. */
  liveHr?: { current(): { bpm: number; ageMs: number; source?: 'health_connect' } | null; subscribe(cb: (bpm: number | null) => void): () => void };
  /** The phone's language tag ("he_IL"), for "like the phone". */
  systemLang?: () => string;
  /** The zone the phone is in now (MB-666); absent: the phone's own (phoneZone.ts). */
  timeZone?: () => string | null;
  /** The same person signed in again after their sign-in expired: start where they were (AC-relogin). */
  returnTo?: ReturnPoint;
};
/**
 * Where a person was when the server refused their sign-in for good (prototype L687, L767; AC-relogin): in memory only, and
 * given back to nobody but the same account. The words are the ones typed and not yet kept, still the on-phone object.
 */
export type ReturnPoint = {
  accountId: string; screen: Screen; taps: Tap[]; contextKey: ContextKey | null; words: OnPhoneWords;
  /** The app lock was open at that moment: the new store does not ask again. */
  unlocked: boolean;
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
  | { kind: 'genres' } | { kind: 'lang' }
  | { kind: 'pick' } | { kind: 'context' } | { kind: 'setplan' } | { kind: 'why' } | { kind: 'upnext' }
  | { kind: 'spotify' } | { kind: 'nopremium' } | { kind: 'spnotlisted' } | { kind: 'spreconn' } | { kind: 'spotoff' }
  | { kind: 'trackfull' } | { kind: 'pmoment'; clientId: string }
  | { kind: 'blepick' } | { kind: 'bleloc' } | { kind: 'hcdisc' } | { kind: 'os' }
  | { kind: 'ntfask'; after: NtfAfter } | { kind: 'ntfsys'; after: NtfAfter } | { kind: 'bgintro' }
  // lane B
  | { kind: 'logout' } | { kind: 'del' } | { kind: 'wdheldel' } | { kind: 'share'; momentId: string }
  | { kind: 'exp' } | { kind: 'expauth'; then: 'export' } | { kind: 'expired' } | { kind: 'stepup'; back: Sheet | null }
  | { kind: 'pwchg' } | { kind: 'emchg' } | { kind: 'glinkacct' } | { kind: 'gunlink' } | { kind: 'nomail' } | { kind: 'notme' } | { kind: 'notme2' } | { kind: 'lost' }
  | { kind: 'remotewd' } | { kind: 'rights' } | { kind: 'support' } | { kind: 'bio'; for: 'exp' | 'unlock' | 'lockon' | 'lockoff' | 'del' }
  | { kind: 'termschg' } | { kind: 'polchg' } | { kind: 'aireport'; sentence: string; momentId: string; sentenceKey: SentenceKey };
export type Toast = { key: StrKey; vars?: Record<string, string | number>; id: number };
export type PendingMoment = { clientId: string; taps: Tap[]; contextKey: ContextKey | null; clientAt?: string; /** The zone the phone was in then (MB-666). */ tz?: string | null; /** It left for the server at least once, and nothing says it did not arrive. */ sent?: true;
  /** Saved while there was no connection. */ offline?: true; /** MB-797: the server refused it for good; it stays here and is not sent again. */ refused?: true };
/** `note` (MB-737): a waiting moment deleted after it left for the server. `momentId` is then its client id, and `note` its clientAt,
 *  until the server says which moment it became. */
export type PendingDelete = { momentId: string; forget: boolean; note?: string };
/** BE-848: a sentence report (H-13) that waits for the line; `notBefore`: the server's 429 asked to wait until then (ms). */
export type PendingReport = { momentId: string; sentenceKey: SentenceKey; reason: ReportReason; lang: Lang; notBefore?: number };
/** BE-848: the server takes 10 reports an hour an account (H-13); no more wait here. */
export const REPORTS_HELD_MAX = 10;
/** BE-876: whether each reportable sentence tells of the heart rate or the strap, as the server decides (models/SentenceReport.js
 *  HEALTH_TELLING). Such a waiting report leaves the queue at the withdrawal's press; the server deletes the ones it holds. */
export const HEALTH_TELLING_SENTENCES: Readonly<Record<SentenceKey, boolean>> = {
  'rcpt.head.auto': false, 'rcpt.head.autoNone': false, 'rcpt.head.bleWarm': true, 'rcpt.head.stay': false, 'rcpt.head.down': false, 'rcpt.head.up': false,
};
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
  /** Spotify's own word: this account plays a chosen song in full (null: it did not say yet). */
  spotifyPremium: boolean | null;
  /** The set plays on another device, not on this phone (MB-597). */
  spotifyElsewhere: boolean;
  /** MB-801: the server said the music service is down for everyone; true until it built a set again or its wait passed. */
  providerDown: boolean;
  hcAvailability: HcAvailability | 'unknown';
  hcGrant: HcGrant | 'unknown';
  /** The person did not allow it in the Health Connect sheet (in this session). */
  hcDenied: boolean;
  /** Times that sheet was answered "no": after two, Android shows nothing more. */
  hcDenials: number;
  /** Access was removed in the phone's settings after it was given. */
  hcLost: boolean;
  strap: { name: string | null; state: 'idle' | 'searching' | 'notFound' | 'unsupported' };
  /** When the strap's last reading came in, in this run of the app (ms); null before one. */
  strapSeenAt: number | null;
  /** The strap is paired but Android's "nearby devices" permission is off: no reading can come. */
  strapBlocked: boolean;
  notif: { enabled: boolean; channelBlocked: boolean; denied: boolean };
  prefs: Prefs;
};
export type PulseView = { state: 'idle' | 'loading' | 'ready' | 'error'; data: PulseStateV3 | null };
export type ReceiptView = { momentId: string | null; back: 'playing' | 'archive'; state: 'idle' | 'loading' | 'ready' | 'gone' | 'error' };
/**
 * BE-722 / MB-487: what played in the open moment, with titles. The server keeps track ids only and asks Spotify when the
 * moment is looked at, so this is memory for the open sheet (or the receipt) and nothing else: never written to the phone,
 * released the moment that sheet closes, and a late answer for a closed one is dropped. `state` is 'loading' until the
 * first page answers; 'failed' carries the closed code in `failure` (the screens render from it alone). `complete: false`
 * is a partial answer: the entries with `title: null` are tracks Spotify did not name this time.
 */
export type MomentTitlesFailure = MomentTracksFailure | 'OFFLINE' | 'SERVER';
export type MomentTitlesView = {
  momentId: string | null;
  state: 'idle' | 'loading' | 'ready' | 'failed';
  tracks: MomentTrackTitle[];
  total: number;
  /** The offset `moreMomentTitles` asks for, or null on the last page. */
  next: number | null;
  /** The next page is on its way (the first page's `state` stays 'ready'). */
  loadingMore: boolean;
  complete: boolean;
  failure: MomentTitlesFailure | null;
  retryAfterSec: number | null;
};
export const NO_MOMENT_TITLES: MomentTitlesView = {
  momentId: null, state: 'idle', tracks: [], total: 0, next: null, loadingMore: false, complete: true, failure: null, retryAfterSec: null,
};
/** The titles of one moment, or the idle view when the store holds another's (or none): `momentTrackTitles(s, id).state`. */
export const momentTrackTitles = (s: Pick<AppState, 'momentTitles'>, momentId: string): MomentTitlesView =>
  (s.momentTitles.momentId === momentId ? s.momentTitles : NO_MOMENT_TITLES);

/** `gone`: the server no longer has this moment (prototype L430). */
export type MomentViewState = 'idle' | 'loading' | 'ready' | 'gone' | 'error';
/** Changing the fit answer from the moment sheet (prototype L1311). */
export type FitEdit = { momentId: string; fit: Fit | null; reasons: Reason[]; saving: boolean };
export type LangChoice = 'sys' | Lang;
/** The playing track's clock at `at` (ms, the store's clock); null when the player does not report it. */
export type PlayClock = { positionMs: number | null; durationMs: number | null; at: number };
export type StartDown = 'no' | 'down' | 'retrying';
export type LearnedView = { state: 'idle' | 'loading' | 'list' | 'empty' | 'error'; facets: LearnedFacet[]; resetAt: string | null };

type CoreState = {
  ready: boolean;
  lang: Lang;
  screen: Screen;
  sheet: Sheet | null;
  onbStep: number;
  firstRun: boolean;
  taps: Tap[];
  /** The mean of the points as they last left the board (undone, cleared, saved): the pebble and the ink keep its colour
   *  (prototype moodNow :376, S.lastMood). The person's, so it goes with wipeLocal. */
  lastMood: Tap | null;
  afterMode: boolean;
  boardTaps: Tap[] | null;
  contextKey: ContextKey | null;
  bodyState: BodyState | null;
  online: boolean;
  serverDown: boolean;
  features: Features;
  grantId: string | null;
  /** The consent this account holds was given under an older wording: nothing is read until it is asked again. */
  consentOutdated: boolean;
  nextPlan: NextPlan | null;
  set: SetState;
  /** `art`: the server's cover URL for the track (BE-717, playlist_ready `tracks[i].art`), null when it sent none. */
  tracks: Array<{ id?: string | null; uri: string; title: string | null; artist: string | null; art: string | null }>;
  player: PlayerState;
  lastSetMomentId: string | null;
  toast: Toast | null;
  moments: MomentsView;
  /** C-4: where the next page of older moments starts (H-05 `next`); null when every moment is here. */
  momentsNext: string | null;
  /** C-4: the read of that page. */
  momentsMore: 'idle' | 'loading' | 'error';
  momentDetail: MomentDetail | null;
  momentTitles: MomentTitlesView;
  pendingMoments: PendingMoment[];
  pendingDeletes: PendingDelete[];
  /** UI-1110: the moments (by id) that were saved here without a connection and went up later. This phone's own note, never sent. */
  offlineSaved: string[];
  /** MB-807: Spotify was disconnected here (when) and the server has not confirmed it yet. */
  spotifyOwed: string | null;
  /** MB-799: what the server last said of the consent record; read it through `bodyConsent`. */
  consentRecord: ConsentRecord;
  /** MB-605: rows the person asked to forget whose request got no answer (the line dropped): sent again, like the deletions. */
  pendingForgets: string[];
  /** BE-848: sentence reports made offline or left unanswered, sent after everything else that is owed. */
  pendingReports: PendingReport[];
  /** RA-3: a set this account left playing (an app kill mid-set) that the server still has playing; it can be ended. */
  orphanSet: string | null;
  /** A1: OPEN SPOTIFY was pressed and Spotify is waking; another press does nothing until it answered. */
  spotifyWaking: boolean;
  /** MB-891: the set whose music did not start because the phone's Spotify needs a sign-in. */
  spotifySignIn: string | null;
  /** A withdrawn grant the server has not confirmed yet: readings stopped on the phone already (DEC-214). */
  withdrawPending: string | null;
  /** L603: the sends of that withdrawal that did not get through, and when the first of them was. */
  withdrawTries: number;
  withdrawSince: string | null;
  /** L603: it waits for a new sign-in (the server refused this one). */
  withdrawNeedsLogin: boolean;
  /** L601: when a withdrawal that had waited finished on the server, readings erased; until a consent is given again. */
  bgNote: string | null;
  learned: LearnedView;
  device: DeviceView;
  pulse: PulseView;
  receipt: ReceiptView;
  /** Where the consent screen came from, and what to do once it is given (Health Connect or the strap). */
  consentFrom: Screen | null;
  consentIntent: 'hc' | 'strap' | null;
  // ── design round 3 ──
  langChoice: LangChoice;
  /** The words typed for the next moment: on this phone only (DEC-215); an object, never a string. */
  ownWords: OnPhoneWords;
  /** The words kept with the moment that is open, and the days they have left. */
  momentWords: WordsView | null;
  momentView: MomentViewState;
  fitEdit: FitEdit | null;
  playClock: PlayClock;
  /** The phone had no room for a moment that has to wait: the points are still on the board. */
  saveBlocked: boolean;
  /** The Kokonada lock (native.md N-04). `locked`: the lock screen is up and nothing but the phone's yes leaves it. */
  appLock: AppLockView;
  locked: boolean;
  /** SP-5: the app is away with the lock on: the root draws a plain cover over everything until it is known whether to lock. */
  covered: boolean;
  /** This phone's strap reading, with the consent only. Read it through bodyReading(); never a mood, a motion or a request. */
  liveHr: LiveHr | null;
  /** UI-1026: the Health Connect history on its way to the server. `part`: it stopped with something left, and goes on at the
   *  next opening. `d30`: it is there, and Health Connect gives 30 days back. */
  hcImport: HcImport;
  coachDone: boolean;
  coachAck: number;
  startDown: StartDown;
  /** UI-1159: which down screen: the server does not answer, or the network has a sign-in page (Android's own flag, never a guess). */
  downKind: 'server' | 'captive';
  /** The build's stage has taken longer than GEN_SLOW_MS; gone when it moves on. */
  genSlow: boolean;
  /** The set is built and waits for the press (genPlay): it became ready behind another app, or after a lost connection. */
  genReady: boolean;
  /** Why the music is not simply playing, as far as this phone saw it (playNote.ts); null: nothing to say. */
  playIssue: PlayIssue | null;
  extKind: ExtKind | null;
  /** The strap is still settling: no offers by heart rate yet (MB-599). */
  bleWarm: boolean;
  /** The last run of the app ended with a set playing: Android stopped it in the background, or it crashed (MB-600). */
  bgKilled: 'system' | 'crash' | null;
  /** UI-1127: Android stopped the background reading during the set that still plays, so no offers came (setService.ts sets and clears it). */
  bgKilledPlaying: boolean;

  boot(): Promise<void>;
  go(screen: Screen): void;
  /** `system`: Android's own back, which also says that a consent was not saved (L988); a button on the screen does not. */
  back(system?: boolean): void;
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
  /** "לנגן" of a set that waits (genReady). */
  genPlay(): void;
  backToBoard(): void;
  saveWithoutMusic(): Promise<void>;
  playLastSet(): Promise<void>;
  saveMoment(): Promise<void>;
  flushPending(): Promise<void>;
  /** BE-848: keeps a sentence report for the line's return; false when REPORTS_HELD_MAX already wait. */
  queueReport(r: PendingReport): boolean;
  editPlan(fn: (p: NextPlan) => NextPlan): Promise<EditResult>;
  steer(dir: -1 | 1): Promise<void>;
  pause(): Promise<void>;
  /** RA-7: lets go of every subscription, the pause timer, the player adapter and the session's socket. */
  dispose(): void;
  resume(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  /** `at`: when it ended, for an end that comes late. */
  endSet(reason: SetEndReasonPhone, at?: string): Promise<void>;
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
  /** `quiet`: the start's own read, which shows neither that it is on its way nor that it failed. */
  loadMoments(quiet?: true): Promise<void>;
  /** C-4: adds the next page of older moments to the list; nothing when there is none or one is being read. */
  loadMoreMoments(): Promise<void>;
  openMoment(momentId: string): Promise<void>;
  /** H-12: asks for the first page of the titles (a retry after 'failed' too). Opening a moment does it by itself. */
  loadMomentTitles(momentId: string): Promise<void>;
  moreMomentTitles(): Promise<void>;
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
  /** Moves the set's music from another device to this phone. */
  playHere(): Promise<void>;
  spotifyOpen(): void;
  spotifyGo(): Promise<void>;
  spotifyCancel(): void;
  spotifyNoMusic(): void;
  spotifyReconnect(): void;
  spotifyDisconnect(): Promise<SpotifyDisconnectOutcome>;
  spotifyOpenApp(uri?: string): Promise<void>;
  /** The door at the end of a list of Spotify's items (UI-1036): the session's playlist when the set has one, else Spotify itself. */
  spotifyOpenDoor(): Promise<void>;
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
  // ── design round 3 ──
  chooseLang(k: LangChoice): void;
  setOwnWords(text: string): void;
  retune(momentId: string): Promise<'ok' | 'no_points' | 'gone'>;
  fitEditOpen(momentId: string): void;
  fitEditPick(fit: Fit): Promise<void>;
  fitEditReason(r: Reason): void;
  fitEditSave(): Promise<void>;
  fitEditClose(): void;
  likeStyle(k: StyleKey): Promise<EditResult>;
  excludeStyle(k: StyleKey): Promise<EditResult>;
  toggleAppLock(): Promise<void>;
  setLockAfter(k: LockAfter): void;
  retrySave(): Promise<void>;
  /** The deletions the server still owes, tried now; says how it went (L809). */
  retryDeletes(): Promise<void>;
  /** Leaves "ואיך עכשיו?" without saving (L1314). */
  cancelAfterMode(): void;
  /** "לכבות" on the reminder's own notification (AC-remoff). */
  reminderOff(): Promise<void>;
  coachNext(): void;
  coachSkip(): void;
  retryStart(): Promise<void>;
  continueWithoutServer(): void;
};
export type SpotifyDisconnectOutcome = 'done' | 'queued' | 'failed';

export type AppState = CoreState & AccountSlice & UpdateSlice;

export type AppStore = StoreApi<AppState>;

const BUILD_FAILURE: Record<string, BuildFailure> = {
  CLIENT_TIMEOUT: 'timeout', TIMEOUT: 'timeout', DISCONNECTED: 'offline',
  NO_PROVIDER: 'no_provider', PROVIDER_DOWN: 'provider_down', SET_ALREADY_PLAYING: 'already_playing',
  PLAN_VERSION_CONFLICT: 'plan_conflict', RATE_LIMITED: 'busy',
  TOKEN_REFRESH_FAILED: 'no_provider', NO_PLAYABLE_PROVIDER: 'no_provider',
};
/** MB-791: the refusals that say the server has no Spotify link it can use: only connecting again helps. */
const LINK_LOST: Record<string, 'expired' | 'not_connected'> = { TOKEN_REFRESH_FAILED: 'expired', NO_PLAYABLE_PROVIDER: 'not_connected', NO_PROVIDER: 'not_connected' };
const spotifyOff = (d: DeviceView): boolean => d.spotify === 'not_connected' || d.spotify === 'revoked' || d.spotify === 'expired';
/** Where "חזרה" leads from each screen (the prototype's back:* targets). "אישי" and the email form are not here: see `back`. */
const PARENT: Partial<Record<Screen, Screen>> = {
  learned: 'music', consent: 'you', about: 'you', archive: 'session', playing: 'session',
  connect: 'session', music: 'you', notif: 'you', body: 'session', receipt: 'archive',
  vault: 'you', doc: 'you', lock: 'you', signin: 'age',
};
/** The pages "אישי" goes back to when it was opened from them (prototype L720 youBack). */
const YOU_FROM: readonly Screen[] = ['session', 'playing', 'body', 'archive', 'receipt'];
/**
 * The gate screens (designer round 2, N1): the splash, onboarding, the age check and its block, the app lock, the remote end
 * of a session, the terms refusal and a pending deletion have no parent. Back never leaves them for the board; Android's
 * back leaves the app from them (PebbleRoot).
 */
export const GATE_SCREENS: readonly Screen[] = ['splash', 'onb', 'age', 'blocked', 'applock', 'remote', 'termsno', 'delpend'];
const NO_PLAYER: PlayerState = { index: -1, playing: false, msToTrackEnd: 0, count: 0 };
const NO_CLOCK: PlayClock = { positionMs: null, durationMs: null, at: 0 };
/** What is left of the song now. The player reports at changes only, so its own `msToTrackEnd` is as old as the last one (MB-761). */
const leftOfSong = (s: Pick<AppState, 'player' | 'playClock'>, nowMs: number): number => {
  const { positionMs, durationMs, at } = s.playClock;
  if (positionMs === null || durationMs === null) return s.player.msToTrackEnd;
  return Math.max(0, durationMs - positionMs - (s.player.playing ? Math.max(0, nowMs - at) : 0));
};
const initialDevice = (): DeviceView => ({
  loaded: false, spotify: 'unknown', spotifyRecent: false, spotifyFlow: 'idle', spotifyInstalled: null, spotifyPremium: null, spotifyElsewhere: false, providerDown: false, hcAvailability: 'unknown', hcGrant: 'unknown',
  hcDenied: false, hcDenials: 0, hcLost: false, strap: { name: null, state: 'idle' }, strapBlocked: false, strapSeenAt: null, notif: { enabled: false, channelBlocked: false, denied: false },
  prefs: defaultPrefs(),
});
const safe = <T,>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);
/** RA-A6: how long the end of a session waits for the player to say it stopped. */
const STOP_WAIT_MS = 2_000;
/** MB-486: how long the playing screen, silent already, waits for the server's answer to an end; a later one still counts. */
export const END_WAIT_MS = 3_000;
/** The network gave no answer at all (an answer that is not our server's JSON is still an answer). */
const unanswered = (r: { ok: boolean; status?: number; malformed?: true }): boolean => !r.ok && r.status === undefined && !r.malformed;
/** The room Android gives the Health Connect sheet: it is not shown a third time. */
const HC_SHEET_LIMIT = 2;
/** MB-817: a press on "connect Health Connect" that got no answer for this long lets the next one through. */
const HC_ASK_MAX_MS = 30_000;

const SERVER_END_REASONS: readonly string[] = ['other_phone', 'session_revoked', 'account_deleted'] satisfies readonly SetEndReasonServer[];
/** S-18 as the contract has it: what else a server might put there does not reach the log (MB-781). */
const REFUSED_CODES: readonly string[] = ['BAD_PAYLOAD', 'UNSUPPORTED_VERSION', 'SET_NOT_FOUND', 'SET_NOT_PLAYING', 'RATE_LIMITED', 'SERVER_ERROR'];
/** MB-797: H-04's refusals of the moment itself; every other answer may be another one the next time. */
/** BE-848: one report per (moment, sentence), as the server keeps it (H-13). */
const sameReport = (a: { momentId: string; sentenceKey: string }, b: { momentId: string; sentenceKey: string }): boolean => a.momentId === b.momentId && a.sentenceKey === b.sentenceKey;
const refusedForGood = (r: { ok: boolean; status?: number }): boolean => !r.ok && (r.status === 400 || r.status === 409);
/** MB-861: the server answered and did not save it. No answer, a 408 and a 5xx leave that open. */
const notSaved = (r: { ok: boolean; status?: number }): boolean => !r.ok && r.status !== undefined && r.status >= 400 && r.status < 500 && r.status !== 408;
/** H-61 leaves no tombstone: a save still under way when its deletion was answered has landed or died by then. */
const LATE_SAVE_MS = 60_000;
const OFFLINE_SAVED_MAX = 200;
/** RA-24: the waits between the offline queue's retries while the socket stays up (each ±25% jitter). */
const FLUSH_RETRY_MS: readonly number[] = [5_000, 15_000, 45_000, 120_000, 300_000];
/** The refusals of S-10 after which that offer cannot be answered. */
const OFFER_OVER: readonly string[] = ['OFFER_EXPIRED', 'OFFER_UNKNOWN', 'FEATURE_OFF', 'SET_NOT_FOUND', 'SET_NOT_PLAYING'];
const failureOf = (code: string | null | undefined): BuildFailure => (code && BUILD_FAILURE[code]) || 'server';

const TITLE_FAILURES: readonly string[] = ['SPOTIFY_NOT_CONNECTED', 'RECONNECT_REQUIRED', 'SPOTIFY_REFUSED', 'SPOTIFY_BUSY', 'SPOTIFY_UNAVAILABLE', 'NOT_FOUND', 'RATE_LIMITED'];
/** H-12's refusal as the screens render it: a closed code, 'OFFLINE' when nothing answered, else 'SERVER'. */
const titlesFailure = (r: { status?: number; code?: string; malformed?: true }): MomentTitlesFailure =>
  (r.code && TITLE_FAILURES.includes(r.code) ? (r.code as MomentTracksFailure) : r.status === undefined && r.code === undefined && !r.malformed ? 'OFFLINE' : 'SERVER');
// The per-account keys (owedKey, pendingKey, setKey) live in ./accountKeys, where the deletion teardown reads their prefixes.
/** The device has shown the onboarding (designer must-fix 11); cleared when the account is deleted. */
export const ONB_SEEN_KEY = 'pebble.onb.seen';
/** MB-840: Android's notification question was answered on this phone: a permission that is off now was refused, not "never asked". */
const NTF_ANSWERED_KEY = 'pebble.ntf.answered';
/**
 * The board's first-run coach was seen on this phone (any value), and whose first run is over: the account's id ('1' with no account, and on
 * a phone from before the id was kept). COACH_SEEN: the coach was skipped or read to its end, and nothing was made yet (RA-4). COACH_LEFT:
 * that person signed out. After either, the start is a first run.
 */
export const COACH_DONE_KEY = 'pebble.coach.done';
const COACH_LEFT = 'left';
const COACH_SEEN = 'seen';
const ANYONE = '1';
/** Whether this account's first run is over, as the phone kept it. */
const pastFirstRun = (local: LocalStore | undefined, accountId: string | null): boolean => {
  const kept = local?.getItem(COACH_DONE_KEY);
  return kept === ANYONE || (!!kept && kept === accountId);
};
/** The person's language choice on this phone: 'sys' | 'he' | 'en'. */
export const LANG_KEY = 'pebble.lang.v1';
/** L916: the server that did not answer at the start is asked again on its own after this. */
const START_RETRY_MS = 60_000;
/** RA-2: the start's missed reads are asked for again after 1, 2, 4, 8, 16 and then 30 minutes. */
const START_RETRY_MAX_MS = 30 * 60_000;
/** After this many, only what the app cannot do without is still asked for; the rest waits for the line to come back. */
const START_RETRY_TRIES = 6;
type StartRead = 'plan' | 'consent' | 'features' | 'spotify' | 'orphan' | 'moments';
const START_NEEDED: readonly StartRead[] = ['plan', 'consent', 'spotify'];
/** No answer, a 5xx, a 408 or a 429: the next answer may be another one. A refusal, or a body that is not ours, will not be. */
const mayPass = (r: { ok: boolean; status?: number; malformed?: true }): boolean => !r.ok && !r.malformed && (r.status === undefined || r.status >= 500 || r.status === 408 || r.status === 429);
/** MB-801: how long "down for everyone" is said when the server named no wait, and the longest one it can name. */
const PROVIDER_DOWN_MS = 5 * 60_000;
const PROVIDER_DOWN_MAX_MS = 60 * 60_000;
/** The dialogs the person must answer with their own button: neither back nor the scrim closes them. */
const MUST_ANSWER: readonly Sheet['kind'][] = ['expired', 'remotewd', 'termschg'];

/** "כמו בטלפון" (L1021): Hebrew on a Hebrew phone (its old tag is iw), else English; with no way to know, Hebrew. */
const langOf = (choice: LangChoice, systemLang: (() => string) | undefined): Lang =>
  choice !== 'sys' ? choice : !systemLang?.() || /^(he|iw)\b|^(he|iw)[_-]/i.test(systemLang()) ? 'he' : 'en';

export function createAppStore(svc: AppServices): AppStore {
  const now = svc.now ?? (() => new Date());
  /** UI-820: stops the version watch (the look at the start and at each return to the front). */
  let unVersion: (() => void) | undefined;
  let unOutbox: (() => void) | undefined;
  let unSent: (() => void) | undefined;
  let unWithdrawal: (() => void) | undefined;
  /** UI-886: stops the watch that raises the changed terms and the policy notice. */
  let unLegal: (() => void) | undefined;
  let unBody: (() => void) | undefined;
  /** What is being saved right now; back waits for it. */
  const saving = createSaving();
  let toastSeq = svc.arrived ? 1 : 0;
  let playingSentFor: string | null = null;
  /** S-04: a pause longer than PAUSE_END_MIN ends the set (pause_timeout). */
  let pauseTimer: ReturnType<typeof setTimeout> | null = null;
  /** The paused set and when its pause began, by the clock: the timer sleeps with the screen off (MB-726). */
  let paused: { id: string; at: number; account: string | null } | null = null;
  /** RA-A1: every end is owed until the server took it, or said that no such set plays. */
  const ends = new OwedEnds(svc.local, () => now().getTime());
  const clearPause = () => { if (paused) ends.settle(paused.account, paused.id); paused = null; if (pauseTimer) { clearTimeout(pauseTimer); pauseTimer = null; } };
  /** RA-17: the build watchdog of the build in progress. */
  let watchdog: ReturnType<typeof setTimeout> | null = null;
  const clearWatchdog = () => { if (watchdog) { clearTimeout(watchdog); watchdog = null; } };
  /** The wait for Spotify's answer the person is in; leaving it makes a late answer stale. */
  let spotifyWait = 0;

  // ── the Kokonada lock ──
  const lockClock = svc.appLock?.elapsedRealtime ? () => svc.appLock!.elapsedRealtime!() : () => Date.now();
  const timer = new LockTimer(lockClock);
  const someone = !svc.account || !!svc.account.session();
  // SP-1: without a session the mark says nothing (the sign-out clears it).
  const lockAtStart = readAppLock(svc.local, someone ? svc.appLock?.flagAtStart ?? null : null);
  const startLocked = lockAtStart.on && !svc.returnTo?.unlocked && someone;
  const markLock = (on: boolean) => { void safe(svc.appLock?.setFlag?.(on) ?? Promise.resolve(), undefined); };
  if (someone && svc.appLock && lockAtStart.on !== (svc.appLock.flagAtStart === true)) markLock(lockAtStart.on);
  /** What is behind the lock screen: every move the app makes while locked lands here, and unlocking shows it. */
  let behind: { screen: Screen; sheet: Sheet | null } = { screen: svc.returnTo?.screen ?? svc.arrived?.screen ?? 'splash', sheet: null };
  if (lockAtStart.on) svc.hideRecents?.(true);
  const savedLang = svc.local?.getItem(LANG_KEY);
  const langChoice: LangChoice = savedLang === 'he' || savedLang === 'en' ? savedLang : 'sys';

  const store = createStore<AppState>()((rawSet, get, api) => {
    /** The state as the person would see it without the lock. */
    const seen = (): AppState => { const s = get(); return s.locked ? { ...s, ...behind } : s; };
    /**
     * Every write of the store goes through here. While locked, a change of screen or sheet waits behind the lock screen
     * (only the phone's own confirmation dialog for the unlock may show), so no action, event or late answer opens the app.
     */
    const setS = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void => {
      applyS(partial);
      releaseClosedTitles();
    };
    /** BE-722: the titles are for the open moment sheet or receipt (behind the lock too) and for nothing else: gone when it is. */
    const titlesOpenFor = (momentId: string): boolean => {
      const s = seen();
      return (s.sheet?.kind === 'moment' && s.sheet.momentId === momentId) || (s.screen === 'receipt' && s.receipt.momentId === momentId);
    };
    const releaseClosedTitles = (): void => {
      const id = get().momentTitles.momentId;
      if (id !== null && !titlesOpenFor(id)) rawSet({ momentTitles: NO_MOMENT_TITLES });
    };
    const applyS = (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void => {
      if (!get().locked) { rawSet(partial); return; }
      const next = { ...(typeof partial === 'function' ? partial(seen()) : partial) };
      if (next.screen !== undefined) {
        if (next.screen !== 'applock') behind = { screen: next.screen, sheet: next.sheet ?? null };
        delete next.screen;
        delete next.sheet;
        if (get().sheet) next.sheet = null;
      } else if (next.sheet !== undefined) {
        const sh = next.sheet;
        if (sh === null) { if (!get().sheet) { behind = { ...behind, sheet: null }; delete next.sheet; } }
        else if (!(sh.kind === 'bio' && sh.for === 'unlock')) { behind = { ...behind, sheet: sh }; delete next.sheet; }
      }
      rawSet(next);
    };
    const lockNow = () => {
      const s = get();
      if (s.locked || !s.appLock.on || (svc.account && !s.session)) return;
      behind = { screen: s.screen === 'applock' ? 'session' : s.screen, sheet: s.sheet };
      rawSet({ locked: true, screen: 'applock', sheet: null });
    };
    const unlockNow = () => {
      if (!get().locked) return;
      const screen = behind.screen === 'splash' || behind.screen === 'applock' ? 'session' : behind.screen;
      rawSet({ locked: false, screen, sheet: behind.sheet });
    };
    /** Writes the lock's setting; a phone that did not keep it keeps the old one, and nothing claims otherwise. */
    const keepLock = (v: AppLockView): boolean => {
      if (!writeAppLock(svc.local, v)) return false;
      rawSet({ appLock: v });
      markLock(v.on);
      svc.hideRecents?.(v.on);
      return true;
    };
    const deviceLockGone = () => {
      const cur = get().appLock;
      if (!cur.on) return;
      const v: AppLockView = { on: false, after: cur.after, gone: true };
      // The contract's word is that the lock is off; a write that failed is tried again at the next start's unlock.
      if (!keepLock(v)) { rawSet({ appLock: v }); markLock(false); svc.hideRecents?.(false); }
      unlockNow();
    };
    const unForeground = svc.foreground?.((active) => {
      const { on, after } = get().appLock;
      const late = active && overdue();
      if (late) void pauseOver();
      away = !active;
      if (!active) { noteHeard(); leftSince = true; }
      if (active ? timer.back(after) : timer.left(after)) lockNow();
      if (active) quietOld();
      letGo();
      const covered = !active && on && !get().locked && (!svc.account || !!get().session);
      if (covered !== get().covered) rawSet({ covered });
      // MB-661: Spotify may have gone on through the set while this app slept.
      if (active && !late && get().set.phase === 'playing') void safe(svc.player.look?.() ?? Promise.resolve(), undefined);
      if (active) hcLetGo?.();
      if (active) void readSources();
      if (active) get().emailCameBack();
      if (active && get().device.spotifyPremium === false) svc.player.askOnDemand?.(); // it may have been bought meanwhile
      if (active) kept()?.prune(); // words past their 30 days go when the app comes back, not only when it starts
    });
    const unLockRemoved = svc.appLock?.onDeviceLockRemoved?.(deviceLockGone);

    // ── the person's own words (DEC-215) ──
    let wordsBox: { id: string; store: WordsStore } | null = null;
    const kept = (): WordsStore | null => {
      const id = get().session?.id ?? null;
      if (!svc.local || !id) return null;
      if (wordsBox?.id !== id) wordsBox = { id, store: WordsStore.open(svc.local, id, () => now().getTime()) };
      return wordsBox.store;
    };
    /** The words of the build in progress: attached to its moment once the server gave it an id. */
    let wordsOf: { reqId: number; words: OnPhoneWords } | null = null;
    const attachWords = (id: string, words: OnPhoneWords) => {
      if (words.isEmpty()) return;
      const ok = kept()?.attach(id, words) ?? false;
      if (ok && get().ownWords === words) rawSet({ ownWords: NO_WORDS }); // not kept: they stay in the field
    };
    const closeWords = () => { wordsOf = null; rawSet({ ownWords: NO_WORDS }); };

    // ── why the music is not simply playing (playNote.ts): only what the player and this phone's strap really told ──
    let sound: PlayerSound = 'ok';
    /** The outside pause that lasted EXT_NOTE_MS. */
    let extSeen = false;
    /** What the phone said stopped the music in that pause, and which pause it is: an answer about an earlier one is dropped. */
    let extCause: PauseCause | null = null;
    let extAt = 0;
    let extTimer: ReturnType<typeof setTimeout> | null = null;
    /** The set the pause timer ended. */
    let longEnd: string | null = null;
    /** The set in which the strap was heard, and whether it has been silent since for STRAP_LOST_MS. */
    let strapSet: string | null = null;
    let strapGone = false;
    let warming = false;
    let strapTimer: ReturnType<typeof setTimeout> | null = null;
    const stopNoteTimers = () => { if (extTimer) clearTimeout(extTimer); if (strapTimer) clearTimeout(strapTimer); extTimer = null; strapTimer = null; };
    let said = '';
    const tellNote = () => {
      const s = get();
      if (!s || disposed) return;
      const heardStrap = strapSet !== null && strapSet === s.set.setId && s.device.strap.name !== null && !s.device.strapBlocked && mayRead();
      const n = playNoteOf({
        phase: s.set.phase, sound, paused: extSeen && !s.player.playing, cause: extCause, longEnd: longEnd !== null && longEnd === s.set.setId,
        strapGone: strapGone && heardStrap,
      });
      // "No offers yet" is said only where offers exist.
      const bleWarm = warming && !strapGone && heardStrap && s.set.phase === 'playing' && s.features.hrOffers;
      const key = `${n.playIssue}/${n.extKind}/${bleWarm}`;
      if (key === (said || 'null/null/false')) return;
      said = key;
      rawSet({ ...n, bleWarm });
    };
    const unWarm = svc.strapWarming?.((v) => { if (v !== warming) { warming = v; tellNote(); } });
    api.subscribe(tellNote);
    const strapHeard = (ageMs: number) => {
      const st = get().set;
      strapGone = false;
      strapSet = st.phase === 'playing' ? st.setId : null;
      if (strapTimer) clearTimeout(strapTimer);
      strapTimer = strapSet === null ? null : setTimeout(() => {
        strapTimer = null;
        const r = svc.liveHr?.current() ?? null;
        if (r && !r.source) { strapHeard(r.ageMs); return; }
        strapGone = true;
        tellNote();
      }, Math.max(1_000, STRAP_LOST_MS - ageMs));
    };

    // ── the live reading: display only, and only with the consent ──
    const mayRead = () => { const s = get(); return !!s.grantId && !s.withdrawPending; };
    const takeLive = () => {
      const r = mayRead() ? svc.liveHr?.current() ?? null : null;
      if (!r) { if (get().liveHr) rawSet({ liveHr: null }); return; }
      const at = now().getTime() - r.ageMs;
      if (r.source) { rawSet({ liveHr: { bpm: r.bpm, at, source: r.source } }); return; }
      strapHeard(r.ageMs); // first: the write below tells the playing notes (tellNote), which read it
      rawSet((st) => ({ liveHr: { bpm: r.bpm, at }, device: { ...st.device, strapSeenAt: at } })); // RA-8: one write per reading
    };
    const unLive = svc.liveHr?.subscribe(takeLive);
    const unImport = svc.health?.onImport?.(() => {
      const hcImport = svc.health?.importState?.() ?? 'idle';
      if (hcImport !== get().hcImport) rawSet({ hcImport });
    });
    /** A set's own requests go before the import's: from the press until it plays, or fails. */
    let making = false;
    const holdImport = (on: boolean) => { if (on !== making) { making = on; svc.health?.holdImport?.(on); } };
    const unMaking = api.subscribe((s) => holdImport(s.set.phase === 'building' || s.set.phase === 'ready'));
    /** MB-896: a set left before it played: a link that the connect button opened for it is let go of. */
    const unLeft = api.subscribe((s, was) => {
      if (s.set.phase === 'idle' && ['building', 'failed', 'ready'].includes(was.set.phase)) svc.player.release?.();
    });
    /** MB-1012: behind another app no link is kept for a set that does not play: one that failed, waits for its press or is being built.
     *  A song on its way owns the link until it is heard or fails, and Spotify's own sign-in, which covers this app, needs it. */
    let loose = false;
    const letGo = () => {
      const { set: st, genReady, spotifyWaking } = get();
      const was = loose;
      loose = away && !spotifyWaking && st.phase !== 'playing' && (st.phase !== 'ready' || genReady);
      if (loose && !was) svc.player.release?.({ now: true });
    };
    const unLetGo = api.subscribe(letGo);
    /** The phone's own word on the two sources, after the way back from its settings. */
    const readSources = async () => {
      const d = svc.device;
      if (!d || !get().device.loaded) return;
      const [g, strap, blocked] = await Promise.all([
        safe(d.healthConnect.granted(), 'none' as HcGrant), safe(d.strap.current(), null), safe(d.strap.blocked?.() ?? Promise.resolve(false), false),
      ]);
      if (disposed) return;
      setS((st) => ({ device: { ...st.device, ...sourcesOf(st.device, g, strap, blocked) } }));
    };
    /** A grant or a paired strap belongs to the phone; this account's sources are the ones it linked here itself. */
    const sourcesOf = (was: DeviceView, g: HcGrant, strap: { name: string } | null, blocked: boolean): Partial<DeviceView> => {
      const mine = svc.health?.isLinked() ?? true;
      const hadAccess = was.hcGrant === 'all' || was.hcGrant === 'partial';
      return {
        hcGrant: mine ? g : 'none', hcLost: g === 'none' ? was.hcLost || hadAccess : false,
        strap: { ...was.strap, name: mine ? strap?.name ?? null : null }, strapBlocked: mine && blocked,
      };
    };

    // ── the server that does not answer at the start ──
    let startTimer: ReturnType<typeof setTimeout> | null = null;
    /** MB-802: a 429 holds every read of the start until the time the server named (a minute when it named none). */
    let holdUntil = 0;
    let holdMs = 0;
    const noteWait = (r?: { status?: number; retryAfterSec?: number }) => {
      if (r?.status !== 429) return;
      const ms = r.retryAfterSec ? r.retryAfterSec * 1000 : START_RETRY_MS;
      if (Date.now() + ms > holdUntil) { holdUntil = Date.now() + ms; holdMs = ms; }
    };
    const holdLeft = () => Math.min(Math.max(0, holdUntil - Date.now()), holdMs); // never longer than was asked, whatever the clock does
    /** Android's own flag for a sign-in page; anything but an answer is "cannot tell". */
    const askPortal = async (): Promise<boolean | null> => {
      try { return (await svc.captivePortal?.()) ?? null; } catch { return null; }
    };
    const clearStart = () => { if (startTimer) { clearTimeout(startTimer); startTimer = null; } };
    const armStart = () => {
      clearStart();
      startTimer = setTimeout(() => { startTimer = null; if (!disposed && get().startDown === 'down') void get().boot(); }, holdLeft() || START_RETRY_MS);
    };
    // ── the build's waits (prototype L972-982): a slow stage, a lost line, a busy server, a set that waits for the press ──
    let slowTimer: ReturnType<typeof setTimeout> | null = null;
    let offTimer: ReturnType<typeof setTimeout> | null = null;
    let busyTimer: ReturnType<typeof setTimeout> | null = null;
    /** The refusals for load of the build in progress. */
    let busyTries = 0;
    /** The app is behind another one: a set that becomes ready then waits for the press. */
    let away = false;
    /** The build made by itself after a lost connection waits for the press too ("והוא יחכה לך"). */
    let waits = false;
    const stopTimer = (t: ReturnType<typeof setTimeout> | null) => { if (t) clearTimeout(t); return null; };
    const armSlow = () => {
      slowTimer = stopTimer(slowTimer);
      if (get().genSlow) setS({ genSlow: false });
      if (get().set.phase === 'building') slowTimer = setTimeout(() => { slowTimer = null; setS({ genSlow: true }); }, GEN_SLOW_MS);
    };
    const armOff = () => {
      offTimer = stopTimer(offTimer);
      const st = get().set;
      if (st.phase !== 'building' || st.reqId === null || reachable()) return;
      const lost = () => { offTimer = null; buildFailed(st.reqId as number, 'offline'); };
      if (!get().online) lost(); else offTimer = setTimeout(lost, GEN_OFF_GRACE_MS);
    };
    let downTimer: ReturnType<typeof setTimeout> | null = null;
    const providerUp = () => { downTimer = stopTimer(downTimer); if (get().device.providerDown) setDevice({ providerDown: false }); };
    const providerDown = (code: string | null, sec: unknown) => {
      if (code !== 'PROVIDER_DOWN') return;
      downTimer = stopTimer(downTimer);
      setDevice({ providerDown: true });
      downTimer = setTimeout(providerUp, typeof sec === 'number' && sec > 0 ? Math.min(sec * 1000, PROVIDER_DOWN_MAX_MS) : PROVIDER_DOWN_MS);
    };
    const armBusy = () => {
      busyTimer = stopTimer(busyTimer);
      const st = get().set;
      if (meetsOther() && myOld()) { armOther(0); return; }
      if (st.phase !== 'failed' || (st.failure !== 'busy' && st.failure !== 'already_playing')) return;
      const source = st.source;
      const wait = GEN_BUSY_RETRY_MS[busyTries];
      if (source && wait !== undefined) busyTimer = setTimeout(() => {
        busyTimer = null;
        if (seen().screen !== 'genesis') return;
        if (meetsOther()) {
          if (!reachable()) return; // asked when the line is back (lookAtOther)
          if (myOld()) { void lookAtOther(); return; }
        }
        busyTries += 1;
        stillHere();
        void startBuild(source);
      }, wait);
    };
    /** MB-1010: a build refused for a set still playing says the busy server's sentence ("we'll try again on our own"), so it is kept. */
    const meetsOther = (): boolean => { const st = get().set; return st.phase === 'failed' && st.failure === 'already_playing' && !!st.source && seen().screen === 'genesis'; };
    /** This phone's own old set is in the way, or may be: its mark stands until the server says that it is over (RA-1). */
    const myOld = () => !!get().orphanSet || !!markedSet();
    /** RA-2: when the person last asked for a set, and whether they left the app since. */
    let pressedAt = 0;
    let leftSince = false;
    const pressed = () => { pressedAt = lockClock(); leftSince = false; };
    /** Before a build that nobody pressed for: a person who is not known to be there still gets a set that waits for a press. */
    const stillHere = () => { if (leftSince || get().locked || lockClock() - pressedAt > AUTO_PLAY_MS) waits = true; };
    /** That set, when this phone knows it: only its state is read, at the busy waits and then every minute; the page stands still. */
    const armOther = (looks: number) => {
      busyTimer = stopTimer(busyTimer);
      busyTimer = setTimeout(() => { busyTimer = null; void lookAtOther(looks + 1); }, Math.max(looks === 0 ? GEN_BUSY_RETRY_MS[0] : OTHER_SET_LOOK_MS, holdLeft()));
    };
    const lookAtOther = async (looks = 1) => {
      if (disposed || !meetsOther() || !reachable()) return; // the line's return looks by itself
      const { reqId } = get().set;
      if (!away && ends.of(accountId()).length) await sendOwedEnds(); // the end the press gave it, which the server refused then
      if (disposed || !meetsOther()) return;
      if (!away) await findOrphan();
      if (disposed || !meetsOther() || get().set.reqId !== reqId || !reachable()) return;
      if (away || myOld()) armOther(looks); else otherOver();
    };
    /** The set in the way is over: the new one is built, for the person still on its page. */
    const otherOver = () => {
      const { source } = get().set;
      if (!source || !meetsOther() || get().orphanSet || !reachable()) return;
      stillHere();
      void startBuild(source);
    };
    /** RA-A3, RA-A5: which connection this is; it moves with every connect and disconnect. */
    let line = 0;
    /** RA-A3: the connection the server took the build in progress on; its result comes to that one only. */
    let buildLine: { reqId: number; line: number; setId: string } | null = null;
    /** MB-770: the last set_start as it was sent. The server answers its repeat from the set it already built (BE-807). */
    let asked: (Parameters<SetClient['start']>[0] & { reqId: number }) | null = null;
    /** Which send that was: the first one's late answer says nothing about its repeat, which has the same reqId. */
    let askedN = 0;
    let repeatTimer: ReturnType<typeof setTimeout> | null = null;
    /** Nothing comes of the last request (a repeat with no result, no music profile yet): the build goes on as a new one. */
    const armAgain = (source: SetSourceWire, ms: number) => {
      repeatTimer = stopTimer(repeatTimer);
      repeatTimer = setTimeout(() => {
        repeatTimer = null;
        if (get().set.phase !== 'building' || seen().screen !== 'genesis' || !reachable()) return;
        asked = null;
        void startBuild(source, true);
      }, ms);
    };
    /** MB-790: 180 s from the press, whatever the server says meanwhile. */
    let ceilingTimer: ReturnType<typeof setTimeout> | null = null;
    /** MB-792: the second step needs both: the server took the build, and the first one was seen for its time. */
    let stepTimer: ReturnType<typeof setTimeout> | null = null;
    let taken = false;
    const stepTwo = () => {
      const st = get().set;
      if (taken && !stepTimer && st.phase === 'building' && st.reqId !== null && st.buildCode === null) dispatch({ type: 'build_progress', reqId: st.reqId, code: 'TAKEN' });
    };
    /** RA-A3: a drop too short to be said lost the connection the result was to come on: the build is asked for again. */
    const buildAfterBlink = () => {
      const { phase, reqId, source } = get().set;
      if (phase !== 'building' || reqId === null || !source || buildLine?.reqId !== reqId || buildLine.line === line) return;
      if (seen().screen !== 'genesis' || !reachable()) return;
      void startBuild(source, true);
    };
    /** The connection is back: the build that lost it is made again, for the person still on its screen. */
    const buildAfterLoss = () => {
      const st = get().set;
      if (st.phase !== 'failed' || st.failure !== 'offline' || !st.source || seen().screen !== 'genesis' || !reachable()) return;
      waits = true;
      void startBuild(st.source);
    };
    const stopBuildTimers = () => { slowTimer = stopTimer(slowTimer); offTimer = stopTimer(offTimer); busyTimer = stopTimer(busyTimer); repeatTimer = stopTimer(repeatTimer); ceilingTimer = stopTimer(ceilingTimer); stepTimer = stopTimer(stepTimer); };
    const dispatch = (e: SetEvent) => {
      const was = get().set;
      setS((s) => ({ set: setReducer(s.set, e) }));
      const st = get().set;
      if (st === was) return;
      if (st.phase !== was.phase || (st.buildCode === null) !== (was.buildCode === null)) armSlow();
      if (st.phase !== was.phase) {
        if (st.phase !== 'building') { repeatTimer = stopTimer(repeatTimer); ceilingTimer = stopTimer(ceilingTimer); stepTimer = stopTimer(stepTimer); }
        armOff();
        armBusy();
        if (st.phase === 'failed') failedAt = lockClock();
        quietOld();
        if (st.phase !== 'ready' && get().genReady) setS({ genReady: false });
        if (st.phase !== 'building') waits = waits && st.phase === 'ready';
        if (st.phase !== 'building' && !(st.phase === 'failed' && (st.failure === 'busy' || st.failure === 'already_playing'))) busyTries = 0;
      }
    };
    const toast = (key: StrKey, vars?: Toast['vars']) => { toastSeq += 1; setS({ toast: { key, vars, id: toastSeq } }); };
    const reachable = () => get().online && !get().serverDown;
    const accountId = (): string | null => get().session?.id ?? null;
    /** The withdrawal this account owes, kept in the encrypted store until the server took it. */
    const owe = (g: string | null) => {
      const id = accountId();
      if (!svc.local || !id) return;
      if (g) svc.local.setItem(owedKey(id), g); else svc.local.removeItem(owedKey(id));
      notifyHealthReadGateChanged(); // SP-9: a reader that is running stops now
    };
    const owed = (): string | null => {
      const id = accountId();
      return svc.local && id ? svc.local.getItem(owedKey(id)) : null;
    };
    /** L601-603: how that withdrawal is going, on the screen and in the account's own key. */
    const noteWithdraw = (p: Partial<WithdrawNotes>) => {
      setS(p);
      const { withdrawTries, withdrawSince, bgNote } = get();
      writeWithdrawInfo(svc.local, accountId(), { withdrawTries, withdrawSince, bgNote, record: get().consentRecord });
    };
    /** One send of the withdrawal: a try that did not get through is counted, whoever made it. */
    const sendWithdraw = async (g: string) => {
      const r = await svc.consent.withdraw(g, get().withdrawSince ?? undefined); // MB-835: the press, as the outbox sends it
      if (!r.ok && !disposed && get().withdrawPending === g && !(r.status === 404 && r.code === 'GRANT_NOT_FOUND')) {
        noteWithdraw({ withdrawTries: get().withdrawTries + 1, withdrawSince: get().withdrawSince ?? now().toISOString(), withdrawNeedsLogin: r.status === 401 });
      }
      return r;
    };
    /** The server holds that grant no more. `waited`: it had been pending. The note claims an erasure only when the server said done. */
    const withdrawSettled = (waited: boolean, erased: boolean) => {
      setS({ withdrawPending: null, consentRecord: erased ? 'withdrawn' : 'unknown' });
      owe(null);
      noteWithdraw({ ...NO_WITHDRAW_NOTES, bgNote: waited && erased ? now().toISOString() : null });
    };
    /** A deletion this account asked for and the phone has not seen finished; no receipt: it waits in the outbox (RA-A11). */
    const heldDeletion = (): { receipt: string | null; since: string; id?: string; tried?: true; tries?: number } | null => {
      const id = accountId();
      try {
        const h = JSON.parse((svc.local && id ? svc.local.getItem(deletionKey(id)) : null) ?? 'null') as { receipt?: unknown; since?: unknown; id?: unknown; tried?: unknown; tries?: unknown } | null;
        if (typeof h?.since !== 'string') return null;
        if (h.receipt === null) return { receipt: null, since: h.since, ...(typeof h.id === 'string' && h.id ? { id: h.id } : {}), ...(h.tried === true ? { tried: true as const } : {}), ...(typeof h.tries === 'number' && h.tries > 0 ? { tries: h.tries } : {}) };
        return typeof h.receipt === 'string' && h.receipt ? { receipt: h.receipt, since: h.since } : null;
      } catch { return null; }
    };
    /** RA-3: remembers (or forgets) the set this account has playing. */
    const rememberSet = (setId: string | null) => {
      const id = accountId();
      if (!svc.local || !id) return;
      if (setId) svc.local.setItem(setKey(id), setId); else { svc.local.removeItem(setKey(id)); svc.local.removeItem(setHeardKey(id)); }
    };
    /** MB-1020: kept while the set plays: after a kill it is the only word on when it ended (S-07 `at`). */
    const noteHeard = () => {
      const id = accountId();
      const st = get().set;
      if (!svc.local || !id || paused || st.phase !== 'playing' || !st.setId) return;
      svc.local.setItem(setHeardKey(id), JSON.stringify({ setId: st.setId, at: now().toISOString(), songs: get().tracks.map((t) => t.uri) }));
    };
    const heardOf = (setId: string): { at?: string; songs: string[] } => {
      const id = accountId();
      try {
        const h = JSON.parse((id && svc.local?.getItem(setHeardKey(id))) || 'null') as { setId?: unknown; at?: unknown; songs?: unknown } | null;
        if (h?.setId !== setId || typeof h.at !== 'string') return { songs: [] };
        return { at: h.at, songs: Array.isArray(h.songs) ? h.songs.filter((u): u is string => typeof u === 'string') : [] };
      } catch { return { songs: [] }; }
    };
    /** RA-6: the songs of the old set that a press ended. Its music gives way to the new set's; when that one fails, it is paused. Music
     *  the person put on is never paused: only soon after the press and the failure, and not once they left the page (a decision: back on
     *  the board the old music goes on, and they can pause it themselves). */
    let oldSongs: string[] | null = null;
    /** The old set the last press gave up, whenever the server takes its end (RA-13). */
    let givesWay: string | null = null;
    let failedAt = 0;
    /** Counts the times that music was let go of: a request from before the last one is not wanted any more (RA-14). */
    let drops = 0;
    const onItsWay = () => ['building', 'ready', 'failed'].includes(get().set.phase);
    const soon = () => lockClock() - failedAt <= OLD_MUSIC_MS && lockClock() - pressedAt <= AUTO_PLAY_MS + OLD_MUSIC_MS;
    const gaveWay = (setId: string, songs: string[]) => {
      if (setId !== givesWay) return;
      givesWay = null;
      if (songs.length && onItsWay()) oldSongs = songs;
    };
    const quietOld = () => {
      if (!onItsWay()) { oldSongs = null; givesWay = null; drops += 1; }
      if (!oldSongs || get().set.phase !== 'failed' || away) return;
      const songs = oldSongs;
      oldSongs = null;
      if (!soon()) return;
      const asOf = drops;
      const still = () => asOf === drops && !disposed && !away && get().set.phase === 'failed' && soon();
      // Left while the link opened: the return, or the next failure, asks again by the same rules.
      void safe(svc.player.quiet?.(songs, still) ?? Promise.resolve(true), true).then((asked) => { if (!asked && asOf === drops && !oldSongs) oldSongs = songs; });
    };
    /** MB-1020: this phone's own old set is ended as any set is: owed with its time until the server took it. */
    const endOld = async (setId: string) => {
      const { at } = heardOf(setId);
      givesWay = setId;
      ends.add(accountId(), { setId, reason: 'user_stopped', ...(at ? { at } : {}) });
      if (sendingEnds) await sendingEnds; // that pass began without this end
      await sendOwedEnds();
    };
    /** RA-3: a set left playing before this store: the server's word (H-03) decides whether there is one to end. */
    const markedSet = (): string | null => {
      const id = accountId();
      return svc.local && id ? svc.local.getItem(setKey(id)) : null;
    };
    const findOrphan = async () => {
      const left = markedSet();
      const cur = get().set;
      missed.delete('orphan');
      if (!left || (left === cur.setId && (cur.phase === 'ready' || cur.phase === 'playing'))) return; // the set of this store
      const r = await svc.plan.set(left);
      if (disposed || markedSet() !== left) return;
      // Its end waits for a press: H-03 does not say when it began, and this phone's own clock may have jumped (RA-7).
      if (r.ok && r.data.status === 'playing') setS({ orphanSet: left });
      else if (r.ok || r.status === 404) { rememberSet(null); if (r.ok) endExpired(left); if (get().orphanSet === left) setS({ orphanSet: null }); }
      else if (mayPass(r)) { missed.add('orphan'); noteWait(r); }
    };
    /** MB-600: this account left a set playing, and Android says how that run ended. The person's own close says nothing. */
    const tellCut = async () => {
      const left = markedSet();
      if (!svc.lastExit || !left || get().set.phase !== 'idle') return;
      if (ends.of(accountId()).some((e) => e.setId === left)) return; // MB-709: that set was over before the app was
      const why = await safe(svc.lastExit(), null);
      if (!disposed && (why === 'system' || why === 'crash') && get().set.phase === 'idle') setS({ bgKilled: why });
    };
    /** What this start asked the server and got no answer to (P3): asked again when the server answers. */
    const missed = new Set<StartRead>();
    let redoTries = 0;
    /** What is still asked for on a timer: all of it at first, then only what is needed. */
    const stillAsks = () => [...missed].some((k) => redoTries < START_RETRY_TRIES || START_NEEDED.includes(k));
    let redoing = false;
    let redoTimer: ReturnType<typeof setTimeout> | null = null;
    const stopRedo = () => { if (redoTimer) clearTimeout(redoTimer); redoTimer = null; };
    /** MB-799: without the `record` field, "no current grant" is a withdrawal only when this phone saw the consent before it. */
    const recordOf = (d: ConsentStatusV3Fields): ConsentRecord => {
      if (d.grantId || d.staleVersion === true) return 'granted';
      if (d.record === 'none' || d.record === 'withdrawn') return d.record;
      const held = get().consentRecord;
      return held === 'granted' || held === 'withdrawn' ? 'withdrawn' : 'unknown';
    };
    /** The server's word on the consent, as the phone holds it. An owed withdrawal (SEC-378-2) stays withdrawn here. */
    const consentOf = (r: Awaited<ReturnType<ConsentClient['status']>>, wd: string | null): Pick<AppState, 'grantId' | 'consentOutdated' | 'consentRecord'> => {
      if (!r.ok) {
        missed.add('consent');
        noteWait(r);
        const held = get().grantId;
        return { grantId: held === wd ? null : held, consentOutdated: get().consentOutdated, consentRecord: get().consentRecord };
      }
      missed.delete('consent');
      const current = r.data.grantId ?? null;
      return { grantId: wd && current === wd ? null : current, consentOutdated: r.data.staleVersion === true && current === null && !wd, consentRecord: recordOf(r.data) };
    };
    /** RA-A2: moved by every consent given or withdrawn here, so an answer asked for before it is known to be older. */
    let consentMoves = 0;
    /** Withdrawals only: a consent given again after one is a new consent, never the answer of the one before. */
    let withdrawals = 0;
    const givingOnce = createJoined<Awaited<ReturnType<AppState['giveConsent']>>>();
    const withdrawingOnce = createJoined<Awaited<ReturnType<AppState['withdrawConsent']>>>();
    const askingOnce = createJoined<void>();
    const zone = () => (svc.timeZone ?? phoneZone)();
    /** MB-665: a moment without what a withdrawal erases: where its heart rate came from, and the trail's rows about the body. */
    const noHr = <M extends MomentSummary>(m: M): M => ({
      ...m, hrSource: null, hrUsed: false, ...('trail' in m ? { trail: (m as unknown as MomentDetail).trail.filter((r) => r.src === 'user') } : {}),
    });
    const clearHr = () => setS((st) => ({
      moments: { ...st.moments, items: st.moments.items.map(noHr) }, momentDetail: st.momentDetail ? noHr(st.momentDetail) : null,
    }));
    /** An answer asked for before a withdrawal, or while one is still owed, may carry what it erases. */
    const hrGate = () => {
      const asked = consentMoves;
      return <M extends MomentSummary>(m: M): M => (get().withdrawPending || asked !== consentMoves ? noHr(m) : m);
    };
    const redoConsent = async () => {
      const { grantId, withdrawPending } = get();
      const r = await svc.consent.status();
      // A consent given or withdrawn while the answer was out is newer than the answer.
      if (disposed || get().grantId !== grantId || get().withdrawPending !== withdrawPending) return;
      setS(consentOf(r, withdrawPending));
      dropWithoutGrant();
      noteWithdraw({});
      takeLive();
      if (get().grantId) void safe(svc.health?.changed() ?? Promise.resolve(), undefined);
    };
    const redoFeatures = async () => {
      missed.delete('features');
      let unread = false;
      const features = await svc.offers.features((r) => { unread = true; if (mayPass(r)) missed.add('features'); noteWait(r); });
      if (!disposed && !unread) setS({ features });
    };
    const redoStart = async (byTimer = false) => {
      if (!byTimer) redoTries = 0; // the line came back: everything has its tries again
      if (redoing || disposed || !stillAsks() || !reachable() || (svc.account && !get().session)) return;
      stopRedo();
      if (holdLeft()) { armRedo(); return; }
      if (byTimer) redoTries += 1;
      const asks = (k: StartRead) => missed.has(k) && (redoTries <= START_RETRY_TRIES || START_NEEDED.includes(k));
      redoing = true;
      try {
        await Promise.all([
          asks('plan') ? reloadPlan() : null,
          asks('consent') ? redoConsent() : null, asks('features') ? redoFeatures() : null,
          asks('spotify') ? get().loadDevice() : null, asks('orphan') ? findOrphan() : null,
          asks('moments') ? get().loadMoments(true) : null,
        ]);
      } finally { redoing = false; }
      if (!missed.size) redoTries = 0;
      armRedo();
    };
    const armRedo = () => {
      if (redoing || redoTimer || disposed || !stillAsks() || !reachable()) return; // while it asks, it arms itself at its end
      const grown = Math.min(START_RETRY_MS * 2 ** redoTries, START_RETRY_MAX_MS);
      // What the server asked for comes first; after that it is only ever later.
      redoTimer = setTimeout(() => { redoTimer = null; void redoStart(true); }, redoTries ? Math.max(holdLeft(), grown) : holdLeft() || grown);
    };
    const sendEnd = async (setId: string, reason: SetEndReasonPhone, at?: string): Promise<Awaited<ReturnType<SetClient['end']>>> => {
      const id = accountId();
      // MB-707: kept with its time, and sent with it only when it comes late: at once, the server's own clock is better.
      ends.add(id, { setId, reason, at: at ?? now().toISOString() });
      const ack = await svc.set.end(setId, reason, at);
      if (ack.ok || END_OVER.includes(ack.code)) ends.settle(id, setId);
      return ack;
    };
    let sendingEnds: Promise<void> | null = null;
    /** Sends what is owed again, one pass at a time: on `connected`, and before a build, which the set still playing would refuse. */
    const sendOwedEnds = (): Promise<void> => {
      if (sendingEnds) return sendingEnds;
      sendingEnds = (async () => {
        const id = accountId();
        for (const { setId, reason, at } of ends.of(id)) {
          if (paused?.id === setId) continue; // the set of this store: pauseOver ends it, its screen with it
          const ack = await sendEnd(setId, reason, at);
          if (disposed || accountId() !== id) return;
          if (!ack.ok && !END_OVER.includes(ack.code)) continue; // still owed
          gaveWay(setId, heardOf(setId).songs); // before its mark goes, and its songs with it
          if (markedSet() === setId) rememberSet(null);
          if (get().orphanSet === setId) setS({ orphanSet: null });
          if (ack.ok && ack.fitAsk) dispatch({ type: 'fit_due', setId });
        }
      })().finally(() => { sendingEnds = null; });
      return sendingEnds;
    };
    /** BE-809: H-03 says a set this phone never ended does not play. If it only expired there, its moment is still open and
     * teaches nothing until an end comes; a set that did end answers the same again. The phone knows no time for it. */
    const endExpired = (setId: string) => {
      ends.add(accountId(), { setId, reason: 'user_stopped' });
      void sendOwedEnds();
    };
    /** RA-20, RA-21: a set the phone left (or gave up on) that the server may hold as playing is ended there, best
     * effort; its mark is cleared only once the server took the end, so findOrphan can still offer it otherwise. */
    const endLeftSet = async (setId: string, before: string | null = null) => {
      // The server may have taken its set_playing and consumed the draft (S-01's planVersion and one-shots): the next
      // build must send the current version, so the draft is read again.
      await reloadPlan();
      const ack = await sendEnd(setId, 'user_stopped');
      if (!ack.ok) return;
      if (markedSet() === setId) rememberSet(before);
    };
    /** MB-780: deletions by client id the server took before the save they undo was known to be over: each is sent once more. */
    let lateDeletes: Array<{ clientId: string; due: number }> = [];
    /** MB-822: a Spotify disconnect being sent now: on the phone until it is answered, so an app that closes meanwhile still owes it. */
    let unlinking: { who: string | null; pressed: string } | null = null;
    /** The account whose keys this store last read, for what goes with its sign-out. */
    let heldFor: string | null = null;
    /** RA-5: writes this account's offline queue to the encrypted store (removes it when empty). */
    const keepPending = (): boolean => {
      const id = accountId();
      if (!svc.local || !id) return true;
      const { pendingMoments, pendingDeletes, pendingForgets, offlineSaved, pendingReports } = get();
      const spotifyOwed = get().spotifyOwed ?? (unlinking?.who === id ? unlinking.pressed : null);
      if (!pendingMoments.length && !pendingDeletes.length && !pendingForgets.length && !offlineSaved.length && !lateDeletes.length && !spotifyOwed && !pendingReports.length) { svc.local.removeItem(pendingKey(id)); return true; }
      return svc.local.setItem(pendingKey(id), JSON.stringify({
        moments: pendingMoments, deletes: pendingDeletes, forgets: pendingForgets,
        ...(lateDeletes.length ? { lateDeletes } : {}), ...(offlineSaved.length ? { offlineSaved } : {}), ...(spotifyOwed ? { spotifyOwed } : {}),
        ...(pendingReports.length ? { reports: pendingReports } : {}),
      }));
    };
    /** BE-876, MB-845: a heart-rate trace waiting here goes with the consent, wherever the withdrawal was made. */
    const dropHealthReports = () => {
      if (!get().pendingReports.some((x) => HEALTH_TELLING_SENTENCES[x.sentenceKey])) return;
      setS((st) => ({ pendingReports: st.pendingReports.filter((x) => !HEALTH_TELLING_SENTENCES[x.sentenceKey]) }));
      keepPending();
    };
    /** The same once the consent is known to be withdrawn, or never given; a consent not read yet decides nothing. */
    const dropWithoutGrant = () => { if (!get().grantId && ['withdrawn', 'none'].includes(get().consentRecord)) dropHealthReports(); };
    /** RA-5: this account's offline queue from the encrypted store, merged with what the store holds. */
    const loadPending = () => {
      const id = accountId();
      heldFor = id;
      const raw = svc.local && id ? svc.local.getItem(pendingKey(id)) : null;
      if (!raw) return;
      try {
        const q = JSON.parse(raw) as { moments?: PendingMoment[]; deletes?: PendingDelete[]; forgets?: string[]; lateDeletes?: typeof lateDeletes; offlineSaved?: string[]; spotifyOwed?: string; reports?: PendingReport[] };
        if (typeof q.spotifyOwed === 'string') {
          setS({ spotifyOwed: q.spotifyOwed });
          setDevice({ spotify: 'not_connected', spotifyRecent: true }); // whatever the server still says
        }
        lateDeletes = lateDeletes.concat((q.lateDeletes ?? []).filter((a) => !lateDeletes.some((x) => x.clientId === a.clientId)));
        setS((st) => ({
          offlineSaved: (q.offlineSaved ?? []).filter((k) => !st.offlineSaved.includes(k)).concat(st.offlineSaved),
          pendingForgets: st.pendingForgets.concat((q.forgets ?? []).filter((k) => !st.pendingForgets.includes(k))),
          pendingMoments: st.pendingMoments.concat((q.moments ?? []).filter((m) => !st.pendingMoments.some((x) => x.clientId === m.clientId))),
          pendingDeletes: st.pendingDeletes.concat((q.deletes ?? []).filter((d) => !st.pendingDeletes.some((x) => x.momentId === d.momentId))),
          pendingReports: st.pendingReports.concat((q.reports ?? []).filter((r) => !st.pendingReports.some((x) => sameReport(x, r)))).slice(0, REPORTS_HELD_MAX),
        }));
        dropWithoutGrant();
      } catch { /* unreadable: kept as it is, never sent half */ }
    };
    /** UI-1110, MB-799: the marks of the moments saved offline, and what was known of the consent, go with the sign-out; what is
     *  owed stays for its account. */
    const forgetMarks = () => {
      const id = heldFor;
      heldFor = null;
      lateDeletes = [];
      if (!svc.local || !id) return;
      try {
        const q = JSON.parse(svc.local.getItem(pendingKey(id)) ?? 'null') as Record<string, unknown[] | undefined> | null;
        if (q?.offlineSaved || q?.reports) {
          delete q.offlineSaved;
          delete q.reports; // BE-848: a sentence report goes with the sign-out
          if (Object.values(q).some((v) => v?.length)) svc.local.setItem(pendingKey(id), JSON.stringify(q)); else svc.local.removeItem(pendingKey(id));
        }
      } catch { /* unreadable: nothing of it is shown either */ }
      if (readConsentRecord(svc.local, id) !== 'unknown') writeWithdrawInfo(svc.local, id, readWithdrawInfo(svc.local, id));
    };
    /** The server's id of each moment that went up in this session, by client id: its delete dialog may still be open (MB-820). */
    const arrived = new Map<string, string>();
    /** RA-1: the moments that reached the server in this run: an archive read as empty before one of them is not empty now. */
    let made = 0;
    const madeOne = () => {
      made += 1;
      const { moments, screen } = get();
      if (moments.items.length || (moments.state !== 'empty' && moments.state !== 'list')) return;
      setS({ moments: { state: 'idle', items: [] } });
      if (screen === 'archive') void get().loadMoments(); // it reads as it opens only, and it is open
    };
    /** A waiting moment is on the server now: it leaves the queue, and one saved offline is remembered as such. */
    const wentUp = (item: PendingMoment, momentId: string) => {
      arrived.set(item.clientId, momentId);
      setS((st) => ({
        pendingMoments: st.pendingMoments.filter((x) => x.clientId !== item.clientId),
        ...(item.offline ? { offlineSaved: st.offlineSaved.filter((k) => k !== momentId).concat(momentId).slice(-OFFLINE_SAVED_MAX) } : {}),
      }));
      keepPending();
      madeOne();
    };
    const markItem = (clientId: string, patch: Partial<PendingMoment>) => {
      setS((st) => ({ pendingMoments: st.pendingMoments.map((m) => (m.clientId === clientId ? { ...m, ...patch } : m)) }));
      keepPending();
    };
    /** That moment is gone, so is its mark. */
    const unmark = (momentId: string) => {
      if (!get().offlineSaved.includes(momentId)) return;
      setS((st) => ({ offlineSaved: st.offlineSaved.filter((k) => k !== momentId) }));
      keepPending();
    };
    /**
     * RA-6 (socket.md rule 1): after a reconnect, the live set is read again before anything is sent for it. RA-A1: then
     * (`back`) the server is told where the phone is: a boundary only when it missed one, and the playback state, which
     * it cannot be asked for. Both say what is, so a repeat changes nothing.
     */
    const resyncSet = async (back = false) => {
      if (overdue() && (await pauseOver()) !== 'plays') return; // the line can come back before the app does
      const st = get().set;
      if ((st.phase !== 'playing' && st.phase !== 'ready') || !st.setId) return;
      const r = await svc.plan.set(st.setId);
      if (get().set.setId !== st.setId) return;
      // RA-22: H-03's typed 404 is the server saying it holds no such set: it is over, as 'ended' is. A 404 without
      // the code (an unmounted route, a proxy) proves nothing and changes nothing.
      const gone = !r.ok && r.status === 404 && r.code === 'NOT_FOUND';
      if (!r.ok && !gone) return;
      // A set still waiting for its press that the server no longer holds was not played: the build has to be made again.
      if (gone && get().genReady) { dispatch({ type: 'play_failed', setId: st.setId, failure: 'server' }); return; }
      if (gone || (r.ok && r.data.status === 'ended')) {
        rememberSet(null);
        clearPause();
        dispatch({ type: 'ended', fitAsk: false });
        if (!gone) endExpired(st.setId);
        await within(stopMusic(), STOP_WAIT_MS, () => undefined); // the reconnect waits for this before it says the server is back (MB-850)
        return;
      }
      if (r.ok && r.data.status === 'playing') await takeTail(st.setId, tailOf(r.data.tail)); // S-20 missed while the line was down
      const cur = get().set;
      if (cur.setId !== st.setId) return;
      if (!back || !r.ok || r.data.status !== 'playing' || cur.phase !== 'playing' || endingAt) return;
      const there = r.data.trackIndex;
      // MB-661: a boundary already on its way (the player told it first) is not sent twice.
      if (there !== null && there !== cur.trackIndex && crossing !== cur.trackIndex) void svc.set.boundary(st.setId, cur.trackIndex, cur.trackIndex < there ? 'previous' : 'natural', get().tracks[cur.trackIndex]?.id);
      svc.set.playback(st.setId, !paused ? 'playing' : extPaused ? 'ext_paused' : 'paused', now().toISOString());
    };

    /** RA-A13: waiting moments the person deleted; one of them may be on its way to the server at that moment. */
    const takenBack = new Set<string>();
    /** The notes being sent now, by client id. */
    const onTheWay = new Set<string>();
    const sendNote = async (item: PendingMoment) => {
      onTheWay.add(item.clientId);
      try { return await svc.moments.saveNote(item); } finally { onTheWay.delete(item.clientId); }
    };
    /** The server saved a moment that was deleted here while it was being sent: it is deleted there too. The deletion is owed,
     *  by the server's id, before it is sent (MB-737). Only while the account it belongs to is still here. */
    const unsave = async (clientId: string, momentId: string) => {
      const who = accountId();
      erased.add(momentId);
      setS((st) => ({ pendingDeletes: st.pendingDeletes.filter((d) => d.momentId !== clientId && d.momentId !== momentId).concat({ momentId, forget: true }) }));
      keepPending();
      const r = await svc.moments.remove(momentId, { forget: true });
      if (disposed || accountId() !== who) return; // still owed on the phone, for its own account
      if (!r.ok) { owedNow(); return; }
      setS((st) => ({ pendingDeletes: st.pendingDeletes.filter((d) => d.momentId !== momentId) }));
      keepPending();
    };
    /** MB-820: the waiting moment whose deletion was confirmed is no longer waiting: it went up meanwhile. It is deleted at the server, by its
     *  id there or by its client id (H-61), owed on the phone first; what is said is what happened. */
    const deleteArrived = async (clientId: string) => {
      const who = accountId();
      const momentId = arrived.get(clientId) ?? clientId;
      const owedNote: PendingDelete = arrived.has(clientId) ? { momentId, forget: true } : { momentId, forget: true, note: now().toISOString() };
      erased.add(momentId);
      kept()?.remove(momentId);
      setS((st) => ({
        pendingDeletes: st.pendingDeletes.filter((d) => d.momentId !== momentId).concat(owedNote),
        pendingReports: st.pendingReports.filter((x) => x.momentId !== momentId),
        offlineSaved: st.offlineSaved.filter((k) => k !== momentId),
        moments: { ...st.moments, items: st.moments.items.filter((m) => m.momentId !== momentId) },
      }));
      keepPending();
      await get().flushPending();
      if (disposed || accountId() !== who) return;
      toast(!get().pendingDeletes.some((d) => d.momentId === momentId) ? 'mdel.doneForgot' : reachable() ? 'mdel.notYet' : 'mdel.offline');
    };
    /** MB-807: moved by every link made or taken away here, so a status asked for before it is known to be older. */
    let spotifyMoves = 0;
    let settlingSpotify: Promise<SpotifyDisconnectResult> | null = null;
    /** MB-811: the last owed disconnect ended with a newer link kept, so nobody is told Spotify was disconnected. */
    let spotifyKept = false;
    /** Sends the owed disconnect with how long ago it was pressed, one at a time; 'done' once the server holds no such link, 'superseded'
     *  when a link another phone made after the press stands: the phone then shows what the server says of it. */
    const settleSpotify = (): Promise<SpotifyDisconnectResult> => {
      if (settlingSpotify) return settlingSpotify;
      const d = svc.device;
      const owed = get().spotifyOwed;
      if (!owed || !d) return Promise.resolve('done');
      const who = accountId();
      settlingSpotify = (async () => {
        const r = await safe<SpotifyDisconnectResult>(d.spotify.disconnect(Math.max(0, now().getTime() - Date.parse(owed))), 'failed');
        if (disposed || accountId() !== who) return 'failed'; // still owed on the phone, for its own account
        if (r === 'superseded') {
          // Unreadable, it is "connected": the server has just said that a link stands.
          const sp = await safe(d.spotify.status(), { status: 'connected' as const, recentlyDisconnected: false });
          if (disposed || accountId() !== who) return 'failed';
          spotifyKept = true;
          spotifyMoves += 1;
          setS((st) => ({ spotifyOwed: null, device: { ...st.device, spotify: sp.status, spotifyRecent: sp.recentlyDisconnected } }));
          keepPending();
        }
        if (r === 'done') { spotifyMoves += 1; setS({ spotifyOwed: null }); keepPending(); }
        return r;
      })().finally(() => { settlingSpotify = null; });
      return settlingSpotify;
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
      // RA-A10: a sign-out does not wait for a slow pass. What is left of the pass stops with the session it began in:
      // nothing of that account is sent, and nothing kept is rewritten, under the next one.
      const who = accountId();
      const over = () => disposed || accountId() !== who; // disposed: the next store holds the queue now
      // Pending moments upload only after a pending withdrawal was answered (H-25, spec r20).
      const g = get().withdrawPending;
      const settled = !g || await settleWithdrawal(g);
      if (over()) return;
      // MB-807: next, and not held by a withdrawal the server refused.
      if (get().spotifyOwed && ((await settleSpotify()) === 'queued' || over())) return;
      if (!settled) return;
      for (const d of get().pendingDeletes) {
        if (d.note !== undefined) {
          if (onTheWay.has(d.momentId)) continue; // its own answer settles it
          // MB-780 (H-61): by its client id, so nothing of the deleted moment is sent again. The save was not answered and may
          // still land after this deletion did: the deletion goes once more when that is over.
          const gone = await svc.moments.removeByClient(d.momentId, { forget: true });
          if (over() || unanswered(gone)) return;
          if (gone.ok) {
            lateDeletes = lateDeletes.concat({ clientId: d.momentId, due: now().getTime() + LATE_SAVE_MS });
            setS((st) => ({ pendingDeletes: st.pendingDeletes.filter((x) => x.momentId !== d.momentId) }));
            keepPending();
          }
          continue;
        }
        const r = await svc.moments.remove(d.momentId, { forget: d.forget });
        if (over() || unanswered(r)) return; // no network: the rest would only wait as long, one by one
        if (r.ok) { setS((st) => ({ pendingDeletes: st.pendingDeletes.filter((x) => x.momentId !== d.momentId) })); keepPending(); }
      }
      for (const a of lateDeletes) {
        const wait = a.due - now().getTime();
        if (wait > 0 && wait <= LATE_SAVE_MS) continue; // longer than that: the phone's clock was moved
        const r = await svc.moments.removeByClient(a.clientId, { forget: true });
        if (over() || unanswered(r)) return;
        if (r.ok) { lateDeletes = lateDeletes.filter((x) => x.clientId !== a.clientId); keepPending(); }
      }
      for (const key of get().pendingForgets) {
        const r = await svc.learned.forget(key);
        if (over() || unanswered(r)) return;
        if (r.ok) { setS((st) => ({ pendingForgets: st.pendingForgets.filter((k) => k !== key) })); keepPending(); }
      }
      for (const item of get().pendingMoments) {
        if (get().withdrawPending) return; // MB-784: withdrawn meanwhile, so the rest goes up after the withdrawal
        if (item.refused || takenBack.has(item.clientId)) continue;
        if (!item.sent) markItem(item.clientId, { sent: true });
        const r = await sendNote(item);
        if (over() || unanswered(r)) return;
        if (r.ok && takenBack.has(item.clientId)) { await unsave(item.clientId, r.data.momentId); if (over()) return; continue; }
        if (r.ok) {
          kept()?.move(item.clientId, r.data.momentId);
          wentUp(item, r.data.momentId);
        } else {
          // MB-861: it did not arrive, unless an earlier try that got no answer did.
          const mark: Partial<PendingMoment> = { ...(!item.sent && notSaved(r) ? { sent: undefined } : {}), ...(refusedForGood(r) ? { refused: true as const } : {}) };
          if (Object.keys(mark).length) markItem(item.clientId, mark);
        }
      }
      // BE-848: last, the sentence reports (H-13). The server keeps one per sentence, so a repeat is safe.
      for (const p of get().pendingReports) {
        if (!get().pendingReports.some((x) => sameReport(x, p))) continue; // dropped meanwhile: a sign-out, a withdrawal, its moment's deletion
        if (!get().grantId && HEALTH_TELLING_SENTENCES[p.sentenceKey]) continue; // MB-845: it goes up only under a consent this phone holds
        if (p.notBefore !== undefined && p.notBefore > now().getTime()) break; // the server asked to wait (429): the others wait too
        const r = await svc.moments.report(p.momentId, { sentenceKey: p.sentenceKey, reason: p.reason, lang: p.lang });
        if (over() || unanswered(r)) return;
        if (r.ok || r.status === 400 || r.status === 404) { dropReport(p); continue; } // taken, or never takeable
        if (r.status === 429) {
          const wait = (typeof r.retryAfterSec === 'number' && r.retryAfterSec > 0 ? r.retryAfterSec : 3600) * 1000;
          setS((st) => ({ pendingReports: st.pendingReports.map((x) => (sameReport(x, p) ? { ...x, notBefore: now().getTime() + wait } : x)) }));
          keepPending();
        }
        return; // 401, 429, 5xx: kept, and the rest waits with it
      }
    };
    const dropReport = (p: PendingReport) => {
      setS((st) => ({ pendingReports: st.pendingReports.filter((x) => !sameReport(x, p)) }));
      keepPending();
    };
    /** Sends an owed withdrawal; true once the server holds no such grant any more. */
    const settleWithdrawal = async (g: string): Promise<boolean> => {
      const r = await sendWithdraw(g);
      if (disposed) return false;
      // SEC-378-11: a 404 GRANT_NOT_FOUND is the server saying it holds no such grant: there is nothing left to
      // withdraw, so the debt is settled and the queue goes on. SEC-378-12: only that typed answer settles it; a
      // 404 without it (an unmounted route, a proxy, an older server) stays owed. 401, 5xx and no network stay owed
      // and wait; so does any other answer, since nothing in this queue settles a refusal it cannot read.
      if (!r.ok && !(r.status === 404 && r.code === 'GRANT_NOT_FOUND')) return false;
      if (get().withdrawPending === g) withdrawSettled(true, r.ok && r.data.erasure === 'done');
      return true;
    };
    /** RA-24: what is owed is sent again on a bounded backoff with jitter while the server is reachable, not only at
     * boot, sign-in and a reconnect; dispose cancels it. Past the last wait it waits for the next trigger. */
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let flushTries = 0;
    let flushing = 0;
    let disposed = false;
    /** This session's services were closed (a sign-out, an end, an expiry). */
    let closed = false;
    const owesServer = () => { const s = get(); return !!s.withdrawPending || lateDeletes.length > 0 || s.pendingMoments.some((m) => !m.refused) || s.pendingDeletes.length > 0 || s.pendingForgets.length > 0 || s.spotifyOwed !== null || s.pendingReports.length > 0; };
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

    /** MB-783: when the line to the server was lost in this run (a start without one is not a loss), and how often it moved. */
    let lostAt: number | null = null;
    let lineMoves = 0;
    /** The loss a return has not spoken of yet: lost again meanwhile (the socket notices later than the phone), it is still that one. */
    let unsaid: number | null = null;
    const lineMoved = () => {
      lineMoves += 1;
      if (!reachable()) { if (lostAt === null) lostAt = unsaid ?? now().getTime(); return; }
      const since = lostAt;
      lostAt = null;
      const long = since !== null && now().getTime() - since >= GEN_OFF_GRACE_MS;
      if (long) unsaid = since;
      void (long ? sayBack() : get().flushPending());
    };
    /** Prototype :844: one sentence for one return, after what was owed was answered. It says only what the server confirmed. */
    const sayBack = async () => {
      const who = accountId();
      const mine = lineMoves;
      const wd = get().withdrawPending;
      const dels = get().pendingDeletes.length > 0;
      const spotify = get().spotifyOwed !== null;
      spotifyKept = false;
      await get().flushPending();
      if (lineMoves !== mine) return;
      unsaid = null;
      const s = get();
      if (disposed || closed || away || accountId() !== who || (svc.account && !s.session)) return;
      if (s.locked || s.withdrawNeedsLogin || s.deletion.phase !== 'idle') return;
      const left = s.pendingDeletes.length > 0;
      if (s.withdrawPending) {
        const waits = s.pendingMoments.some((m) => !m.refused);
        toast(left ? (waits ? 'back.wdDelWaitMoments' : 'back.wdDelWait') : waits ? 'back.wdWaitMoments' : 'back.wdWait');
        return;
      }
      if (wd && !s.bgNote) return; // the server still owes the erasure, or knew of no such consent: not called complete
      if (left) toast('back.delWait');
      else if (wd) toast(dels ? 'back.wdDelDone' : 'back.wdDone');
      else if (dels) toast('back.delDone');
      else if (spotify && !s.spotifyOwed && !spotifyKept) toast('back.spotifyDone');
      else if (!owesServer() && !s.pendingMoments.length && !ends.of(who).length) toast('back.synced');
    };

    /** Leaving "ואיך עכשיו?" any way but saving cancels it and puts the board's taps back (prototype go()). */
    const cancelAfter = () => {
      const s = get();
      if (!s.afterMode) return;
      setS({ afterMode: false, taps: s.boardTaps ?? [], boardTaps: null });
    };

    /** MB-791: the app knows the link is gone, so the way on is connecting Spotify, here and on the board. */
    const linkLost = (reqId: number, code: string | null) => {
      const spotify = code ? LINK_LOST[code] : undefined;
      if (!spotify || get().set.reqId !== reqId) return;
      if (get().device.spotify !== 'revoked') setDevice({ spotify });
      // MB-811: the same code comes when Spotify took the access back, and only the status tells (H-63). Any other word of it is not
      // taken: the server says "connected" for an expired token too.
      const moves = spotifyMoves;
      const who = accountId();
      void svc.device?.spotify.status().then((sp) => {
        if (disposed || accountId() !== who || moves !== spotifyMoves || get().spotifyOwed) return;
        if (sp.status === 'revoked') setDevice({ spotify: 'revoked', spotifyRecent: sp.recentlyDisconnected });
      }, () => undefined);
    };

    /** A refused build. */
    const buildFailed = (reqId: number, why: BuildFailure) => {
      if (get().set.reqId === reqId) clearWatchdog();
      // A busy server is asked again by itself (armBusy); past the last wait it is a plain failure.
      // A set in the way that this phone does not know (another phone's) is asked about the same way (MB-1010).
      const unknown = why === 'busy' || (why === 'already_playing' && !markedSet());
      const failure = unknown && busyTries >= GEN_BUSY_RETRY_MS.length ? 'server' : why;
      dispatch({ type: 'build_failed', reqId, failure });
    };

    /** RA-17: a build the server says nothing about for this long has failed. */
    const armWatchdog = () => {
      clearWatchdog();
      watchdog = setTimeout(() => {
        watchdog = null;
        const st = get().set;
        if (st.phase === 'building' && st.reqId !== null) buildFailed(st.reqId, 'timeout');
      }, BUILD_WATCHDOG_MS);
    };
    /** The build's own times, counted from the press. */
    const armBuild = () => {
      ceilingTimer = stopTimer(ceilingTimer);
      ceilingTimer = setTimeout(() => {
        ceilingTimer = null;
        const st = get().set;
        if (st.phase === 'building' && st.reqId !== null) buildFailed(st.reqId, 'timeout');
      }, BUILD_CEILING_MS);
      taken = false;
      stepTimer = stopTimer(stepTimer);
      stepTimer = setTimeout(() => { stepTimer = null; stepTwo(); }, GEN_STEP_2_MS);
    };
    /** `playlist_building` for the build in progress: the server is alive (MB-790), or has nothing to build from yet (MB-793). */
    const stillBuilding = (reqId: number, code: string | null) => {
      const st = get().set;
      if (st.phase !== 'building' || st.reqId !== reqId || !st.source) return;
      armWatchdog();
      taken = true;
      stepTwo();
      if (code === 'LIBRARY_BUILDING') { asked = null; armAgain(st.source, GEN_ASK_AGAIN_MS); }
      else if (repeatTimer) armAgain(st.source, GEN_REPEAT_MS); // a build that still runs is not asked for a second time
    };
    /** MB-794: the set this press started was gone on the server; built again once for a press, not for ever. */
    let rebuilt = false;

    /** MB-1020: the set in the way was looked at for this press, and the build that waits for that. */
    let metOnce = false;
    let meeting: number | null = null;
    /** MB-1020: a build refused for a set still playing. This phone's own old set gives way to it, and the build goes on under the same
     *  waiting page; false: it is another phone's, or nothing more can be done now, and the refusal is told. */
    const oldGivesWay = async (reqId: number): Promise<boolean> => {
      const mine = () => !disposed && get().set.reqId === reqId && get().set.phase === 'building';
      if (meeting === reqId) return true; // told twice: by the answer and by the event
      if (!mine() || metOnce || !markedSet()) return false;
      metOnce = true;
      meeting = reqId;
      await findOrphan();
      meeting = null;
      if (!mine()) return true;
      const { source } = get().set;
      if (!source || (markedSet() && !get().orphanSet)) return false; // the server could not say
      asked = null;
      void startBuild(source, true); // it ends that set first
      return true;
    };

    /** `mid`: the build in progress goes on (its line blinked, or its last request came to nothing). A request nothing answered
     *  is sent as it was (MB-770): the same reqId and body; every other build is a new request. */
    const startBuild = async (source: SetSourceWire, mid = false) => {
      // MB-807: the server may still hold the link the person took away: nothing is built on it.
      if (get().spotifyOwed) {
        dispatch({ type: 'reset' });
        setS({ screen: 'session' });
        get().spotifyOpen();
        return;
      }
      const s = get();
      const same = asked !== null && asked.reqId === s.set.reqId && (mid || (s.set.phase === 'failed' && s.set.failure === 'offline')) ? asked : null;
      const reqId = same?.reqId ?? svc.set.newReqId();
      if (mid && !same && s.set.reqId !== null) dispatch({ type: 'build_again', was: s.set.reqId, reqId });
      else dispatch({ type: 'build_requested', reqId, source });
      if (get().set.reqId !== reqId) return;
      if (!mid) { armBuild(); metOnce = false; }
      buildLine = null;
      repeatTimer = stopTimer(repeatTimer);
      setS({ tracks: [], bgKilled: null });
      // RA-17: the result comes on playlist_ready / playlist_error; a drop mid-build must not hold genesis forever.
      armWatchdog();
      const taps = source.kind === 'next' ? s.taps : [];
      // The board's own set takes the words typed for it; a repeat takes none. They stay out of the request (DEC-215).
      if (!same) wordsOf = source.kind === 'next' && s.grantId ? { reqId, words: s.ownWords } : null;
      // RA-A1: a set of this account that the server may still play refuses this one, so its owed end goes first.
      const old = get().orphanSet;
      if (old || ends.of(accountId()).length) {
        await (old ? endOld(old) : sendOwedEnds()); // MB-1020: the press is the person's word: the new set comes instead of their old one
        if (disposed || get().set.reqId !== reqId || get().set.phase !== 'building') return;
      }
      asked = same ?? { reqId, source, planVersion: s.nextPlan?.planVersion ?? 0, taps, contextKey: s.contextKey, lang: s.lang, tz: zone() };
      askedN += 1;
      const mine = askedN;
      const { ack } = await svc.set.start(asked);
      if (mine !== askedN && get().set.reqId === reqId) return;
      if (ack.ok) {
        providerUp();
        if (get().set.reqId !== reqId) return;
        buildLine = { reqId, line, setId: ack.setId };
        taken = true;
        stepTwo();
        if (same) armAgain(source, GEN_REPEAT_MS);
        return;
      }
      if (ack.code === 'SET_ALREADY_PLAYING' && await oldGivesWay(reqId)) return;
      if (get().set.reqId === reqId) clearWatchdog();
      linkLost(reqId, ack.code);
      providerDown(ack.code, 'retryAfterSec' in ack ? ack.retryAfterSec : null);
      buildFailed(reqId, failureOf(ack.code));
      // RA-21: a set this account left playing (a lost answer, a failed end) is looked for now, so the end button shows.
      if (ack.code === 'SET_ALREADY_PLAYING') await findOrphan();
      // S-01: the moment this repeats is gone, so trying again cannot help: the board, and the prototype's words for it (L430).
      if (ack.code === 'NOT_FOUND' && source.kind === 'repeat' && get().set.reqId === reqId && get().set.phase === 'failed') {
        dispatch({ type: 'reset' });
        setS((st) => ({ lastSetMomentId: st.lastSetMomentId === source.momentId ? null : st.lastSetMomentId, moments: { ...st.moments, items: st.moments.items.filter((m) => m.momentId !== source.momentId) }, ...(st.screen === 'genesis' ? { screen: 'session' as const } : {}) }));
        toast('share.gone');
      }
      // The draft moved under us: re-read it, so the next try sends the current version (S-01).
      if (ack.code === 'PLAN_VERSION_CONFLICT') await reloadPlan();
    };

    const playerDid = async (fn: () => Promise<void>): Promise<boolean> => {
      try { await fn(); return true; } catch { toast('play.noControl'); return false; }
    };

    /** MB-498: a stop that Spotify did not carry out is told: the music may still be on under a screen that says it ended. */
    const stopMusic = (): Promise<boolean> => playerDid(() => svc.player.stop());

    const reloadPlan = async () => {
      const r = await svc.plan.get();
      if (r.ok) { missed.delete('plan'); setS({ nextPlan: r.data }); return; }
      noteWait(r);
      if (!get().nextPlan) { missed.add('plan'); armRedo(); }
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
    /** MB-706: the press the server did not answer: it may have moved the line, so the same press again is the same request. */
    let lostSteer: { setId: string; dir: -1 | 1; track: number; reqId: string } | null = null;

    const sendPlaying = async (setId: string) => {
      const startedAt = now().toISOString();
      const still = () => get().set.phase === 'ready' && get().set.setId === setId;
      // RA-21: remembered before the first set_playing, so a set whose answers are all lost can still be found. The mark
      // of another set still playing on the server comes back when this one is not taken.
      const marked = markedSet();
      const before = marked === setId ? null : marked;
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
        if (!(cur.setId === setId && cur.phase === 'ended')) await endLeftSet(setId, before);
        return;
      }
      if (!ack.ok && ack.code === 'SET_EXPIRED' && !rebuilt) {
        // MB-794: it waited for the press longer than the server keeps a set. Its music stops and it is built again.
        rebuilt = true;
        earlyOffer = null;
        rememberSet(before);
        await within(safe(svc.player.stop(), undefined), STOP_WAIT_MS, () => undefined);
        const { set } = get();
        // Stopping may have been told as "did not start" already; anything else is the person's own way out.
        if (disposed || seen().screen !== 'genesis' || set.setId !== setId || !set.source || (set.phase !== 'ready' && set.phase !== 'failed')) return;
        dispatch({ type: 'play_failed', setId, failure: 'server' });
        await startBuild(set.source);
        return;
      }
      if (!ack.ok) {
        dispatch({ type: 'play_failed', setId, failure: 'server' });
        earlyOffer = null;
        await within(safe(svc.player.stop(), undefined), STOP_WAIT_MS, () => undefined);
        // RA-21: no answer is not "not taken": a set_playing the server took is ended (a refusal leaves nothing to end).
        if (ack.code === 'CLIENT_TIMEOUT' || ack.code === 'DISCONNECTED') await endLeftSet(setId, before);
        else rememberSet(before);
        if (ack.code === 'SET_ALREADY_PLAYING') await findOrphan();
        return;
      }
      dispatch({ type: 'playing_ack', setId, momentId: ack.momentId, startedAt });
      if (get().set.momentId !== ack.momentId) return;
      rememberSet(setId);
      noteHeard();
      if (wordsOf && wordsOf.reqId === get().set.reqId) attachWords(ack.momentId, wordsOf.words);
      wordsOf = null;
      firstRunOver();
      if (earlyOffer?.setId === setId) { dispatch({ type: 'offer_candidate', offer: earlyOffer.offer }); }
      earlyOffer = null;
      setS((st) => ({
        nextPlan: st.nextPlan ? applyConsumed(st.nextPlan, ack) : st.nextPlan,
        screen: st.screen === 'genesis' ? 'playing' : st.screen,
        firstRun: false,
        lastSetMomentId: ack.momentId,
      }));
      madeOne();
    };

    const coachSeen = () => {
      if (svc.local && !svc.local.getItem(COACH_DONE_KEY)) svc.local.setItem(COACH_DONE_KEY, COACH_SEEN);
      if (!get().coachDone) rawSet({ coachDone: true });
    };
    /** Something of this account exists: a set that played, a moment, an archive that is not empty. */
    const firstRunOver = () => {
      const mine = accountId() ?? (svc.account ? null : ANYONE); // RA-5: with accounts and nobody signed in it is nobody's
      if (svc.local && mine && svc.local.getItem(COACH_DONE_KEY) !== mine) svc.local.setItem(COACH_DONE_KEY, mine);
      if (!get().coachDone) rawSet({ coachDone: true });
    };

    /** H-07 for the moment sheet's changed answer: the end-of-set point stays, and only the server's yes shows it. */
    const saveFitEdit = async () => {
      const e = get().fitEdit;
      if (!e || !e.fit || e.saving) return;
      const { momentId, fit, reasons } = e;
      const d = get().momentDetail?.momentId === momentId ? get().momentDetail : null;
      const item = get().moments.items.find((m) => m.momentId === momentId);
      setS({ fitEdit: { ...e, saving: true } });
      const howNow = (d ?? item)?.answers.howNow ?? null;
      const ok = reachable() && await svc.moments.putAnswers(momentId, { fit, reasons, howNow, mode: 'volunteered' }).then((r) => r.ok, () => false);
      const mine = get().fitEdit?.momentId === momentId;
      if (!ok) {
        if (mine) setS({ fitEdit: { ...e, saving: false } });
        toast('end.notSaved');
        return;
      }
      const answers = { fit, reasons, howNow };
      setS((st) => ({
        fitEdit: mine ? null : st.fitEdit,
        momentDetail: st.momentDetail?.momentId === momentId ? { ...st.momentDetail, answers } : st.momentDetail,
        moments: { ...st.moments, items: st.moments.items.map((m) => (m.momentId === momentId ? { ...m, answers } : m)) },
      }));
      // L1308: only an answer that teaches says the next set takes it.
      const teaches = !d?.plan?.noLearn && (fit === 'yes' || reasons.some((r) => r !== 'not_style'));
      toast(teaches ? 'end.savedLearn' : 'end.savedMoment');
    };

    /** RA-A9: the plan edits go one at a time, each made on what the one before it left. */
    let editing: Promise<unknown> | null = null;
    const queueEdit = (fn: (p: NextPlan) => NextPlan, skipSame = false): Promise<EditResult> => {
      const who = accountId();
      const run = async (): Promise<EditResult> => {
        const cur = get().nextPlan;
        if (!cur || accountId() !== who) return 'error';
        const next = fn(cur);
        if (skipSame && JSON.stringify(next) === JSON.stringify(cur)) return 'ok';
        const r = await svc.plan.put(next);
        if (r.ok) { setS({ nextPlan: r.data }); return 'ok'; }
        if (r.code === 'PLAN_VERSION_CONFLICT') { await reloadPlan(); return 'conflict'; }
        return 'error';
      };
      const mine = editing ? editing.then(run, run) : run();
      editing = mine;
      const done = () => { if (editing === mine) editing = null; };
      mine.then(done, done);
      return mine;
    };
    /** A full list, or a style of the other one, changes nothing and sends nothing. */
    const editStyles = (fn: (p: NextPlan) => NextPlan): Promise<EditResult> => queueEdit(fn, true);

    /** RA-15: the store's own pause or resume is in progress (so a change it causes is not taken for an outside one). */
    let ownControl = false;
    let extPaused = false;
    const extOver = () => { extPaused = false; extSeen = false; extCause = null; extAt += 1; if (extTimer) { clearTimeout(extTimer); extTimer = null; } };
    const pauseEndsAt = (from: number) => new Date(from + PAUSE_END_MIN * 60_000).toISOString();
    const startPauseTimer = (id: string) => {
      clearPause();
      noteHeard();
      const account = accountId();
      paused = { id, at: now().getTime(), account };
      ends.add(account, { setId: id, reason: 'pause_timeout', at: pauseEndsAt(paused.at), waits: true }); // MB-709: the app may be killed first
      askAfter(id, PAUSE_END_MIN * 60_000);
    };
    const askAfter = (id: string, ms: number) => {
      if (pauseTimer) clearTimeout(pauseTimer);
      pauseTimer = setTimeout(() => {
        pauseTimer = null;
        if (get().set.setId === id && get().set.phase === 'playing') void pauseOver();
      }, ms);
    };
    /** P-11: the set ended when its pause reached the limit, whenever the phone comes to say so. */
    const endPaused = (id: string) => {
      const at = paused ? pauseEndsAt(paused.at) : undefined;
      longEnd = id;
      void get().endSet('pause_timeout', at);
    };
    /** MB-726: the pause passed the limit, perhaps while the timer slept. */
    const overdue = (): boolean => {
      const { setId, phase } = get().set;
      return !!paused && paused.id === setId && phase === 'playing' && now().getTime() >= paused.at + PAUSE_END_MIN * 60_000;
    };
    /**
     * MB-754: the pause reached its limit. The music may play again unheard (from Spotify or the headphones, while this app
     * slept), so the player is asked first: only a set that is silent ends. With no answer nothing is ended, since ending it
     * would stop music the person may be hearing; it is asked again.
     */
    let asking: Promise<'plays' | 'ended' | 'unknown'> | null = null;
    const pauseOver = () => {
      if (!asking) asking = askPlayer().finally(() => { asking = null; });
      return asking;
    };
    const askPlayer = async (): Promise<'plays' | 'ended' | 'unknown'> => {
      const mine = paused;
      if (!mine) return get().set.phase === 'playing' ? 'plays' : 'ended';
      const plays = svc.player.playsNow ? await safe(svc.player.playsNow(), null) : false;
      if (paused !== mine) return get().set.setId === mine.id && get().set.phase === 'playing' ? 'plays' : 'ended'; // it was told meanwhile
      if (plays === null) { askAfter(mine.id, PAUSE_ASK_AGAIN_MS); return 'unknown'; }
      if (!plays) { endPaused(mine.id); return 'ended'; }
      extOver();
      clearPause();
      svc.set.playback(mine.id, 'playing', now().toISOString());
      return 'plays';
    };
    /** A press after the limit; true: it goes no further. */
    const pressLate = async (): Promise<boolean> => {
      const r = await pauseOver();
      if (r === 'unknown') toast('play.noControl');
      return r !== 'plays';
    };

    /** RA-B19: the person's pause that Spotify did not answer in time; its report, when it comes, is still theirs. */
    let latePause: { setId: string; until: number } | null = null;

    /** The set whose songs can be replaced, and the last change of them taken (S-20 `rev`). */
    let tailOn: { setId: string; rev: number; names: Record<string, SongNames> } | null = null;
    type SongNames = Pick<AppState['tracks'][number], 'title' | 'artist' | 'art'>;
    /** MB-848: the server's later answers may carry a song without its names (H-03, after a long pause): those this set had by its id. */
    const named = (tracks: ReadonlyArray<Omit<SetTail['tracks'][number], 'art'> & { art?: string | null }>, names: Record<string, SongNames>): AppState['tracks'] => tracks.map((t) => {
      const held = t.id ? names[t.id] : undefined;
      const own: SongNames = { title: t.title ?? held?.title ?? null, artist: t.artist ?? held?.artist ?? null, art: t.art ?? held?.art ?? null };
      if (t.id) names[t.id] = own;
      return { id: t.id, uri: t.uri, ...own };
    });
    /** S-20: the songs after the current one are now these. The player says from which place it took them, and the screen shows the same. */
    const takeTail = async (setId: string, t: SetTail | null): Promise<void> => {
      const on = tailOn;
      if (!t || !on || on.setId !== setId || get().set.setId !== setId || t.rev <= on.rev || endingAt) return;
      const before = on.rev;
      on.rev = t.rev;
      changedSet = setId;
      const tracks = named(t.tracks, on.names);
      const first = await safe(svc.player.replaceTail?.(t.fromIndex, t.tracks.map((x) => x.uri)) ?? Promise.resolve(null), null);
      if (first === null) { if (on.rev === t.rev) on.rev = before; return; } // nothing plays: H-03 tells it again
      if (get().set.setId !== setId) return;
      setS((s) => ({ tracks: s.tracks.slice(0, first).concat(tracks.slice(first - t.fromIndex)) }));
    };

    /**
     * A steer press or an offer's answer the server did not take (MB-796, MB-795): it says so, while that set still plays. With no
     * answer, or an error in the middle, nobody knows what the server did, so nothing is said of the set.
     */
    const toastRefused = (setId: string, code: string, refused: StrKey): void => {
      const st = get().set;
      if (st.setId !== setId || st.phase !== 'playing') return;
      toast(!['CLIENT_TIMEOUT', 'DISCONNECTED', 'SERVER_ERROR'].includes(code) ? refused : get().online ? 'steer.server' : 'steer.offline');
    };

    /** The place a boundary was sent for and not answered yet. */
    let crossing: number | null = null;
    /** The playlist of the ready set (S-02 `contextUri`). */
    let playlistOf: { setId: string; uri: string } | null = null;
    /** The set whose songs the server changed since: its playlist may not be what the screen shows, so it does not start from it (MB-661). */
    let changedSet: string | null = null;
    /** A set being ended: the player is silent already, and the screen keeps its last song until the server's answer. */
    let endingAt: PlayerState | null = null;
    /** MB-486: the set whose end waits for its answer: a second press sends nothing more. */
    let endingSet: string | null = null;
    const onPlayer = (p: PlayerState, cause: 'natural' | 'skip' | 'previous' | null) => {
      const before = get().player;
      if (endingAt && p.index < 0) { endingAt = p; setS({ player: { ...before, playing: false } }); return; }
      setS({ player: p, playClock: { positionMs: p.positionMs ?? null, durationMs: p.durationMs ?? null, at: now().getTime() } });
      const st = get().set;
      // RA-15: Spotify paused or resumed on its own (a call, headphones out, another app): S-04 ext_paused and the
      // P-11 timer, as for the person's own pause.
      if (st.phase === 'playing' && st.setId && cause === null && !ownControl && p.index === before.index) {
        const own = latePause?.setId === st.setId && lockClock() <= latePause.until;
        if (before.playing && !p.playing && own) {
          latePause = null;
          extOver();
          svc.set.playback(st.setId, 'paused', now().toISOString());
          startPauseTimer(st.setId);
        } else if (before.playing && !p.playing) {
          extPaused = true;
          if (extTimer) clearTimeout(extTimer);
          extAt += 1;
          const mine = extAt;
          const pausedAt = lockClock();
          // Music that played on another device was not stopped by a call or by headphones here.
          const here = sound !== 'elsewhere';
          extTimer = setTimeout(() => {
            extTimer = null;
            // RA-B16: this timer stands still while the app is away, so the age is measured, never assumed.
            const ago = Math.max(EXT_NOTE_MS, lockClock() - pausedAt);
            void safe((here ? svc.player.pauseCause?.(ago) : null) ?? Promise.resolve(null), null).then((cause) => {
              if (mine === extAt) { extCause = cause; extSeen = true; tellNote(); }
            });
          }, EXT_NOTE_MS);
          svc.set.playback(st.setId, 'ext_paused', now().toISOString());
          startPauseTimer(st.setId);
        } else if (!before.playing && p.playing && (extPaused || paused)) { // MB-708: also out of the person's own pause
          extOver();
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
      // "Next" out of a pause plays: the pause is over, and its timer must not end a set that plays (MB-623).
      if (p.playing && !before.playing && paused) {
        extOver();
        clearPause();
        svc.set.playback(st.setId, 'playing', now().toISOString());
      }
      const mine = p.index;
      crossing = mine;
      const over = () => { if (crossing === mine) crossing = null; noteHeard(); }; // after the server's word: it takes no end from before it (BE-808)
      void svc.set.boundary(st.setId, p.index, cause, get().tracks[p.index]?.id).then(over, over);
      // MB-624: the next song did not start. The set is silent from here: told as a pause, and P-11's timer runs.
      if (!p.playing && before.playing) {
        extPaused = true;
        svc.set.playback(st.setId, 'ext_paused', now().toISOString());
        startPauseTimer(st.setId);
      }
    };

    /** Plays the ready set's tracks; the player's own word that the first one plays moves the set on (sendPlaying). */
    const startMusic = (setId: string) => {
      extOver();
      void svc.player.play(get().tracks.map((t) => t.uri), { contextUri: playlistOf?.setId === setId && changedSet !== setId ? playlistOf.uri : null }).then((ok) => {
        const now = get().set;
        if (!ok) {
          // MB-891: read before the failure is told, so its screen has the right button from the first time it is drawn. Nothing is asked of Spotify.
          if (now.setId === setId && svc.player.startRefusal?.() === 'needs_sign_in') setS({ spotifySignIn: setId });
          dispatch({ type: 'play_failed', setId });
          return;
        }
        // RA-1: the person left this set before the music started: nothing plays for a set the phone left.
        // RA-29: only when no newer set owns the player (its own play started it); a late answer never stops it.
        if (now.setId !== setId) {
          const newer = !!now.setId && (now.phase === 'ready' || now.phase === 'playing');
          if (!newer) void safe(svc.player.stop(), undefined);
          return;
        }
        musicFor = setId; // RA-20: leaving this set while it is still 'ready' stops this music
      });
    };

    const unPlayer = svc.player.subscribe(onPlayer);
    const unSound = svc.player.watchSound?.((v) => {
      sound = v;
      tellNote();
      const was = get().device.spotifyElsewhere;
      const spotifyElsewhere = v === 'elsewhere' || (v === 'loading' && was); // its next song starts on that device too
      if (spotifyElsewhere !== was) setDevice({ spotifyElsewhere });
    });
    const unPlaysOn = svc.player.watchPlaysOn?.(() => toast('play.noControl')); // MB-849: as a stop that was not carried out
    const unDemand = svc.player.watchOnDemand?.((v) => { if (v !== get().device.spotifyPremium) setDevice({ spotifyPremium: v }); });
    const unSet = svc.set.subscribe({
      building: (e) => stillBuilding(e.reqId, e.code),
      error: (e) => {
        if (e.reqId === get().set.reqId) clearWatchdog();
        if (asked?.reqId === e.reqId) asked = null; // answered: trying again is a new build
        if (e.reason === 'SET_ALREADY_PLAYING') {
          void oldGivesWay(e.reqId).then((yes) => { if (yes || disposed) return; buildFailed(e.reqId, 'already_playing'); void findOrphan(); }); // RA-21
          return;
        }
        linkLost(e.reqId, e.reason);
        providerDown(e.reason, e.retryAfterSec);
        buildFailed(e.reqId, failureOf(e.reason));
      },
      ready: (e) => {
        providerUp();
        // W-1: the set of another request, answered under this one's reqId. The server let it go, so it cannot be played.
        if (buildLine?.reqId === e.reqId && buildLine.setId !== e.setId) {
          const { phase, reqId, source } = get().set;
          if (phase === 'building' && reqId === e.reqId && source) { asked = null; armAgain(source, GEN_ASK_AGAIN_MS); }
          return;
        }
        if (e.reqId === get().set.reqId) clearWatchdog();
        dispatch({ type: 'ready', reqId: e.reqId, setId: e.setId, plan: e.plan });
        const st = get().set;
        if (st.phase !== 'ready' || st.setId !== e.setId) return;
        if (tailOn?.setId !== e.setId) tailOn = { setId: e.setId, rev: 0, names: {} };
        setS({ tracks: named(e.tracks, tailOn.names) });
        playlistOf = e.contextUri ? { setId: e.setId, uri: e.contextUri } : null;
        // L977: a set that became ready behind another app (or after a lost connection) waits for the press.
        // Behind the lock screen too: nothing starts to play there by itself.
        if (away || waits || get().locked) { setS({ genReady: true }); return; }
        startMusic(e.setId);
      },
      ended: (e) => {
        // RA-4: another phone, a revoked session or a deleted account ended this set: it ends here and the music stops.
        const st = get().set;
        if (e.setId !== st.setId || (st.phase !== 'playing' && st.phase !== 'ready')) return;
        if (!SERVER_END_REASONS.includes(e.reason)) return;
        clearPause();
        dispatch({ type: 'ended_by_server', reason: e.reason });
        rememberSet(null);
        void stopMusic();
      },
      offerCandidate: (e) => {
        const s = get();
        if (!s.features.hrOffers || !s.grantId || e.setId !== s.set.setId) return;
        if (s.set.phase === 'ready') { earlyOffer = { setId: e.setId, offer: { offerId: e.offerId, kind: e.kind, dir: e.dir, isLast: e.isLast } }; return; }
        dispatch({ type: 'offer_candidate', offer: { offerId: e.offerId, kind: e.kind, dir: e.dir, isLast: e.isLast } });
      },
      tail: (e) => { void takeTail(e.setId, e.tail); },
      offerWithdrawn: (e) => dispatch({ type: 'offer_withdrawn', offerId: e.offerId, reason: e.reason }),
      offerAnswered: (e) => {
        const was = get().set;
        dispatch({ type: 'offer_answered', offerId: e.offerId, accept: e.accept, applied: e.applied, changed: e.changed });
        // BE-805: the accepted change did not happen (S-13), and this phone's screen just changed for it: it says so.
        if (e.accept && e.applied === false && get().set !== was) toast(isStartOffer(was, e.offerId) ? 'offer.toast.startNo' : 'offer.toast.notApplied');
      },
      bodyState: (e) => setS({ bodyState: get().grantId ? e.bodyState : null }),
      consentWithdrawn: (e) => {
        // P4: the echo of an older grant's withdrawal says nothing about the consent this phone holds now.
        if (e.grantId && e.grantId !== get().grantId) return;
        consentMoves += 1;
        withdrawals += 1;
        const had = !!get().grantId; // this phone's own withdrawal cleared it already: its echo says nothing new
        dispatch({ type: 'consent_withdrawn' });
        closeWords();
        setS({ grantId: null, consentRecord: 'withdrawn', bodyState: null, liveHr: null, pulse: { state: 'idle', data: null } });
        noteWithdraw({});
        void safe(svc.stopHealth?.() ?? Promise.resolve(), undefined);
        clearHr();
        dropHealthReports();
        if (!had) return;
        // Withdrawn on another phone (L1011): what the body said about the moments is gone, reading stops here too.
        setS((st) => ({
          sheet: st.sheet?.kind === 'expired' ? st.sheet : { kind: 'remotewd' },
        }));
        if (svc.device) {
          void safe(svc.device.healthConnect.disconnect(), false);
          setDevice({ hcGrant: 'none', hcLost: false, hcDenied: false, hcDenials: 0 });
        }
      },
      refused: (e) => {
        // Closed names only: never the set or the account, nor what else a server put there.
        console.warn('[koko] refused', e.event === 'set_playback' ? e.event : 'unknown', REFUSED_CODES.includes(e.code) ? e.code : 'unknown');
        // The server holds no such playing set: its own state (H-03) decides what this phone shows.
        if (e.event === 'set_playback' && (e.code === 'SET_NOT_FOUND' || e.code === 'SET_NOT_PLAYING')) void resyncSet();
      },
      authRevoked: (e) => get().endedRemotely(e.reason),
      // RA-5: the socket is the app's line to the server; while it is down nothing can be built or sent.
      // RA-A3: a build in progress gives it GEN_OFF_GRACE_MS, then says the connection was lost.
      disconnected: () => { line += 1; if (!closed) { setS({ serverDown: true }); armOff(); lineMoved(); } },
      connected: () => {
        line += 1;
        const mine = line;
        void (async () => {
          await Promise.all([sendOwedEnds(), resyncSet(true)]);
          if (!get().nextPlan && line === mine && !holdLeft()) await reloadPlan(); // held: with the rest of the start's reads
          // RA-A5: the line dropped (or came back once more) during these reads: this connect says nothing about it now.
          if (line !== mine || disposed) return;
          connects += 1;
          get().setServerDown(false);
          buildAfterBlink();
          await redoStart();
        })();
      },
    });

    /** The read of the moments' list that counts: an answer to an older one is dropped. */
    let momentsRead = 0;
    let youFrom: Screen = 'session';
    /** RA-A12: a moment deleted here never comes back with a list, sent or still waiting to be. */
    const erased = new Set<string>();
    const stillThere = (items: MomentSummary[]): MomentSummary[] => {
      const waiting = new Set(get().pendingDeletes.map((d) => d.momentId));
      return items.filter((m) => !erased.has(m.momentId) && !waiting.has(m.momentId));
    };
    /** RA-A7: the phone's own settings are read apart from Spotify, and a change made before they arrived is laid over them. */
    let prefsRead = false;
    let prefsMoves = 0;
    let earlyPrefs: Partial<Prefs> = {};
    const loadPrefs = async (d: DeviceServices) => {
      const asked = prefsMoves;
      const p = await safe<Prefs | null>(d.prefs.load(), null);
      if (!p || asked !== prefsMoves) return; // changed meanwhile: that change writes what holds
      prefsRead = true;
      const early = earlyPrefs;
      earlyPrefs = {};
      setDevice({ prefs: { ...p, ...early } });
      if (Object.keys(early).length) await safe(d.prefs.save({ ...p, ...early }), undefined);
    };
    const forgetPrefs = () => { prefsRead = false; prefsMoves += 1; earlyPrefs = {}; };
    const setDevice = (patch: Partial<DeviceView>) => setS((st) => ({ device: { ...st.device, ...patch } }));
    const afterOf = (): NtfAfter => {
      const sh = get().sheet;
      return sh && (sh.kind === 'ntfask' || sh.kind === 'ntfsys') ? sh.after : 'none';
    };

    let hcLetGo: (() => void) | null = null;
    /** The requests made of Health Connect: only the last one's refusal counts toward Android's two sheets (MB-817). */
    let hcRequests = 0;
    /** Health Connect: only after the consent. The system sheet is Android's (native) or the prototype's illustration. */
    const askHc = async (letGo: () => void) => {
      const d = svc.device;
      if (!d) return;
      const av = await safe(d.healthConnect.availability(), 'unknown' as HcAvailability);
      if (hcLetGo !== letGo) return; // given up meanwhile: a later press asks
      setDevice({ hcAvailability: av });
      // C2: a status that could not be read is asked again on the next press, never shown as unsupported.
      if (av === 'unknown') { toast('connect.hc.error'); return; }
      // Not installed or too old: Health Connect's page in the store; there is nothing to ask yet.
      if (av === 'notInstalled' || av === 'needsUpdate') { timer.mark(); await d.healthConnect.openSettings(); return; }
      if (av !== 'available') return;
      // Android shows its sheet at most twice; after that only Health Connect's own settings can grant it.
      if (get().device.hcDenials >= HC_SHEET_LIMIT) { timer.mark(); await d.healthConnect.openSettings(); return; }
      if (d.systemDialogs === 'illustrated') { setS({ sheet: { kind: 'os' } }); return; }
      await get().hcAnswer(undefined);
    };
    /** MB-817: one press at a time, from any of its places. It lets go on the answer, a throw, the way back to the app, or a limit. */
    const startHc = async () => {
      if (hcLetGo) return;
      let free: () => void = () => undefined;
      const freed = new Promise<void>((r) => { free = r; });
      const letGo = () => { if (hcLetGo === letGo) hcLetGo = null; clearTimeout(limit); free(); };
      const limit = setTimeout(letGo, HC_ASK_MAX_MS);
      hcLetGo = letGo;
      try { await Promise.race([askHc(letGo), freed]); } finally { letGo(); }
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

    let unNet: (() => void) | undefined;
    // After the store exists: the first answer may come at once.
    void Promise.resolve().then(() => {
      if (!disposed) unNet = svc.connectivity?.((online) => { if (online !== get().online) get().setOnline(online); });
    });

    return {
      ready: false,
      langChoice,
      lang: langOf(langChoice, svc.systemLang),
      ownWords: svc.returnTo?.words ?? NO_WORDS,
      momentWords: null,
      momentView: 'idle',
      momentTitles: NO_MOMENT_TITLES,
      fitEdit: null,
      playClock: NO_CLOCK,
      saveBlocked: false,
      appLock: lockAtStart,
      locked: startLocked,
      covered: false,
      liveHr: null,
      hcImport: svc.health?.importState?.() ?? 'idle',
      coachDone: !!svc.local?.getItem(COACH_DONE_KEY),
      coachAck: 0,
      startDown: 'no',
      downKind: 'server',
      genSlow: false,
      genReady: false,
      playIssue: null,
      extKind: null,
      bleWarm: false,
      bgKilled: null,
      bgKilledPlaying: false,
      screen: startLocked ? 'applock' : svc.returnTo?.screen ?? svc.arrived?.screen ?? 'splash',
      sheet: null,
      onbStep: 0,
      firstRun: !pastFirstRun(svc.local, svc.account?.session()?.id ?? null),
      taps: svc.returnTo?.taps ?? [],
      lastMood: null,
      afterMode: false,
      boardTaps: null,
      contextKey: svc.returnTo?.contextKey ?? null,
      bodyState: null,
      online: true,
      serverDown: false,
      features: { hrOffers: false },
      grantId: null,
      consentOutdated: false,
      nextPlan: null,
      set: initialSetState(),
      tracks: [],
      player: NO_PLAYER,
      lastSetMomentId: null,
      toast: svc.arrived ? { key: svc.arrived.toast, id: 1 } : null,
      moments: { state: 'idle', items: [] },
      momentsNext: null,
      momentsMore: 'idle',
      momentDetail: null,
      pendingMoments: [],
      pendingDeletes: [],
      offlineSaved: [],
      spotifyOwed: null,
      consentRecord: 'unknown',
      pendingForgets: [],
      pendingReports: [],
      withdrawPending: null,
      ...NO_WITHDRAW_NOTES,
      orphanSet: null,
      spotifyWaking: false,
      spotifySignIn: null,
      learned: { state: 'idle', facets: [], resetAt: null },
      device: initialDevice(),
      pulse: { state: 'idle', data: null },
      receipt: { momentId: null, back: 'playing', state: 'idle' },
      consentFrom: null,
      consentIntent: null,

      async boot() {
        if (svc.signedOut) { setS({ ready: true }); await get().readOwedLeft(); return; }
        const connectsBefore = connects;
        const lineBefore = line;
        const leaving = heldDeletion();
        if (leaving) { setS({ ready: true }); get().resumeDeletion(leaving); return; } // nothing of a deleted account is read or sent
        kept(); // another account's words go, and what is past its 30 days
        if (!get().firstRun) firstRunOver(); // a mark from before it named its account
        missed.clear();
        redoTries = 0;
        // RA-A16, RA-A19: what the last run left is known before anything waits: every write of the queue writes what is held
        // here, and a consent given meanwhile lets the owed withdrawal go first.
        const wdBefore = owed();
        setS({ ...(wdBefore ? { withdrawPending: wdBefore } : {}), ...readWithdrawInfo(svc.local, accountId()), consentRecord: readConsentRecord(svc.local, accountId()) });
        loadPending();
        const consentAsked = consentMoves;
        const [plan, features, consent] = await Promise.all([svc.plan.get(), svc.offers.features((r) => { if (mayPass(r)) missed.add('features'); noteWait(r); }), svc.consent.status()]);
        if (disposed) return;
        // SEC-378-2: a withdrawal owed from before (an offline withdrawal, then a sign-out, a remote end or a kill):
        // that grant stays withdrawn on the phone whatever the server still says, until the server took it.
        const wd = owed();
        // RA-23: a socket connect while these were out may have read the plan and cleared serverDown already: a failed
        // (or older) read here never undoes it.
        const had = get().nextPlan;
        const reconnected = connects > connectsBefore;
        setS({
          nextPlan: plan.ok && (!had || plan.data.planVersion >= had.planVersion) ? plan.data : had,
          features,
          // RA-A2: a consent given or withdrawn while these were out is newer than their answer.
          ...(consentMoves === consentAsked
            ? { ...consentOf(consent, wd ?? wdBefore), withdrawPending: wd, ...readWithdrawInfo(svc.local, accountId()) }
            : { withdrawPending: get().withdrawPending ?? wd }),
          // MB-705: a line that dropped (or came back) since is newer than the plan's answer, as in RA-A5.
          // MB-821: a refusal (a 429, a 4xx) is an answer, so it says nothing against the line.
          serverDown: plan.ok ? line !== lineBefore && get().serverDown : reconnected || (plan.status !== undefined && plan.status < 500) ? get().serverDown : true,
          ready: true,
        });
        dropWithoutGrant();
        noteWithdraw({});
        if (!plan.ok) { noteWait(plan); if (!get().nextPlan) missed.add('plan'); }
        // P: the server gave no answer (a 5xx, or nothing at all) while the phone believes it has a connection.
        const unanswered = !plan.ok && (plan.status === undefined || plan.status >= 500) && get().serverDown;
        // UI-1159: no connection, but Android itself says the network has a sign-in page: that is the captive screen, not an offline line.
        const captive = unanswered && !get().online && (await askPortal()) === true && !get().online;
        const silent = unanswered && (get().online || captive);
        setS({ startDown: silent ? 'down' : 'no', downKind: silent && captive ? 'captive' : 'server' });
        if (silent) armStart(); else clearStart();
        takeLive();
        void get().loadDevice();
        void tellCut();
        await findOrphan();
        if (disposed) return;
        if (accountId()) void get().loadMoments(true); // the first screen is up: "continue the last set" and the archive have their list
        if (connects > connectsBefore) void redoStart(); else armRedo();
        // lateDeletes too: a phone closed within the minute after a deletion owes only its second one (MB-780).
        if (wd || get().pendingMoments.length || get().pendingDeletes.length || lateDeletes.length || get().pendingForgets.length || get().spotifyOwed || get().pendingReports.length) void get().flushPending();
      },

      go(to) {
        // Onboarding seen on this phone (the encrypted store): the splash goes to the board instead.
        if ((to === 'onb' || get().screen === 'splash') && (get().deletion.phase === 'sent' || get().deletion.phase === 'queued')) { setS({ screen: 'delpend', sheet: null }); return; }
        const past: Screen = to === 'onb' && (svc.restored || svc.local?.getItem(ONB_SEEN_KEY)) ? 'session' : to;
        const screen: Screen = svc.signedOut && past === 'session' ? 'age' : past;
        if (screen !== 'session') cancelAfter();
        if (screen === 'you' && YOU_FROM.includes(get().screen)) youFrom = get().screen;
        const open = seen().sheet; // the splash ending never takes away a dialog the person must answer
        setS({ screen, sheet: open && MUST_ANSWER.includes(open.kind) ? open : null });
        if (screen === 'connect' || screen === 'music' || screen === 'notif') void get().loadDevice();
        if (screen === 'body') { void get().loadDevice(); void get().refreshPulse(); }
      },

      back(system) {
        const s = get();
        if (s.locked) { if (s.sheet) setS({ sheet: null }); return; }
        // The prototype's BACK, in its order (L985-994). A notice that must be answered keeps the press.
        if (s.sheet?.kind === 'ntfask' || s.sheet?.kind === 'ntfsys') { get().ntfNo(); return; }
        if (s.sheet?.kind === 'bgintro') { void get().bgNo(); return; }
        if (s.sheet && MUST_ANSWER.includes(s.sheet.kind)) return;
        // An export under way does not hold the sheet: the file is made with it closed and said in a toast (exp.readyLater, L679 "אפשר לסגור").
        if (saving.now() || s.deletion.phase === 'busy') { toast('saving.wait'); return; }
        if (s.sheet) { get().closeSheet(); return; }
        if (s.screen === 'genesis' && s.set.phase === 'building') {
          dispatch({ type: 'reset' });
          setS({ screen: 'session' });
          toast('gen.cancelled');
          return;
        }
        if (s.screen === 'genesis') { get().backToBoard(); return; }
        if (s.screen === 'onb' && s.onbStep > 0) { setS({ onbStep: s.onbStep - 1 }); return; }
        if (s.afterMode && s.screen === 'session') { get().cancelAfterMode(); return; }
        cancelAfter();
        if (s.screen === 'receipt') { setS({ screen: s.receipt.back }); return; }
        if (system && s.screen === 'consent' && !s.grantId) toast('consent.notSaved');
        if (s.screen === 'consent' && s.consentFrom) { setS({ screen: s.consentFrom, consentFrom: null, consentIntent: null }); return; }
        if (s.screen === 'doc') { setS({ screen: s.doc.back }); return; }
        if (GATE_SCREENS.includes(s.screen)) return;
        if (s.screen === 'email') { get().emailBack(); return; }
        if (s.screen === 'you') {
          const gone = (youFrom === 'playing' && !['playing', 'ready', 'ended'].includes(s.set.phase)) || (youFrom === 'receipt' && !s.receipt.momentId);
          get().go(gone ? 'session' : youFrom);
          return;
        }
        const parent = PARENT[s.screen];
        // With an account and nobody signed in, the board is not a place to fall back to (N1).
        if (!parent && svc.account && !s.session) return;
        setS({ screen: parent ?? 'session' });
      },

      openSheet(sheet) {
        if (sheet?.kind === 'exp') get().expireExport();
        // MB-777: a dialog that is opened starts with nothing said; an earlier deletion that failed was said where it was asked.
        // L791: the Google sheet opens with no old refusal on it.
        setS((s) => ({ sheet, resumed: null, ...(sheet?.kind === 'glinkacct' ? { googleLink: { ...s.googleLink, err: null } } : {}), ...(sheet?.kind === 'del' && s.deletion.phase === 'failed' ? { deletion: { ...s.deletion, phase: 'idle' as const } } : {}) }));
      },
      closeSheet() {
        const s = get();
        // L821: leaving the wait for Spotify, by the scrim or by back, cancels it.
        if (s.sheet?.kind === 'spotify' && s.device.spotifyFlow === 'waiting') { get().spotifyCancel(); return; }
        setS({ sheet: null });
      },
      setLang(lang) { setS({ lang, langChoice: lang }); },
      chooseLang(k) {
        const s = get();
        // L1072: the language of a set does not change under it.
        if ((s.set.phase === 'playing' || s.set.phase === 'ready') && k !== s.langChoice) { toast('lang.afterSet'); return; }
        svc.local?.setItem(LANG_KEY, k);
        setS({ langChoice: k, lang: langOf(k, svc.systemLang), sheet: null });
      },
      setOwnWords(text) { if (get().grantId) setS({ ownWords: text ? new OnPhoneWords(text) : NO_WORDS }); },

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
      undo() { setS((s) => { const taps = undoTap(s.taps); return taps.length || !s.taps.length ? { taps } : { taps, lastMood: meanOf(s.taps) }; }); },
      clear() { setS((s) => ({ taps: clearTaps(), saveBlocked: false, ...(s.taps.length ? { lastMood: meanOf(s.taps) } : null) })); },
      setContext(k) { setS({ contextKey: k }); },

      setOnline(v) { setS({ online: v }); armOff(); lineMoved(); if (v) { buildAfterLoss(); void lookAtOther(); void redoStart(); } },
      setServerDown(v) {
        setS(v ? { serverDown: true } : { serverDown: false, startDown: 'no', downKind: 'server' });
        armOff();
        if (!v) clearStart();
        lineMoved();
        if (!v) { buildAfterLoss(); void lookAtOther(); }
      },

      canBuild() {
        const s = get();
        return reachable() && s.taps.length > 0 && s.nextPlan !== null && s.set.phase !== 'building' && s.set.phase !== 'playing';
      },

      async makeSet() {
        if (!get().canBuild()) return;
        // Spotify is known to be off: ask for the link instead of building a set that cannot play (prototype A.well).
        if (spotifyOff(get().device)) { get().spotifyOpen(); return; }
        setS({ sheet: null, screen: 'genesis' });
        asked = null; // the board's own press: its points may be others
        pressed();
        await startBuild({ kind: 'next' });
      },

      async retryBuild() {
        if (get().set.phase === 'building') return; // the build that starts by itself came first: one press, one set
        const src = get().set.source ?? { kind: 'next' as const };
        pressed();
        setS({ screen: 'genesis' });
        await startBuild(src);
      },

      genPlay() {
        const st = get().set;
        if (!get().genReady || st.phase !== 'ready' || !st.setId) return;
        setS({ genReady: false });
        rebuilt = false;
        startMusic(st.setId);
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
        const id = lastSetOf(get());
        if (!id) return;
        if (!reachable()) { toast(get().online ? 'last.server' : 'last.offline'); return; }
        if (get().spotifyOwed) { get().spotifyOpen(); return; }
        toast('toast.playingLast');
        pressed();
        setS({ screen: 'genesis' });
        await startBuild({ kind: 'repeat', momentId: id });
      },

      async saveMoment() {
        const s = get();
        if (!s.taps.length) return;
        const direct = reachable() && !s.withdrawPending; // MB-784: a withdrawal still owed goes up before any moment
        const item: PendingMoment = {
          clientId: newId(), taps: s.taps, contextKey: s.contextKey, clientAt: now().toISOString(), tz: zone(),
          ...(direct ? { sent: true as const } : {}), ...(reachable() ? {} : { offline: true as const }),
        };
        const words = s.grantId ? s.ownWords : NO_WORDS;
        const retried = s.saveBlocked;
        let refused = false;
        const who = accountId();
        // RA-A4: on the phone first, with its words, so an app that closes while it is being sent loses nothing; the same
        // client id makes a second send safe.
        setS((st) => ({ taps: [], lastMood: meanOf(st.taps), firstRun: false, pendingMoments: st.pendingMoments.concat(item) }));
        const onPhone = keepPending();
        if (onPhone) attachWords(item.clientId, words);
        firstRunOver();
        if (direct) {
          const r = await sendNote(item);
          if (disposed || accountId() !== who) return; // left meanwhile: the queue on the phone is its account's
          if (takenBack.has(item.clientId)) { if (r.ok) await unsave(item.clientId, r.data.momentId); else owedNow(); return; }
          if (r.ok) {
            arrived.set(item.clientId, r.data.momentId);
            if (onPhone) kept()?.move(item.clientId, r.data.momentId); else attachWords(r.data.momentId, words);
            setS((st) => ({ saveBlocked: false, pendingMoments: st.pendingMoments.filter((m) => m.clientId !== item.clientId) }));
            keepPending();
            madeOne();
            toast(retried ? 'save.done' : 'toast.savedOnline');
            return;
          }
          refused = refusedForGood(r);
          if (notSaved(r)) markItem(item.clientId, { sent: undefined, ...(refused ? { refused: true as const } : {}) }); // MB-861: its first try, answered: it is not there
          else if (unanswered(r)) markItem(item.clientId, { offline: true }); // the line was gone: it goes up when it is back
        }
        if (!onPhone && !keepPending()) {
          // L913, L1369: the phone has no room, so the moment would be lost with the app: it is not called saved, and the
          // points go back on the board.
          setS((st) => ({
            pendingMoments: st.pendingMoments.filter((m) => m.clientId !== item.clientId),
            taps: st.taps.length ? st.taps : item.taps, saveBlocked: true,
          }));
          toast(retried ? 'save.stillNoSpace' : 'save.noSpace');
          return;
        }
        if (!onPhone) attachWords(item.clientId, words);
        setS({ saveBlocked: false });
        owedNow();
        toast(refused ? 'toast.savedPhoneOnly' : retried ? 'save.done' : reachable() && get().withdrawPending ? 'toast.savedAfterWd' : 'toast.savedOffline');
      },

      async retrySave() { if (get().saveBlocked) await get().saveMoment(); },

      async retryDeletes() {
        if (!get().pendingDeletes.length) return;
        await get().flushPending();
        toast(get().pendingDeletes.length ? 'mdel.notYet' : 'mdel.serverToo');
      },

      async flushPending() {
        flushTries = 0; // a trigger from outside (boot, sign-in, a reconnect) starts the backoff again
        await flushOnce();
        armFlush();
      },

      queueReport(r) {
        const st = get();
        if (!st.pendingReports.some((x) => sameReport(x, r)) && st.pendingReports.length >= REPORTS_HELD_MAX) return false;
        const item: PendingReport = { momentId: r.momentId, sentenceKey: r.sentenceKey, reason: r.reason, lang: r.lang, ...(r.notBefore !== undefined ? { notBefore: r.notBefore } : {}) };
        // A repeat of a waiting sentence keeps the first: the server keeps the first reason too (H-13).
        if (!st.pendingReports.some((x) => sameReport(x, r))) {
          setS({ pendingReports: st.pendingReports.concat(item) });
          // MB-824: no room on the phone: it would be lost with the app, so it is not taken and nothing is promised.
          if (!keepPending()) { setS({ pendingReports: st.pendingReports }); return false; }
        }
        armFlush();
        return true;
      },

      async editPlan(fn) { return queueEdit(fn); },

      async steer(dir) {
        const s = get();
        if (s.set.phase !== 'playing' || !s.set.setId) return;
        if (!s.online) { toast('steer.offline'); return; }
        if (s.serverDown) { toast('steer.server'); return; }
        if (s.set.steer.waiting === dir) { toast(landsLater(s.set) ? 'steer.already.later' : 'steer.already'); return; }
        if (steering === dir) return;
        steering = dir;
        const press = { setId: s.set.setId, dir, track: s.set.trackIndex };
        const again = lostSteer && lostSteer.setId === press.setId && lostSteer.dir === dir && lostSteer.track === press.track ? lostSteer.reqId : null;
        const reqId = again ?? newId();
        const ack = await svc.set.steer(press.setId, dir, leftOfSong(s, now().getTime()), reqId).finally(() => { if (steering === dir) steering = null; });
        lostSteer = !ack.ok && ['CLIENT_TIMEOUT', 'DISCONNECTED', 'SERVER_ERROR'].includes(ack.code) ? { ...press, reqId } : null;
        if (!ack.ok) {
          toastRefused(press.setId, ack.code, 'offer.toast.notApplied');
          return;
        }
        const fromIndex = ack.fromIndex ?? press.track + (ack.appliesFrom === 'after_next' ? 2 : 1);
        dispatch({ type: 'steer_applied', dir, appliesFrom: ack.appliesFrom, fromIndex, changed: ack.changed });
        if (get().set.setId !== press.setId || get().set.phase !== 'playing') return;
        if (ack.changed === false) toast('steer.toast.kept');
        else if (landsLater(get().set)) toast(dir < 0 ? 'steer.toast.later.softer' : 'steer.toast.later.livelier');
        else toast(dir < 0 ? 'steer.toast.softer' : 'steer.toast.livelier');
      },

      async pause() {
        const id = get().set.setId;
        // Spotify did not answer (App Remote lost its link): nothing changed, so nothing is reported as paused.
        ownControl = true;
        latePause = null;
        let noAnswer = false as boolean;
        const asked = () => svc.player.pause().catch((e: unknown) => { 
          noAnswer = (e as { code?: unknown } | null)?.code === NO_ANSWER;
          if (noAnswer && !get().player.playing) return; // RA-B22: Spotify's own report said it already: it is paused
          throw e;
        });
        const done = await playerDid(asked).finally(() => { ownControl = false; });
        if (!done) {
          if (noAnswer && id) latePause = { setId: id, until: lockClock() + LATE_PAUSE_MS };
          return;
        }
        if (!id || get().set.phase !== 'playing') return;
        extOver();
        svc.set.playback(id, 'paused', now().toISOString());
        startPauseTimer(id);
      },
      dispose() {
        hcLetGo?.();
        unVersion?.();
        unOutbox?.();
        unSent?.();
        unWithdrawal?.();
        unLegal?.();
        unBody?.();
        unForeground?.();
        unLockRemoved?.();
        unLive?.();
        unImport?.();
        unMaking();
        unLeft();
        unLetGo();
        holdImport(false);
        unNet?.();
        clearStart();
        stopRedo();
        unPlayer();
        unSound?.();
        unDemand?.();
        unPlaysOn?.();
        unWarm?.();
        stopNoteTimers();
        unSet();
        downTimer = stopTimer(downTimer);
        paused = null; // its end stays on the phone (MB-709)
        clearPause();
        clearWatchdog();
        stopBuildTimers();
        disposed = true;
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
        try { svc.player.dispose?.(); } catch { /* already released */ }
        try { svc.close?.(); } catch { /* already closed */ }
      },
      async playHere() {
        ownControl = true;
        const done = await safe(svc.player.playHere?.() ?? Promise.resolve(false), false).finally(() => { ownControl = false; });
        toast(done ? 'play.resumedHere' : 'play.noControl');
      },
      async resume() {
        if (overdue()) { await pressLate(); return; } // music that plays already needs no "continue"
        if (sound === 'elsewhere') { await get().playHere(); return; } // "לנגן כאן": it plays already, only not here
        const id = get().set.setId;
        // Prototype :761, :925: "continue" on one of these notes says where the music goes on; the person's own pause says nothing.
        const stopped = ['ext', 'spclosed', 'fail'].includes(get().playIssue ?? '');
        ownControl = true;
        latePause = null;
        const done = await playerDid(() => svc.player.resume()).finally(() => { ownControl = false; });
        // Nothing plays yet (Spotify did not answer, or the song could not be started): the set is still paused, and its timer goes on.
        if (!done || !get().player.playing) return;
        clearPause();
        extOver();
        if (id && get().set.phase === 'playing') svc.set.playback(id, 'playing', now().toISOString());
        if (stopped) toast('play.resumedHere');
      },
      async next() {
        if (get().set.phase !== 'playing' || (overdue() && (await pressLate()))) return;
        toast(get().online ? 'play.skipToast' : 'play.skipOffline');
        await svc.player.next();
      },
      async previous() {
        if (get().set.phase !== 'playing' || (overdue() && (await pressLate()))) return;
        await svc.player.previous();
      },

      async endSet(reason, at) {
        const s = get();
        const { setId } = s.set;
        if ((s.set.phase !== 'playing' && s.set.phase !== 'ready') || !setId || endingSet === setId) return;
        endingSet = setId;
        clearPause();
        // The music stops at once: the server's answer can take ACK_TIMEOUT_MS.
        let stopped: Promise<unknown> | null = null;
        if (reason !== 'completed') {
          endingAt = s.player;
          stopped = stopMusic();
        }
        const who = accountId();
        // MB-839: with no connection nobody will answer, so the set is over here at once; its end is owed with its time, and
        // sent when the line is back. MB-486: a server that says nothing for END_WAIT_MS is the same. An answer that comes
        // later may meet another set here: it clears the mark of its own set only, and asks its question only of that set.
        const on = reachable();
        const sent = sendEnd(setId, reason, on ? at : at ?? now().toISOString()).then((ack) => {
          if (ack.ok && !disposed && accountId() === who && markedSet() === setId) rememberSet(null);
          return ack;
        });
        const ack = on ? await within(sent, END_WAIT_MS, () => null) : null;
        if (!on) dispatch({ type: 'ended', fitAsk: false });
        if (!on && stopped) await within(stopped, STOP_WAIT_MS, () => undefined);
        const own = endingSet === setId;
        const last = own ? endingAt : null;
        if (own) { endingAt = null; endingSet = null; }
        if (get().set.setId === setId) {
          if (last && last.index < 0) setS({ player: last });
          if (on) dispatch({ type: 'ended', fitAsk: ack?.ok ? ack.fitAsk : false });
        }
        if (!ack) void sent.then((late) => { if (!disposed && accountId() === who && late.ok && late.fitAsk) dispatch({ type: 'fit_due', setId }); });
        else if (stopped) await within(stopped, STOP_WAIT_MS, () => undefined); // its second try goes on by itself (MB-498)
      },

      async endOrphan() {
        const left = get().orphanSet;
        if (!left) return;
        pressed();
        const { at, songs } = heardOf(left);
        const ack = await svc.set.end(left, 'user_stopped', at);
        // As after the H-03 read: a store that ended, or a mark that changed, while the answer was out is not this end's.
        if (disposed || get().orphanSet !== left) return;
        // RA-31: the server saying it holds no such set, or that the set no longer plays, is the end done.
        const done = ack.ok || ack.code === 'SET_NOT_FOUND' || ack.code === 'SET_NOT_PLAYING';
        if (!done) {
          console.warn('[koko] endOrphan refused', ack.code); // the code only: never the set or the account
          if (ack.code === 'CLIENT_TIMEOUT' || ack.code === 'DISCONNECTED') { toast('play.noEndOffline'); return; }
          // Any other refusal: the server's word (H-03) decides whether a set is still there to end.
          const r = await svc.plan.set(left);
          if (disposed || get().orphanSet !== left) return;
          const gone = (r.ok && r.data.status !== 'playing') || (!r.ok && r.status === 404 && r.code === 'NOT_FOUND');
          if (!gone) { toast('play.noEnd'); return; }
        }
        ends.settle(accountId(), left);
        rememberSet(null);
        givesWay = left;
        gaveWay(left, songs);
        setS({ orphanSet: null, bgKilled: null });
        toast('play.endedOther');
        otherOver();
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
        pressed();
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
        // RA-19: the server holds no such offer (any more), so the card would answer nothing: it goes, as an offer that ends does.
        else if (OFFER_OVER.includes(ack.code)) dispatch({ type: 'offer_cleared', offerId: o.offerId });
      },

      async answerOffer(accept) {
        const s = get();
        const o = s.set.offer;
        if (!o || !s.set.setId) return;
        const setId = s.set.setId;
        const ack = await svc.offers.answer(setId, o.offerId, accept, leftOfSong(s, now().getTime()));
        if (!ack.ok) {
          dispatch({ type: 'offer_cleared', offerId: o.offerId });
          toastRefused(setId, ack.code, 'lock.continues');
          return;
        }
        dispatch({ type: 'offer_answered', offerId: o.offerId, accept: ack.accept, applied: ack.applied, changed: ack.changed });
        const start = o.dir === 'slower_rise';
        if (ack.accept && ack.applied === false) toast(start ? 'offer.toast.startNo' : 'offer.toast.notApplied'); // BE-805
        // BE-869: the songs are said to change only when the server says they do; `false` says what is true, and no word says nothing of them.
        else if (ack.accept && ack.changed === false) toast('steer.toast.kept');
        else if (ack.accept && ack.changed !== true) toast('offer.toast.accepted');
        // MB-762: from the song after the next one, unless that song came while the answer was on its way.
        else if (ack.accept) toast(start ? 'offer.toast.startOk' : ack.appliesFrom === 'after_next' && get().set.trackIndex === s.set.trackIndex ? 'offer.toast.later' : 'offer.toast.ok');
        else toast(start ? 'offer.toast.startNo' : o.isLast ? 'offer.toast.noLast' : 'offer.toast.no');
      },

      async loadMoments(quiet) {
        if (quiet && get().moments.state !== 'idle') { missed.delete('moments'); return; } // the archive has read it, or is reading it
        if (quiet && !reachable()) { missed.add('moments'); return; }
        momentsRead += 1;
        const mine = momentsRead;
        const who = accountId();
        const madeBefore = made;
        if (!quiet) setS((st) => ({ moments: { ...st.moments, state: 'loading' }, momentsMore: 'idle' }));
        const clean = hrGate();
        const r = await svc.moments.list();
        if (mine !== momentsRead || disposed || accountId() !== who) return; // a newer read, or the person left (RA-5)
        const unread = !r.ok || !Array.isArray(r.data?.items);
        missed.delete('moments');
        if (unread && quiet) { noteWait(r); if (mayPass(r)) { missed.add('moments'); armRedo(); } return; }
        if (!r.ok || unread) { setS((st) => ({ moments: { ...st.moments, state: 'error' } })); return; }
        const { next } = r.data;
        const first = r.data.items.map(clean);
        // C-4: the older pages already read stay, when the newest page still joins them; else a gap would be hidden.
        const held = get().moments.items;
        const ids = new Set(first.map((m) => m.momentId));
        const older = next !== null && held.some((m) => ids.has(m.momentId)) ? held.filter((m) => !ids.has(m.momentId) && Date.parse(m.createdAt) < Date.parse(next)) : [];
        const items = stillThere([...first, ...older]);
        if (!items.length && made !== madeBefore) { if (!quiet) await get().loadMoments(); return; } // RA-1: one was made while this was out
        setS((st) => ({ moments: { state: items.length ? 'list' : 'empty', items }, momentsNext: older.length ? st.momentsNext : next }));
        if (items.length && get().firstRun) { firstRunOver(); setS({ firstRun: false }); } // moments made on another phone, or before a sign-out
      },

      async loadMoreMoments() {
        const { momentsNext: from, momentsMore: more, moments } = get();
        if (!from || more === 'loading' || moments.state === 'loading') return;
        const mine = momentsRead;
        const who = accountId();
        setS({ momentsMore: 'loading' });
        const clean = hrGate();
        const r = await svc.moments.list(from);
        if (mine !== momentsRead || disposed || accountId() !== who) return;
        if (!r.ok) { setS({ momentsMore: 'error' }); return; }
        setS((st) => {
          const ids = new Set(st.moments.items.map((m) => m.momentId));
          const items = stillThere(st.moments.items.concat(r.data.items.filter((m) => !ids.has(m.momentId)).map(clean)));
          return { moments: { state: items.length ? 'list' : 'empty', items }, momentsNext: r.data.next, momentsMore: 'idle' };
        });
      },

      async openMoment(momentId) {
        setS({ sheet: { kind: 'moment', momentId }, momentDetail: null, momentView: 'loading', momentWords: kept()?.get(momentId) ?? null, fitEdit: null });
        const clean = hrGate();
        const r = await svc.moments.get(momentId);
        const sh = seen().sheet;
        if (sh?.kind !== 'moment' || sh.momentId !== momentId) return; // RA-11
        if (r.ok) { setS({ momentDetail: clean(r.data), momentView: 'ready' }); if (r.data.tracks?.length) void get().loadMomentTitles(momentId); }
        else if (r.status === 404 || r.code === 'NOT_FOUND') { unmark(momentId); setS({ momentView: 'gone' }); }
        else setS({ momentView: 'error' });
      },

      async loadMomentTitles(momentId) {
        if (!titlesOpenFor(momentId)) return;
        setS({ momentTitles: { ...NO_MOMENT_TITLES, momentId, state: 'loading' } });
        const r = await svc.moments.tracks(momentId, 0);
        if (get().momentTitles.momentId !== momentId || get().momentTitles.state !== 'loading') return; // closed, or another look began
        if (r.ok) {
          setS({ momentTitles: { momentId, state: 'ready', tracks: r.data.tracks, total: r.data.total, next: r.data.next, loadingMore: false, complete: r.data.complete, failure: null, retryAfterSec: r.data.retryAfterSec } });
        } else {
          setS({ momentTitles: { ...NO_MOMENT_TITLES, momentId, state: 'failed', failure: titlesFailure(r), retryAfterSec: r.retryAfterSec ?? null } });
        }
      },

      async moreMomentTitles() {
        const t = get().momentTitles;
        const momentId = t.momentId;
        if (momentId === null || t.state !== 'ready' || t.next === null || t.loadingMore) return;
        setS({ momentTitles: { ...t, loadingMore: true } });
        const r = await svc.moments.tracks(momentId, t.next);
        const now = get().momentTitles;
        if (now.momentId !== momentId || !now.loadingMore) return;
        // A page that fails keeps what is shown: the next page is still next, and "more" can be asked again.
        if (!r.ok) { setS({ momentTitles: { ...now, loadingMore: false } }); return; }
        setS({ momentTitles: { ...now, tracks: [...now.tracks, ...r.data.tracks], total: r.data.total, next: r.data.next, loadingMore: false, complete: now.complete && r.data.complete, retryAfterSec: r.data.retryAfterSec } });
      },

      async retune(momentId) {
        const st = get();
        const known = st.momentDetail?.momentId === momentId ? st.momentDetail : st.moments.items.find((m) => m.momentId === momentId);
        const got = known ? null : await svc.moments.get(momentId);
        const m = known ?? (got?.ok ? got.data : null);
        if (!m) return 'gone';
        if (!m.taps.length) return 'no_points';
        cancelAfter();
        setS({ taps: m.taps.slice(), contextKey: m.contextKey, screen: 'session', sheet: null });
        // L814: the direction is Kokonada's again and the one-time styles go; said only once the server kept it.
        const reset = (p: NextPlan): NextPlan => ({ ...withDir(p, 'auto'), oneShot: { ...p.oneShot, styles: null } });
        let r = await editStyles(reset);
        if (r === 'conflict') r = await editStyles(reset);
        toast(r === 'ok' ? 'moment.retuned' : 'plan.notSaved');
        return 'ok';
      },

      fitEditOpen(momentId) { setS({ fitEdit: { momentId, fit: null, reasons: [], saving: false } }); },
      async fitEditPick(fit) {
        const e = get().fitEdit;
        if (!e || e.saving) return;
        setS({ fitEdit: { ...e, fit, reasons: [] } });
        if (fit === 'yes') await saveFitEdit();
      },
      fitEditReason(r) {
        const e = get().fitEdit;
        if (!e || e.saving) return;
        setS({ fitEdit: { ...e, reasons: e.reasons.includes(r) ? e.reasons.filter((x) => x !== r) : e.reasons.concat(r) } });
      },
      async fitEditSave() { await saveFitEdit(); },
      fitEditClose() { setS({ fitEdit: null }); },

      async likeStyle(k) { return editStyles((p) => (p.persistent.excludeStyles.includes(k) ? p : toggleLike(p, k))); },
      async excludeStyle(k) { return editStyles((p) => (p.persistent.styles.includes(k) ? p : toggleNo(p, k))); },

      async toggleAppLock() { await get().confirmDevice(get().appLock.on ? 'lockoff' : 'lockon'); },
      setLockAfter(k) { keepLock({ ...get().appLock, after: k }); },

      cancelAfterMode() {
        if (!get().afterMode) return;
        cancelAfter();
        setS({ screen: 'playing', sheet: null });
        toast('toast.afterCancelled');
      },
      async reminderOff() { await get().setPrefs({ reminder: false }); toast('notif.reminderOff'); },

      coachNext() { if (get().coachAck >= 2) coachSeen(); else setS({ coachAck: 2 }); },
      coachSkip() { coachSeen(); },

      async retryStart() {
        if (get().startDown !== 'down') return;
        setS({ startDown: 'retrying' });
        await get().boot();
        if (get().startDown === 'down') toast('down.stillDown');
      },
      continueWithoutServer() { clearStart(); setS({ startDown: 'no', downKind: 'server' }); },

      showToast(key, vars) { toast(key, vars); },
      clearToast(id) { if (get().toast?.id === id) setS({ toast: null }); },

      setGrant(grantId) { consentMoves += 1; setS({ grantId, consentRecord: 'granted' }); takeLive(); },

      async giveConsent() {
        return givingOnce(`${accountId()}|${withdrawals}`, async () => {
          if (!reachable()) return 'offline';
          // The owed withdrawal of the older consent goes first: sent after the new one, it would speak of it too (P4).
          const old = get().withdrawPending;
          if (old && !(await saving.run(() => settleWithdrawal(old)))) { toast('connect.afterWd'); return 'error'; }
          const g = svc.grantConsent ? await saving.run(svc.grantConsent) : null;
          if (!g) { toast('consent.notSaved'); return 'error'; }
          missed.delete('consent');
          consentMoves += 1;
          setS({ grantId: g, consentOutdated: false, consentRecord: 'granted' });
          noteWithdraw(NO_WITHDRAW_NOTES);
          takeLive();
          // The consent was asked for by Health Connect or the strap: go back to where it started and go on.
          const { consentIntent: intent, consentFrom: from } = get();
          if (intent) {
            setS({ consentIntent: null, consentFrom: null, screen: from ?? 'connect' });
            await (intent === 'hc' ? startHc() : startStrap());
          }
          return 'ok';
        });
      },

      async withdrawConsent() {
        return withdrawingOnce(`${accountId()}|${get().grantId ?? get().withdrawPending}`, async () => {
          const waited = !get().grantId && !!get().withdrawPending;
          const g = get().grantId ?? get().withdrawPending;
          consentMoves += 1;
          withdrawals += 1;
          // Readings stop on the phone at once, whatever the network says (prototype A.wdnext, PURGEHR).
          dispatch({ type: 'consent_withdrawn' });
          // L657: the words already kept with a moment stay their 30 days (they are not health data the server has); the field
          // closes, and what was typed and not kept goes.
          closeWords();
          setS({ grantId: null, bodyState: null, liveHr: null, withdrawPending: g, pulse: { state: 'idle', data: null } });
          clearHr();
          dropHealthReports();
          void safe(svc.stopHealth?.() ?? Promise.resolve(), undefined);
          if (!g) return 'done';
          if (!waited) noteWithdraw({ ...NO_WITHDRAW_NOTES, withdrawSince: now().toISOString() }); // MB-826: dated by the press, not by a send
          owe(g); // kept in the encrypted store until the server took it: survives a sign-out, a remote end, a kill
          if (!reachable()) { toast('wd.offlineDone'); return 'pending'; }
          const r = await sendWithdraw(g);
          if (!r.ok) { toast(get().online ? 'wd.retryServer' : 'wd.retryOffline'); owedNow(); return 'pending'; }
          if (get().withdrawPending === g) withdrawSettled(waited, r.data.erasure === 'done'); // a newer one may be owed by now
          owedNow(); // the moments that waited for it
          // An erasure step that failed is owed by the server's sweep; it is never reported as done (spec r15).
          if (r.data.erasure !== 'done') { toast('wd.retryServer'); return 'erasure_pending'; }
          toast('wd.done');
          return 'done';
        });
      },

      async loadLearned() {
        // An answer already held ("empty" too) stays on the screen while it is read again: no skeleton, and the reset button stays.
        setS((st) => ({ learned: { ...st.learned, state: st.learned.state === 'idle' || st.learned.state === 'error' ? 'loading' : st.learned.state } }));
        const r = await svc.learned.get();
        if (!r.ok) { setS((st) => ({ learned: { ...st.learned, state: 'error' } })); return; }
        const facets = r.data.facets.filter((f) => !get().pendingForgets.includes(f.facetKey)); // asked to be forgotten, on its way
        setS({ learned: { state: facets.length ? 'list' : 'empty', facets, resetAt: r.data.resetAt } });
      },

      async forgetFacet(facetKey) {
        if (!reachable()) { toast('learned.offline'); return; }
        const r = await svc.learned.forget(facetKey);
        // No answer at all: the line dropped, so the request is owed and sent again (H-10 may repeat). A refusal is said (SEC-378-6).
        const lost = !r.ok && r.status === undefined && !r.malformed;
        if (!r.ok && !lost) { toast('learned.forgetFailed'); return; }
        if (lost) {
          setS((st) => ({ pendingForgets: st.pendingForgets.includes(facetKey) ? st.pendingForgets : st.pendingForgets.concat(facetKey) }));
          keepPending();
          owedNow();
        }
        setS((st) => {
          const facets = st.learned.facets.filter((f) => f.facetKey !== facetKey);
          return { learned: { ...st.learned, facets, state: facets.length ? 'list' : 'empty' } };
        });
        toast(lost ? 'learned.forgetOwed' : 'learned.forgotten');
      },

      async resetLearned() {
        if (!reachable()) { toast('learned.offline'); return; }
        const r = await svc.learned.reset();
        // An erasure request the server did not take is said so, never dropped silently (SEC-378-6).
        if (!r.ok) { toast('lrnreset.failed'); return; }
        setS({ learned: { state: 'empty', facets: [], resetAt: now().toISOString() }, sheet: null, pendingForgets: [] });
        keepPending();
        toast('lrnreset.done');
      },

      async deleteMoment(momentId, opts) {
        const forget = opts?.forget ?? true;
        const finish = async () => {
          const st = seen();
          erased.add(momentId);
          kept()?.remove(momentId); // the words kept with it go with it (L1251)
          if (get().pendingReports.some((x) => x.momentId === momentId)) { setS((s0) => ({ pendingReports: s0.pendingReports.filter((x) => x.momentId !== momentId) })); keepPending(); } // BE-848
          unmark(momentId);
          setS({
            momentWords: null, fitEdit: st.fitEdit?.momentId === momentId ? null : st.fitEdit,
            moments: { ...st.moments, items: st.moments.items.filter((m) => m.momentId !== momentId) },
            sheet: st.sheet?.kind === 'moment' && st.sheet.momentId === momentId ? null : st.sheet,
            lastSetMomentId: st.lastSetMomentId === momentId ? null : st.lastSetMomentId,
          });
          // The set playing from this moment stops (prototype A.mdelgo, mdel.stopsSet).
          if (st.set.momentId === momentId) {
            dispatch({ type: 'reset' });
            setS({ taps: [] });
            await within(stopMusic(), STOP_WAIT_MS, () => undefined);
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
        const asked = spotifyMoves;
        const [sp, av, g, strap, ntf, installed, blocked] = await Promise.all([
          safe<Awaited<ReturnType<DeviceServices['spotify']['status']>> | null>(d.spotify.status().catch((e: unknown) => { noteWait(e as { status?: number; retryAfterSec?: number }); return null; }), null),
          safe(d.healthConnect.availability(), 'unknown' as HcAvailability),
          safe(d.healthConnect.granted(), 'none' as HcGrant),
          safe(d.strap.current(), null),
          safe(d.notifications.state(), { enabled: false, channelBlocked: false }),
          safe(d.spotify.installed(), null),
          safe(d.strap.blocked?.() ?? Promise.resolve(false), false),
          loadPrefs(d),
        ]);
        if (sp) missed.delete('spotify'); else { missed.add('spotify'); armRedo(); } // no answer is not "not connected"
        // A link made or taken away here since, or a disconnect still owed, is newer than the server's word (MB-807).
        const word = asked === spotifyMoves && !get().spotifyOwed ? sp : null;
        setS((st) => ({
          device: {
            ...st.device, loaded: true, spotify: word ? word.status : st.device.spotify, spotifyRecent: word ? word.recentlyDisconnected : st.device.spotifyRecent, spotifyInstalled: installed,
            hcAvailability: av, ...sourcesOf(st.device, g, strap, blocked),
            notif: { enabled: ntf.enabled, channelBlocked: ntf.channelBlocked, denied: !ntf.enabled && (st.device.notif.denied || !!svc.local?.getItem(NTF_ANSWERED_KEY)) },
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
        // MB-807: the owed disconnect goes before the new link, never after it: it would take the new one away.
        if (get().spotifyOwed) {
          const gone = await settleSpotify();
          if (mine !== spotifyWait) return;
          if (gone === 'superseded' && get().device.spotify === 'connected') { // MB-811: another phone's link is the connection
            setDevice({ spotifyFlow: 'idle' });
            setS({ sheet: null });
            toast('spotify.ok');
            return;
          }
          if (gone !== 'done' && gone !== 'superseded') { setDevice({ spotifyFlow: 'idle' }); toast('spoff.failed'); return; }
        }
        const r = await timer.during(() => safe(d.spotify.connect(), 'error' as const));
        if (mine !== spotifyWait) return; // the person left the wait; a late answer is dropped
        if (r === 'connected') {
          spotifyMoves += 1;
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
        if (get().device.spotifyFlow === 'waiting') svc.device?.spotify.cancel(); // MB-852: the way back is not waited for any more
        setDevice({ spotifyFlow: 'idle' });
        setS({ sheet: null });
      },

      async spotifyDisconnect() {
        const d = svc.device;
        if (!d) return 'failed';
        const who = accountId();
        const pressed = now().toISOString(); // before the wait for an answer: a link made elsewhere meanwhile is newer (MB-811)
        // Sent at once it says nothing about its time: the server's own clock is the time of the press.
        const direct = reachable();
        if (direct) { unlinking = { who, pressed }; keepPending(); }
        const r = direct ? await safe<SpotifyDisconnectResult>(d.spotify.disconnect(), 'failed') : 'queued';
        unlinking = null;
        if (disposed || accountId() !== who) return 'failed'; // still on the phone, for its own account
        if (direct && r !== 'queued') keepPending();
        if (r !== 'done' && r !== 'queued') { toast('spoff.failed'); return 'failed'; }
        spotifyMoves += 1;
        if (r === 'queued') { // on the phone first, for this account, until the server took it (MB-807)
          setS({ spotifyOwed: pressed });
          keepPending();
        }
        // The music stops now and a set playing from it ends (prototype A.spotoff).
        const st = get().set;
        clearPause();
        const stopped = (async () => svc.player.stop())().then(() => true, () => false);
        await within(stopped, STOP_WAIT_MS, () => undefined);
        if ((st.phase === 'playing' || st.phase === 'ready') && st.setId) {
          const end = sendEnd(st.setId, 'user_stopped');
          if (r === 'done') await end; // with no connection it is owed, like the disconnect
        }
        dispatch({ type: 'reset' });
        setDevice({ spotify: 'not_connected', spotifyRecent: true, spotifyFlow: 'idle', spotifyPremium: null });
        setS({ sheet: null });
        toast(r === 'queued' ? 'spoff.queued' : 'spoff.done');
        void stopped.then((ok) => { if (!ok && !disposed) toast('play.noControl'); }); // MB-851: last, so the line above does not hide it
        if (r === 'queued') owedNow();
        return r;
      },

      async spotifyOpenApp(uri) { timer.mark(); await svc.device?.spotify.open(uri); },
      async spotifyOpenDoor() {
        timer.mark();
        const { setId } = get().set;
        await svc.device?.spotify.open(setId && playlistOf?.setId === setId ? playlistOf.uri : SPOTIFY_HOME);
      },

      async spotifyWake() {
        // A pressed connect wakes Spotify and may show its one-time sign-in (MB-478); linked, the set is built and
        // played again. Not installed: its Play listing (the device layer opens it only then). Otherwise it says so.
        // A1: one press at a time; the screen shows it pending.
        if (get().spotifyWaking) return;
        if (spotifyOff(get().device)) { get().spotifyOpen(); return; } // MB-791: awake or not, there is no link to play with
        setS({ spotifyWaking: true });
        const asked = get().set.reqId;
        try {
          const r = svc.player.connect ? await timer.travel(safe(svc.player.connect({ interactive: true }), 'failed' as const)) : 'failed';
          if (r === 'connected') {
            // RA-A8: only for the person still at the failed set they pressed it on; one who left is not pulled back.
            const st = get().set;
            if (st.phase === 'failed' && st.reqId === asked && seen().screen === 'genesis') await get().retryBuild();
            return;
          }
          // A3: each answer its own line; the Play listing only after saying Spotify is not on this phone.
          if (r === 'needs_sign_in') { toast('play.wake.signIn'); return; }
          if (r === 'not_installed') { toast('play.wake.notInstalled'); timer.mark(); await svc.device?.spotify.open(); return; }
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
        hcRequests += 1;
        const mine = hcRequests;
        const g = await timer.during(() => safe(d.healthConnect.request(decision), 'error' as HcGrant));
        // C3: a request that failed is not a refusal: nothing is counted toward Android's two sheets.
        if (g === 'error') { toast('connect.hc.error'); return; }
        if (g === 'none' && mine !== hcRequests) return;
        if (g === 'none') setDevice({ hcGrant: 'none', hcDenied: true, hcDenials: get().device.hcDenials + 1 });
        else {
          setDevice({ hcGrant: g, hcDenied: false, hcDenials: 0, hcLost: false });
          void safe(svc.health?.linked() ?? Promise.resolve(), undefined);
          if (g === 'all') toast('connect.hc.ok');
        }
      },

      async hcDisconnect() {
        const d = svc.device;
        if (!d) return;
        const ok = await safe(d.healthConnect.disconnect(), false);
        // RA-A14: the reads are off whether or not Health Connect took the permissions back, and the row says so; a
        // revoke that failed keeps the dialog, to try again.
        setDevice({ hcGrant: 'none', hcLost: false, hcDenied: false, hcDenials: 0 });
        if (ok) setS({ sheet: null });
        void safe(svc.health?.changed() ?? Promise.resolve(), undefined);
        toast(ok ? 'hcd.done' : 'spoff.failed');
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
        // Paired on this phone already, by another account: this one's press links it, and Android has nothing to ask.
        const paired = svc.health && !svc.health.isLinked() ? await safe(d.strap.current(), null) : null;
        const r = paired ?? await timer.during(() => safe(d.strap.associate(decision), 'cancelled' as const));
        if (typeof r === 'object') {
          setDevice({ strap: { name: r.name, state: 'idle' } });
          void safe((svc.health?.linked() ?? Promise.resolve()).then(readSources), undefined);
          toast('connect.strap.toast');
        } else setDevice({ strap: { name: get().device.strap.name, state: r === 'unsupported' ? 'unsupported' : 'notFound' } });
      },

      async strapLocationOk() {
        const d = svc.device;
        if (!d) return;
        const ok = await timer.during(() => safe(d.strap.requestLocation(), false));
        setS({ sheet: null });
        if (ok) await searchStrap();
      },

      async strapForget() {
        const d = svc.device;
        if (!d) return;
        // RA-B17: Android kept the pairing, so the strap is still read: it keeps its name, and the press failed.
        if (!(await safe(d.strap.forget(), false))) { toast('spoff.failed'); return; }
        setDevice({ strap: { name: null, state: 'idle' }, strapBlocked: false, strapSeenAt: null });
        void safe(svc.health?.changed() ?? Promise.resolve(), undefined);
        toast('connect.strap.off');
      },

      ntfAsk(after) {
        // Prototype :1056: refused once, the reminder says where it is allowed instead of asking again.
        if (after === 'remind' && !get().device.notif.enabled && get().device.notif.denied) { toast('notif.offInSettings'); return; }
        setS({ sheet: { kind: 'ntfask', after } });
      },

      async ntfGo() {
        const after = afterOf();
        if (svc.device?.systemDialogs === 'illustrated') { setS({ sheet: { kind: 'ntfsys', after } }); return; }
        await get().ntfAnswer(undefined);
      },

      async ntfAnswer(decision) {
        return askingOnce(`${accountId()}`, async () => {
          const d = svc.device;
          if (!d) return;
          const after = afterOf();
          const granted = await timer.during(() => safe(d.notifications.request(decision), false));
          const st = await safe(d.notifications.state(), { enabled: granted, channelBlocked: false });
          svc.local?.setItem(NTF_ANSWERED_KEY, '1');
          setDevice({ notif: { enabled: st.enabled, channelBlocked: st.channelBlocked, denied: !granted } });
          setS({ sheet: null });
          if (!granted) { toast('notif.denied'); return; }
          if (after === 'bg') { toast('bgi.toastYes'); return; }
          const key = after === 'remind' ? 'reminder' : after === 'req' ? 'notifyRequestDone' : after === 'ready' ? 'notifySetReady' : null;
          if (key) await get().setPrefs({ [key]: true } as Partial<Prefs>);
          if (after === 'remind') toast('notif.reminderOn');
        });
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
        const d = svc.device;
        prefsMoves += 1;
        setDevice({ prefs: { ...get().device.prefs, ...patch } });
        if (d && !prefsRead) {
          earlyPrefs = { ...earlyPrefs, ...patch };
          const early = earlyPrefs;
          const p = await safe<Prefs | null>(d.prefs.load(), null);
          // A later change carries this one, or the person left; unreadable, it is kept for the next read, never written over them.
          if (early !== earlyPrefs || !p) return;
          prefsRead = true;
          earlyPrefs = {};
          setDevice({ prefs: { ...p, ...early } });
        }
        await safe(d?.prefs.save(get().device.prefs) ?? Promise.resolve(), undefined);
      },

      async bgToggle() {
        if (get().device.prefs.bgOffers) { await get().setPrefs({ bgOffers: false }); return; }
        // Prototype :1066: a consent of an earlier wording is given again first.
        if (get().consentOutdated) { toast('bgi.consentFirst'); get().openDoc('what'); return; }
        setS({ sheet: { kind: 'bgintro' } });
      },

      async bgYes() {
        await get().setPrefs({ bgOffers: true });
        if (get().device.notif.enabled) { setS({ sheet: null }); toast('bgi.toastYes'); return; }
        if (get().device.notif.denied) { setS({ sheet: null }); toast('notif.denied'); return; } // answered already: not asked twice (:1061)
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
        const clean = hrGate();
        const r = await svc.moments.get(momentId);
        if (get().receipt.momentId !== momentId) return;
        if (r.ok) { setS({ momentDetail: clean(r.data), receipt: { momentId, back, state: 'ready' } }); if (r.data.tracks?.length) void get().loadMomentTitles(momentId); }
        else setS({ receipt: { momentId, back, state: r.status === 404 || r.code === 'NOT_FOUND' ? 'gone' : 'error' } });
      },

      openConsent(from) { setS({ consentFrom: from, consentIntent: null, screen: 'consent', sheet: null }); },

      async openNotifSettings() { timer.mark(); await safe(svc.device?.notifications.openSettings() ?? Promise.resolve(), undefined); },

      deletePending(clientId) {
        const again = takenBack.has(clientId);
        takenBack.add(clientId);
        const was = get().pendingMoments.find((m) => m.clientId === clientId);
        if (!was) { setS({ sheet: null }); if (!again) void deleteArrived(clientId); return; }
        // MB-737: it may be on the server already, or arrive there: the deletion is owed and on the phone before anything is sent.
        const owedToo: PendingDelete[] = was.sent ? [{ momentId: clientId, forget: true, note: was.clientAt ?? now().toISOString() }] : [];
        setS((st) => ({ pendingMoments: st.pendingMoments.filter((m) => m.clientId !== clientId), pendingDeletes: st.pendingDeletes.concat(owedToo), sheet: null }));
        keepPending();
        kept()?.remove(clientId);
        if (owedToo.length && !onTheWay.has(clientId)) owedNow();
        toast('pm.done');
      },
      ...createUpdateSlice({ svc, set: (p) => rawSet(p) }),
      // ── lane B: sign-in, account and privacy (accountSlice.ts) ──
      ...countSaving(createAccountSlice({
        svc, set: setS, get, toast, reachable, now,
        wipeLocal: async () => {
          clearPause();
          dispatch({ type: 'reset' });
          closeWords();
          wordsBox = null;
          tailOn = null; // the names of its songs are this person's too
          momentsRead += 1;
          youFrom = 'session';
          arrived.clear();
          forgetPrefs();
          forgetMarks();
          spotifyMoves += 1;
          downTimer = stopTimer(downTimer);
          lostAt = null;
          unsaid = null;
          try { if (svc.local) WordsStore.eraseAll(svc.local, null); } catch { /* the rest is still erased (MB-718) */ } // logout.body, remote.out.body: the words leave this phone
          if (svc.local?.getItem(COACH_DONE_KEY)) svc.local.setItem(COACH_DONE_KEY, COACH_LEFT);
          setS({
            firstRun: true, bgKilled: null, bgKilledPlaying: false, momentWords: null, momentView: 'idle', fitEdit: null, saveBlocked: false, liveHr: null, hcImport: 'idle',
            taps: [], lastMood: null, boardTaps: null, afterMode: false, contextKey: null, nextPlan: null, grantId: null, consentOutdated: false, bodyState: null, tracks: [],
            lastSetMomentId: null, moments: { state: 'idle', items: [] }, momentsNext: null, momentsMore: 'idle', momentDetail: null, momentTitles: NO_MOMENT_TITLES, pendingMoments: [], pendingDeletes: [], pendingForgets: [], pendingReports: [], offlineSaved: [], consentRecord: 'unknown', spotifyOwed: null,
            withdrawPending: null, ...NO_WITHDRAW_NOTES, orphanSet: null, learned: { state: 'idle', facets: [], resetAt: null },
            // SP-6: the body reading, the open receipt, the strap's name, the export and the emailed proof are this person's too.
            pulse: { state: 'idle', data: null }, receipt: { momentId: null, back: 'playing', state: 'idle' }, device: initialDevice(),
            ...NOTHING_DUE, exportView: NO_EXPORT, stepUp: null, stepUpToken: null, wdHeld: null, consentFrom: null, consentIntent: null,
            features: { hrOffers: false },
          });
          // An owed withdrawal is not forgotten here: it stays in the encrypted store for its account (SEC-378-2).
          // The on-phone settings and the Spotify disconnect time are the account's (SEC-378-5).
          // RA-A6: the player is told to stop first, and is not waited for past its limit: nothing it does holds up the erasing.
          const stopped = stopMusic(); // Spotify that did not pause is told, also after the sign-out (MB-498)
          await safe((async () => svc.device?.clearLocal())(), undefined);
          await within(stopped, STOP_WAIT_MS, () => undefined);
          setS({ player: NO_PLAYER, playClock: NO_CLOCK });
        },
        // MB-838: as endSet, for a person who leaves: no answer changes the screen or the next account's set, and Spotify is not waited for.
        endPlaying: async () => {
          const { phase, setId } = get().set;
          const who = accountId();
          if ((phase !== 'playing' && phase !== 'ready') || !setId) return;
          clearPause();
          const sent = sendEnd(setId, 'user_stopped'); // owed on the phone before it is sent
          dispatch({ type: 'ended', fitAsk: false }); // before the stop, whose report is then no pause of a set that plays
          void stopMusic(); // told if it fails: the screen of a waiting deletion has no player (MB-851)
          const ack = await sent;
          if (ack.ok && accountId() === who && markedSet() === setId) rememberSet(null);
        },
        onSignedIn: async () => {
          closed = false;
          if (get().appLock.on) markLock(true);
          const wd = owed();
          if (wd) setS({ withdrawPending: wd, grantId: get().grantId === wd ? null : get().grantId });
          setS({ ...readWithdrawInfo(svc.local, accountId()), consentRecord: readConsentRecord(svc.local, accountId()) });
          loadPending();
          await get().flushPending();
        },
        closeSession: () => {
          // The line closed by the person's own end is not a server that does not answer: the next sign-in may go out.
          closed = true;
          markLock(false); // nobody is signed in: the next start has nothing to lock
          void svc.phone?.clearShared?.().catch(() => undefined);
          clearStart();
          missed.clear();
          stopRedo();
          try { svc.close?.(); } catch { /* already closed */ }
          // The age check, the email form and what was being said (UI-978) belong to the person who left.
          setS({ toast: null, serverDown: false, startDown: 'no', downKind: 'server', minor: false, emailEntry: EMPTY_ENTRY });
        },
        forgetAccount: (id) => {
          svc.local?.removeItem(owedKey(id));
          if (svc.local?.getItem(OWED_LEFT_KEY)?.includes(JSON.stringify(id))) { svc.local.removeItem(OWED_LEFT_KEY); setS({ withdrawQueued: false }); }
          writeWithdrawInfo(svc.local, id, null);
          svc.local?.removeItem(pendingKey(id));
          svc.local?.removeItem(setKey(id));
          svc.local?.removeItem(setHeardKey(id));
          svc.local?.removeItem(endKey(id));
          svc.local?.removeItem(exportKey(id));
          svc.local?.removeItem(termsKey(id));
          svc.local?.removeItem(ONB_SEEN_KEY);
          svc.local?.removeItem(NTF_ANSWERED_KEY);
          svc.local?.removeItem(COACH_DONE_KEY);
          if (svc.local) WordsStore.eraseAll(svc.local, id);
        },
        keepReceipt: (id, held) => { if (held) svc.local?.setItem(deletionKey(id), JSON.stringify(held)); else svc.local?.removeItem(deletionKey(id)); },
        dropUnsent: () => {
          loadPending(); // what the phone holds, also when this start has not read it yet
          const { pendingMoments } = get();
          for (const m of pendingMoments) takenBack.add(m.clientId);
          // As deletePending: one that left for the server may be there, so its deletion is owed (MB-737).
          const owedToo = pendingMoments.filter((m) => m.sent && !m.refused).map((m): PendingDelete => ({ momentId: m.clientId, forget: true, note: m.clientAt ?? now().toISOString() }));
          // MB-856: a report that still waits goes the same way: the dialog said it will not be sent.
          setS((st) => ({ pendingMoments: [], pendingReports: [], pendingDeletes: st.pendingDeletes.concat(owedToo) }));
          keepPending();
        },
        whereNow: () => {
          const s = seen();
          // A gate, the build and the playing set belong to the session that ended: from them, the board.
          const screen: Screen = GATE_SCREENS.includes(s.screen) || s.screen === 'genesis' || s.screen === 'playing' ? 'session' : s.screen;
          return { screen, taps: s.afterMode ? s.boardTaps ?? [] : s.taps, contextKey: s.contextKey, words: s.ownWords, unlocked: !s.locked };
        },
        goBackTo: (p) => setS({ screen: p.screen, sheet: null }),
        during: (run) => timer.during(run),
        setLock: (on) => keepLock({ on, after: get().appLock.after, gone: false }),
        unlock: unlockNow,
        deviceLockGone,
        wordsForExport: () => kept()?.forExport() ?? [],
      }), saving),
    };
  });
  unVersion = watchVersion(store, svc);
  // MB-428, MB-432: only the signed-in account's queue is made again here. Another account's deletion has its own mark, read
  // at that account's next start; nothing of it goes out under this session.
  unOutbox = svc.outbox?.onUnreadable?.((ids) => {
    const id = store.getState().session?.id;
    if (!id || !(ids.includes(id) || ids.includes('*'))) return;
    void store.getState().requeueDeletion();
    if (store.getState().withdrawPending) void store.getState().flushPending();
  });
  unSent = svc.outbox?.onDeletionSent?.(() => { void store.getState().requeueDeletion(); }); // it asks first whether it was carried out (MB-744)
  unWithdrawal = svc.outbox?.onWithdrawal?.((id, result) => store.getState().withdrawalAnswered(id, result));
  unLegal = watchLegal(store, svc, GATE_SCREENS);
  unBody = watchBodyScreen(store, svc);
  return store;
}
