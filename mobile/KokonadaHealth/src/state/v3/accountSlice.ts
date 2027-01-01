// The account part of the v3 app store (lane B of track 2): the age check, sign-in (Google is the tester path,
// email accounts sit behind EMAIL_ACCOUNTS_ENABLED), sign-out, deletion, export, step-up, password and email
// changes, and the remote end of a session. Everything account-related goes through the AccountPort
// (accountPort.ts); the slice never touches src/auth/ or the network itself.
//
// Rules it keeps: the birth date is never stored (only whether the person is 16-17); the signup password lives in
// memory only (signupSecret.ts); a sensitive action on a phone that signed in less than 24 h ago needs the emailed
// code first (spec r12, H-43/H-44); with a screen lock the phone confirms with it, without one the person types the
// password or goes through Google; a deletion queued offline is confirmed with the screen lock and never queued from
// a new phone (spec r11, r12).
import { createAgeGate } from '../../auth/ageGate';
import { t, type StrKey } from '../../i18n/v3/t';
import { addressIsSet } from '../../i18n/v3/supportAddress';
import { dayText } from '../../i18n/v3/format';
import { newId } from '../../app/ids';
import { within } from '../../app/within';
import type { AuthRevokedReason, Lang, ReportReason, SentenceKey } from '../../net/wire';
import { clearSignupSecret, holdSignupSecret, peekSignupSecret } from './signupSecret';
import type {
  AccountKind, AccountPort, AccountSession, DeviceResult, GoogleFailKind, PortFail, PortResult, Proof, PurposeOfCode, StepUpAction,
} from './accountPort';
import type { AppServices, AppState, ReturnPoint, Screen, Sheet, Toast } from './appStore';
import type { OnPhoneExport } from '../../storage/wordsStore';
import { exportKey, OWED_LEFT_KEY } from './accountKeys';
import { legalKeeper, NOTHING_DUE } from './legalVersions';
import { openKind } from './openSheet';

/** Where sign-in leads (designer round 2, item 11): connect while the phone has the device layer and Spotify is not
 *  connected (the rule onboarding's end uses), so the first set does not fail for want of a provider; else the board. */
const afterSignIn = (svc: AppServices, st: AppState): Screen => (svc.device && st.device.spotify !== 'connected' ? 'connect' : 'session');

export type EmailMode = 'signup' | 'login' | 'reset';
/** `restored`: the person came back to the app while the code that was sent still holds (MB-804); whole minutes it has left. */
export type EmailEntry = { mode: EmailMode; step: 'form' | 'code'; lockEmail: string | null; relog: boolean; restored: { minutesLeft: number } | null };
export type EmailResult = { ok: true } | { ok: false; code: string; retryAfterSec?: number; triesLeft?: number };
export type GoogleResult = 'ok' | 'terms' | 'cancelled' | GoogleFailKind;
export type RemoteKind = 'deleted' | 'signed_out' | 'other_phone';
export type DeleteOutcome =
  | 'done' | 'sent' | 'queued' | 'failed' | 'wrong_password' | 'locked' | 'reauth_needed' | 'needs_connection' | 'no_lock_offline'
  | 'stepup' | 'cancelled';
export type ExportOutcome = 'ready' | 'failed' | 'offline' | 'stepup' | 'reauth_needed' | 'cancelled' | 'wrong_password' | 'locked';
export type PasswordOutcome = 'ok' | 'wrong' | 'short' | 'weak' | 'offline' | 'stepup' | 'locked' | 'failed';
export type EmailChangeOutcome = 'sent' | 'wrong' | 'mail' | 'same' | 'offline' | 'stepup' | 'google' | 'locked' | 'sends' | 'failed';
/** A code that no try can use any more. */
export type CodeEnd = 'locked' | 'expired' | 'stale';
export type ConfirmEmailOutcome = 'ok' | 'wrong' | 'offline' | 'failed' | 'limit' | CodeEnd;
/** Why a Google account was not linked, as its sheet says it (prototype L892). `server`: something on our side. */
export type GoogleLinkErr = 'other' | 'taken' | 'unverified' | 'cancelled' | 'offline' | 'server';
export type GoogleLinkOutcome = 'ok' | 'stepup' | 'busy' | 'failed' | Exclude<GoogleLinkErr, 'server'>;
/** Linking or unlinking Google (H-69, H-70), as its sheet draws it. */
export type GoogleLinkView = { busy: boolean; err: GoogleLinkErr | null };
/** What the action that waited for the mailed code answered (MB-777): the sheet it goes back to says it. */
export type Resumed = { action: StepUpAction; outcome: DeleteOutcome | ExportOutcome | PasswordOutcome | EmailChangeOutcome | GoogleLinkOutcome };
export type StepUpView = {
  action: StepUpAction;
  sent: boolean;
  sendErr: 'offline' | 'server' | 'limited' | null;
  err: { key: StrKey; vars?: Record<string, string | number> } | null;
  busy: boolean;
};
/** `sent`: the server accepted the deletion (H-47) and has not finished; `queued`: waiting in the outbox for a connection. */
export type DeletionView = { phase: 'idle' | 'busy' | 'failed' | 'queued' | 'sent'; receipt: string | null; since: string | null; tries: number; check: 'idle' | 'checking' | 'unknown' };
export const NO_EXPORT = { phase: 'idle', handle: null, sizeLabel: null } as const;
export const EMPTY_ENTRY = { mode: 'login', step: 'form', lockEmail: null, relog: false, restored: null } as const;
/** H-30, H-35: how long a mailed code holds. */
const CODE_HOLDS_MS = 10 * 60_000;
/** RA-A10: how long a sign-out waits for what is still owed to be sent; the rest stays owed. */
const SIGN_OUT_FLUSH_MS = 5_000;
/** MB-838: how long it waits for the server to take the end of the set that plays; after that the end stays owed too. */
const SIGN_OUT_END_MS = 2_000;
const IDLE_DELETION: DeletionView = { phase: 'idle', receipt: null, since: null, tries: 0, check: 'idle' };
export type ExportView = { phase: 'idle' | 'busy' | 'ready' | 'failed'; handle: string | null; sizeLabel: string | null };
/** prototype L677 (exp.saveNote): the copy waiting on the phone is deleted after 24 hours or at a sign-out. */
export const EXPORT_WAITS_MS = 24 * 3_600_000;
/** SP-10: how long the proof given for the export (the phone's lock, a password, Google) also covers saving and sharing it. PROPOSED. */
export const EXPORT_PROOF_MS = 5 * 60_000;
export type WdHeld = { at: string; model: string; deleteAt: string };
/** What the age check opens with after an account ended here (prototype S.endNote, L460). `at`: a ready date. */
export type EndNote = { kind: 'out' } | { kind: 'deleted' } | { kind: 'deletedOn'; at: string };
/** `owed`: a withdrawal still waits and the server takes nothing more from this phone, so only a sign-in here can send it. */
export type RemoteView = { kind: RemoteKind; owed?: true } | null;
export type DocId = 'privacy' | 'terms' | 'licenses' | 'a11y' | 'what';
export type DocView = { id: DocId; back: Screen };
export type AgeBand = 'blocked' | 'minor' | 'adult' | 'invalid';

export type AccountState = {
  emailAccounts: boolean;
  session: AccountSession | null;
  /** 16-17 (never the date itself). */
  minor: boolean;
  emailEntry: EmailEntry;
  remote: RemoteView;
  /** The kind of account that was signed out remotely (the session is gone by then). */
  remoteAccountKind: AccountKind | null;
  stepUp: StepUpView | null;
  /** One-use token of a verified step-up (typ:'stepup'), in memory only. */
  stepUpToken: string | null;
  /** The last answer after a mailed code; null once a sheet is opened. */
  resumed: Resumed | null;
  googleLink: GoogleLinkView;
  deletion: DeletionView;
  exportView: ExportView;
  /** Whether the phone has a screen lock to confirm with: null until asked. */
  deviceLock: 'ok' | 'none' | null;
  wdHeld: WdHeld | null;
  endNote: EndNote | null;
  /** MB-834: the server took nothing from this phone's outbox for the withdrawal it was left with: only a sign-in here can send it. */
  withdrawRefused: boolean;
  /** MB-854: the withdrawal of a session that ended waits in the phone's outbox and goes on its own. The wipe of that end leaves it. */
  withdrawQueued: boolean;
  withdrawalAnswered(id: string, result: 'done' | 'needs_sign_in'): void;
  /** MB-854: a start with nobody signed in asks the outbox about the withdrawal the last session left there. */
  readOwedLeft(): Promise<void>;
  /** UI-886: a newer version of the terms this account has not agreed to, and a policy change it was not told of. */
  termsDue: number | null;
  policyDue: number | null;
  /** The document the reader shows and where it goes back to. */
  doc: DocView;
};

export type AccountActions = {
  clearEndNote(): void;
  /** The years the age pickers offer (min..max, the trusted year last). */
  ageBounds(): { min: number; max: number };
  /** Judges a birth month and year without moving anywhere or keeping them. */
  ageBand(month: number, year: number): AgeBand;
  /** Whether this phone signed in less than 24 h ago (the store's clock). */
  isNewPhone(): boolean;
  openDoc(id: DocId): void;
  /** Drops what an email flow holds in memory (the signup password, the reset token). */
  emailForget(): void;
  /** The app is in front again (MB-804). */
  emailCameBack(): void;
  checkAge(month: number, year: number, consented: boolean): 'ok' | 'blocked' | 'invalid' | 'consent';
  signInGoogle(termsAccepted: boolean): Promise<GoogleResult>;
  emailGo(mode: 'signup' | 'login', termsAccepted: boolean): 'ok' | 'terms' | 'disabled';
  openEmail(entry: Partial<EmailEntry>): void;
  emailBack(): void;
  emailSignup(email: string, password: string): Promise<EmailResult>;
  emailVerify(email: string, code: string): Promise<EmailResult>;
  emailResend(email: string, purpose: PurposeOfCode): Promise<EmailResult>;
  emailLogin(email: string, password: string): Promise<EmailResult>;
  resetRequest(email: string): Promise<EmailResult>;
  resetVerify(email: string, code: string): Promise<EmailResult>;
  resetConfirm(newPassword: string): Promise<EmailResult>;
  signOut(): Promise<void>;
  refreshDeviceLock(): Promise<void>;
  deleteAccount(opts?: { password?: string; reauth?: boolean }): Promise<DeleteOutcome>;
  cancelDeletion(): Promise<'ok' | 'unavailable'>;
  checkDeletion(): Promise<void>;
  retryDeletion(): Promise<DeleteOutcome>;
  /** A deletion that was under way when the app was closed: the phone waits for it again and, with a receipt, asks how it went. */
  resumeDeletion(held: { receipt: string | null; since: string; id?: string; tried?: true; tries?: number }): void;
  /** MB-428: makes sure the deletion that waits is in the phone's outbox; the same request, so a queue that has it keeps one. */
  requeueDeletion(): Promise<void>;
  exportAll(opts?: { password?: string; reauth?: boolean }): Promise<ExportOutcome>;
  saveExport(): Promise<DeviceResult>;
  shareExport(): Promise<DeviceResult>;
  /** Forgets a waiting export whose 24 hours passed; true when it did. */
  expireExport(): boolean;
  requestStepUp(action: StepUpAction, back: Sheet | null, resume: () => Promise<unknown>): void;
  sendStepUpCode(): Promise<void>;
  verifyStepUp(code: string): Promise<EmailResult>;
  cancelStepUp(): void;
  changePassword(current: string, next: string): Promise<PasswordOutcome>;
  requestEmailChange(current: string, newEmail: string): Promise<EmailChangeOutcome>;
  /** An email account adds Google as a second way in, and takes it off (H-69, H-70). */
  linkGoogle(): Promise<GoogleLinkOutcome>;
  unlinkGoogle(): Promise<GoogleLinkOutcome>;
  confirmEmailChange(code: string): Promise<ConfirmEmailOutcome>;
  notMe(): Promise<'ok' | 'failed'>;
  endedRemotely(reason: AuthRevokedReason): void;
  leaveRemote(): void;
  setWdHeld(v: WdHeld | null): void;
  keepHeldData(): void;
  deleteHeldNow(): Promise<'ok' | 'failed' | 'unavailable'>;
  /** The server refused this sign-in for good (a dead refresh, never a single 401): the "expired" dialog over the screen. */
  sessionExpired(): void;
  /** The session is gone and this store did not end it: today's teardown, then the entry. Nothing when it did. */
  sessionEnded(): Promise<void>;
  /** The signed-in account's details arrived or changed (the same account). */
  refreshSession(): void;
  /** Where that person was, for the same person's next sign-in (AC-relogin); null when nothing expired. */
  returnPoint(): ReturnPoint | null;
  /** The sign-in expired: back to the age check with the moments kept (the phone is not wiped). */
  relogin(): void;
  /** The phone's own confirmation (screen lock / fingerprint), with the reason's words. */
  confirmDevice(reason: 'exp' | 'unlock' | 'lockon' | 'lockoff' | 'del'): Promise<'ok' | 'cancel' | 'error'>;
  /** H-13 (BE-843): the sentence by its moment and its key; the text the person read stays on the phone. */
  reportSentence(kind: ReportReason, ref: { momentId: string; sentenceKey: SentenceKey }): Promise<'sent' | 'queued' | 'unavailable' | 'gone' | 'failed'>;
  openPhoneSettings(): Promise<void>;
  termsDecline(): void;
  termsAccept(): void;
  /** The policy notice, once for a version. */
  policyShown(): void;
  writeSupport(kind: 'mail' | 'abuse' | 'rights'): Promise<boolean>;
  copySupport(what: 'address' | 'details'): Promise<void>;
};

export type AccountSlice = AccountState & AccountActions;

type Ctx = {
  svc: AppServices;
  set: (partial: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
  get: () => AppState;
  toast: (key: StrKey, vars?: Toast['vars']) => void;
  reachable: () => boolean;
  now: () => Date;
  /** Stops the player and clears everything account-bound that the phone holds. */
  wipeLocal: () => Promise<void>;
  /** A session started: picks up what this account still owes from the encrypted store and sends it (SEC-378-2). */
  onSignedIn: () => Promise<void>;
  /** The set that plays here ends: the music stops at once, and the end is owed on the phone until the server took it. */
  endPlaying: () => Promise<void>;
  /** The session ended on this phone: its services (the socket) are closed (SEC-378-1). */
  closeSession: () => void;
  /** The account is gone (deleted): what the encrypted store kept for it goes too. */
  forgetAccount: (accountId: string) => void;
  /** A deletion that is not finished, kept in the encrypted store: with the receipt of one the server accepted, with
   *  none while it waits in the outbox (RA-A11); null forgets it. */
  keepReceipt: (accountId: string, held: { receipt: string | null; since: string; id?: string; /** A request of it may have reached the server. */ tried?: true; /** "Try now" that failed. */ tries?: number } | null) => void;
  /** The moments that never went up are deleted from this phone (a sign-out the person chose, MB-717). */
  dropUnsent: () => void;
  /** Where the person is now, behind the app lock too. */
  whereNow: () => Omit<ReturnPoint, 'accountId'>;
  /** Goes back there. */
  goBackTo: (p: ReturnPoint) => void;
  /** A system screen the app itself opened: the app lock does not take the way there for an exit. */
  during: <T>(run: () => Promise<T>) => Promise<T>;
  /** The Kokonada lock's switch after the phone confirmed it; false when the phone could not keep it. */
  setLock: (on: boolean) => boolean;
  unlock: () => void;
  /** The phone has no screen lock any more (N-04): the Kokonada lock turns off and says why. */
  deviceLockGone: () => void;
  /** The words kept on this phone, for the export file only. */
  wordsForExport: () => OnPhoneExport;
};

/** Answers that say the deletion was not carried out; after any other failure it may have been (MB-716). */
const NOT_DONE = new Set(['CANCELLED', 'WRONG_ACCOUNT', 'NOT_BUILT', 'WRONG_PASSWORD', 'RATE_LIMITED', 'STEPUP_REQUIRED']);
/** H-69's refusals in the sheet's words. */
const LINK_REFUSED: Record<string, Exclude<GoogleLinkErr, 'server'>> = {
  GOOGLE_OTHER_EMAIL: 'other', GOOGLE_TAKEN: 'taken', GOOGLE_UNVERIFIED: 'unverified', CANCELLED: 'cancelled', NETWORK: 'offline', GOOGLE_OFFLINE: 'offline',
};
/** The person or Google stopped it before anything was sent: a code already typed is still good. */
const LINK_NOT_SENT = new Set(['CANCELLED', 'GOOGLE_FAILED', 'GOOGLE_OFFLINE']);
const CODE_ENDS: Record<string, CodeEnd | undefined> = { CODE_LOCKED: 'locked', CODE_EXPIRED: 'expired', CODE_STALE: 'stale' };
const NOT_BUILT: PortFail = { ok: false, code: 'NOT_BUILT' };
/** A call that threw (MB-805): a failure like any other, so no phase stays busy and no used token is kept. */
const threw = (): PortFail => ({ ok: false, code: 'THREW' });
const OFFLINE: EmailResult = { ok: false, code: 'NETWORK' };
const fail = (r: PortFail): EmailResult => ({ ok: false, code: r.code, retryAfterSec: r.retryAfterSec, triesLeft: r.triesLeft });
const gate = createAgeGate();
const gate18 = createAgeGate({ thresholdYears: 18 });

export function isNewPhone(s: AccountSession | null, nowMs: number): boolean {
  return !!s?.newPhoneUntil && Date.parse(s.newPhoneUntil) > nowMs;
}

export function createAccountSlice(c: Ctx): AccountSlice {
  const { svc, set, get, toast, reachable, now } = c;
  const port = (): AccountPort | null => svc.account ?? null;
  /** MB-847: the one way to the email accounts' routes; while EMAIL_ACCOUNTS is off there is none, whoever asks. */
  const mailPort = (): AccountPort | null => (svc.emailAccounts ? port() : null);
  let resume: (() => Promise<unknown>) | null = null;
  /** RA-A15: which identity check is on; a cancel moves it, so an answer to an older one changes nothing. */
  let check = 0;
  let resetToken: string | null = null;
  /** When the code the person is asked for stops holding; null: none is waited for. Neither the code nor its address is here. */
  let codeUntil: number | null = null;
  const codeWaits = (until: number | null) => { codeUntil = until; unsayBack(); };
  const unsayBack = () => { if (get().emailEntry.restored) set((s) => ({ emailEntry: { ...s.emailEntry, restored: null } })); };
  const codeSent = () => codeWaits(now().getTime() + CODE_HOLDS_MS);
  /** A code was checked: a right one, or one that is dead, is not waited for any more. */
  const codeAnswer = (r: { ok: boolean; code?: string }) => { if (r.ok || ['CODE_LOCKED', 'CODE_EXPIRED', 'CODE_STALE'].includes(r.code ?? '')) codeWaits(null); };
  const newPhone = () => isNewPhone(get().session, now().getTime());
  const lang = (): Lang => get().lang;
  let returnTo: ReturnPoint | null = null;
  /** This store's own sign-out is running: the end of the session it causes is not news. */
  let leaving = false;
  /** A new password signs this phone out too, and the server may say so before it answers (S-17, a refused refresh). The form
   *  tells it; that end runs only when the answer was not a success. */
  let resetting = false;
  const endedMeanwhile: Array<() => void> = [];
  const resetSays = (end: () => void): boolean => { if (resetting) endedMeanwhile.push(end); return resetting; };
  /** The phone's own confirmation; the prompt can put the app in the background, which is not leaving it. */
  const askPhone = (lock: NonNullable<AppServices['appLock']>, titleKey: StrKey) =>
    c.during(() => lock.authenticate({ title: t(titleKey, lang()), cancel: t('bio.cancel', lang()) }));

  const legal = legalKeeper(svc.local);
  const dueOf = (s: AccountSession | null) => (s ? legal.due(s.id, s.legal) : NOTHING_DUE);
  /** The outbox item of the withdrawal the last session left behind (its id names the grant). */
  let owedItem: string | null = null;
  const startSession = (s: AccountSession) => { owedItem = null; svc.local?.removeItem(OWED_LEFT_KEY); set({ session: s, endNote: null, withdrawRefused: false, withdrawQueued: false, ...dueOf(s) }); };
  /** The account whose data this store holds (the last one signed in here); a relogin keeps it until someone signs in. */
  let bound: string | null = svc.account?.session()?.id ?? null;

  // ── the export waiting on this phone (L677, L817) ──
  /** When the waiting copy is deleted. */
  let exportUntil = 0;
  /** The export that is out now, and the sign-ins it began under: an answer from an earlier one sets nothing (LOOK-3 10). */
  let exportRun = 0;
  let exportEpoch = 0;
  /**
   * SP-10: when the person last proved who they are for the waiting copy, on both of the phone's clocks (one of them can be set
   * back). Only in memory, so an app that was started again asks.
   */
  let proven: { handle: string; at: ReturnType<typeof clocks> } | null = null;
  const clocks = () => ({ wall: now().getTime(), up: svc.appLock?.elapsedRealtime?.() ?? null });
  const provenFor = (handle: string): boolean => {
    if (proven?.handle !== handle) return false;
    const { wall, up } = clocks();
    const held = (then: number | null, is: number | null) => then === is || (then !== null && is !== null && is >= then && is - then < EXPORT_PROOF_MS);
    return held(proven.at.wall, wall) && held(proven.at.up, up);
  };
  /** The save or share that waits for the password dialog (a phone with no screen lock). */
  let asked: { how: 'save' | 'share'; handle: string } | null = null;
  const waitingExport = (id: string | undefined): ExportView => {
    if (!id || !svc.local) return NO_EXPORT;
    try {
      const k = JSON.parse(svc.local.getItem(exportKey(id)) ?? 'null') as { handle?: unknown; size?: unknown; until?: unknown } | null;
      const left = typeof k?.until === 'number' ? k.until - now().getTime() : 0;
      // More than 24 hours to go is a clock that was set back: the native side judges that copy, not this one.
      if (typeof k?.handle === 'string' && k.handle && typeof k.size === 'string' && left > 0 && left <= EXPORT_WAITS_MS) {
        exportUntil = k.until as number;
        return { phase: 'ready', handle: k.handle, sizeLabel: k.size };
      }
    } catch { /* not ours */ }
    svc.local.removeItem(exportKey(id));
    return NO_EXPORT;
  };
  const dropExport = () => {
    const id = get().session?.id ?? bound;
    if (id) svc.local?.removeItem(exportKey(id));
    proven = null;
    asked = null;
    set({ exportView: NO_EXPORT });
  };
  /** The end of a session also erases the waiting copy (clearShared) and what this store keeps of it. */
  const closeSession = () => { resume = null; /* it may hold a typed password */ exportEpoch += 1; dropExport(); c.closeSession(); };
  /** The phone's answer about the copy: one that is gone is asked for again. */
  const fileAnswer = (r: DeviceResult): DeviceResult => {
    if (r === 'gone') dropExport();
    if (r === 'no_space') toast('exp.noSpace', { size: get().exportView.sizeLabel ?? '' });
    return r;
  };

  /**
   * MB-740, MB-827: a withdrawal still owed when this account's session ends, by whoever ended it, is sent by the phone's outbox
   * with no session, dated by the press. It stays the store's own debt too, and the next sign-in settles it: the same
   * withdrawal twice is one (H-25). Reads the store now, so it is called before the end clears it.
   */
  const oweToOutbox = async (who: string | null | undefined, stopped = false): Promise<void> => {
    const grantId = get().withdrawPending;
    if (!who || !grantId) return;
    const clientAt = get().withdrawSince ?? now().toISOString();
    const id = `wd-${grantId}`;
    // MB-854: said to go on its own only where nothing says the server stopped taking it from this phone (MB-827, MB-833).
    const alone = !stopped && !get().withdrawNeedsLogin;
    if (owedItem !== id) { owedItem = id; set({ withdrawRefused: false, withdrawQueued: false }); } // queued before and refused: the outbox keeps it, and says nothing again
    await step(async () => {
      const r = await svc.outbox?.enqueue({ kind: 'consent_withdraw', id, accountId: who, grantId, clientAt, deviceId: svc.deviceId?.() ?? '' });
      if (!r?.queued || owedItem !== id) return; // refused, or answered or signed in meanwhile
      svc.local?.setItem(OWED_LEFT_KEY, JSON.stringify({ accountId: who, id, alone }));
      set({ withdrawQueued: alone && !get().withdrawRefused });
    });
  };

  /** Hands the waiting copy to the phone. Only ever called after the proof was checked. */
  const handOut = async (how: 'save' | 'share', handle: string): Promise<DeviceResult> => {
    const phone = svc.phone;
    if (!phone) return 'unsupported';
    const r = await c.during(() => (how === 'save' ? phone.saveExport(handle, c.wordsForExport()) : phone.shareExport(handle, c.wordsForExport())));
    if (how === 'save' && r === 'ok') { set({ sheet: null }); toast('exp.savedWhere'); }
    return fileAnswer(r);
  };
  /**
   * SP-10: the file holds health data, so it leaves the phone only within EXPORT_PROOF_MS of a proof; otherwise the person is
   * asked once more. 'cancelled': nothing left, and the file still waits.
   */
  const fileOut = async (how: 'save' | 'share'): Promise<DeviceResult> => {
    if (get().expireExport()) return 'gone';
    const { handle } = get().exportView;
    const from = openKind(get());
    if (!handle || !svc.phone) return 'unsupported';
    if (!provenFor(handle)) {
      const lock = svc.appLock;
      if (!lock || (await lock.canAuthenticate()) !== 'ok') {
        if (from && openKind(get()) !== from) return 'cancelled'; // its sheet was closed meanwhile: no password is asked for (RA-15)
        if (!reachable()) { toast('notme.offline'); return 'cancelled'; }
        if (get().exportView.handle !== handle) return 'cancelled';
        asked = { how, handle };
        set({ sheet: { kind: 'expauth', then: 'export' } });
        return 'cancelled';
      }
      const r = await askPhone(lock, 'bio.exp');
      if (r === 'error') toast('bio.failed');
      if (r !== 'ok') return 'cancelled';
      // While the phone asked: the session may have ended, and the file's 24 hours too.
      if (get().expireExport()) return 'gone';
      if (get().exportView.handle !== handle) return 'cancelled';
      proven = { handle, at: clocks() };
    }
    return handOut(how, handle);
  };
  /** The dialog's answer for a file that waits (`asked`): it goes on to the save or the share, and no new export is made. */
  const provenInDialog = async (p: AccountPort, want: { how: 'save' | 'share'; handle: string }, proof: Proof): Promise<ExportOutcome> => {
    if (!reachable()) { toast('notme.offline'); return 'cancelled'; }
    const r: PortResult<Record<string, never>> = p.confirmIdentity ? await ask(proof, () => p.confirmIdentity!(proof)) : NOT_BUILT;
    if (asked !== want || get().exportView.handle !== want.handle) return 'cancelled'; // the session or the file ended meanwhile
    if (!r.ok) {
      if (r.code === 'WRONG_PASSWORD' || r.code === 'RATE_LIMITED') return wrongOrLocked(r.code) as ExportOutcome;
      if (r.code !== 'CANCELLED') toast(r.code === 'NETWORK' ? 'notme.offline' : 'bio.failed');
      return 'cancelled';
    }
    if (openKind(get()) !== 'expauth') { asked = null; return 'cancelled'; } // closed while it was checked: a cancel
    asked = null;
    set({ sheet: { kind: 'exp' } });
    if (get().expireExport()) { toast('exp.gone'); return 'ready'; }
    proven = { handle: want.handle, at: clocks() };
    // The sheet's own note was not there to hear the answer; 'ok' and 'no_space' have said theirs.
    const out = await handOut(want.how, want.handle).catch((): DeviceResult => 'failed');
    if (out === 'gone') toast('exp.gone');
    else if (out === 'left_behind') toast('exp.saveLeft');
    else if (out === 'unsupported') toast('exp.noSave');
    else if (out === 'failed') toast(want.how === 'save' ? 'exp.saveFailed' : 'share.shareFailed');
    return 'ready';
  };

  const signedInTo = async (s: AccountSession, toastKey: StrKey) => {
    // SEC-378-1: another account than the one whose moments, deletions and withdrawal this store holds: wipe them
    // before anything can be sent under the new session.
    if (bound !== null && bound !== s.id) await c.wipeLocal();
    bound = s.id;
    // A deletion that waits is its own account's: never this one's screen, and never queued under it.
    if (queuedAs && queuedAs.accountId !== s.id) { queuedAs = null; set({ deletion: IDLE_DELETION }); }
    startSession(s);
    // Kept for the mount, which builds this account's new store right after this and reads it there; nobody else gets it.
    if (returnTo?.accountId !== s.id) returnTo = null;
    const back = returnTo;
    const next = afterSignIn(svc, get());
    if (back) c.goBackTo(back);
    else {
      set({ screen: next, sheet: null });
      if (next === 'connect') void get().loadDevice();
    }
    toast(toastKey);
    await c.onSignedIn();
  };

  /** The one proof a sensitive action carries, or the reason it cannot go on yet. */
  const proofFor = async (
    action: 'export' | 'delete', back: Sheet, opts: { password?: string; reauth?: boolean }, again: () => Promise<unknown>,
  ): Promise<{ proof: Proof } | { stop: 'needs_connection' | 'stepup' | 'cancelled' | 'failed' | 'no_lock_offline' | 'reauth_needed' }> => {
    const sess = get().session;
    // A code that was just accepted ends the asking: it is spent by this one call.
    const tok = get().stepUpToken;
    if (tok) return { proof: { stepUpToken: tok } };
    // An email account's new phone asks for the code first. A Google account confirms on the phone (or in Google's window)
    // first and the server says whether it wants a code (prototype L1212-1213; H-43: the first factor before any code):
    // it alone knows whether this phone is new to the account and whether a mail can be sent at all.
    if (newPhone() && sess?.kind !== 'google') {
      if (!reachable()) return { stop: 'needs_connection' };
      get().requestStepUp(action, back, again);
      return { stop: 'stepup' };
    }
    const lock = svc.appLock ? await svc.appLock.canAuthenticate() : 'unsupported';
    set({ deviceLock: lock === 'ok' ? 'ok' : 'none' });
    if (lock === 'ok' && svc.appLock) {
      const r = await askPhone(svc.appLock, action === 'delete' ? 'bio.del' : 'bio.exp');
      if (r === 'cancel') toast(action === 'delete' ? 'del.notConfirmed' : 'exp.notConfirmed'); // prototype L909, L970
      return r === 'ok' ? { proof: {} } : { stop: r === 'cancel' ? 'cancelled' : 'failed' };
    }
    if (!reachable()) return { stop: 'no_lock_offline' };
    if (sess?.kind === 'google') return opts.reauth || newPhone() ? { proof: { google: true } } : { stop: 'reauth_needed' };
    return opts.password ? { proof: { password: opts.password } } : { stop: 'reauth_needed' };
  };

  /** Google's window takes the app off the screen, which is not leaving it (the Kokonada lock). */
  const ask = <T,>(proof: Proof, run: () => Promise<T>): Promise<T> => (proof.google ? c.during(run) : run());
  /** A linking the person stopped in Google's window keeps the code they typed for it (the server spends it only when it is asked). */
  let linkCode: { accountId: string; token: string } | null = null;
  /**
   * What linking and unlinking Google ask first on a new phone (prototype L1212-1217): the phone's own unlock, then the mailed code.
   * → the code's token, or none for a phone the account knows; or the answer to stop with.
   */
  const googleGate = async (action: 'google_link' | 'google_unlink', again: () => Promise<unknown>): Promise<{ stepUpToken?: string } | { stop: 'stepup' | 'cancelled' }> => {
    const kind = action === 'google_link' ? 'glinkacct' : 'gunlink';
    const kept = action === 'google_link' && linkCode?.accountId === get().session?.id ? linkCode?.token : undefined;
    const token = get().stepUpToken ?? kept;
    if (token) return { stepUpToken: token };
    if (!newPhone()) return {};
    const lock = svc.appLock;
    if (lock && (await lock.canAuthenticate()) === 'ok' && (await askPhone(lock, `su.a.${action}` as StrKey)) !== 'ok') {
      toast('su.nothing');
      return { stop: 'cancelled' };
    }
    if (openKind(get()) !== kind) return { stop: 'cancelled' }; // closed while the phone was asking
    get().requestStepUp(action, { kind }, again);
    return { stop: 'stepup' };
  };
  const googleIdle = (err: GoogleLinkErr | null = null) => set((s) => ({ googleLink: { busy: false, err: openKind(s) === 'glinkacct' ? err : null } }));
  /** The account says it now, and the sheet or dialog that asked is done. */
  const googleNow = (on: boolean, kind: 'glinkacct' | 'gunlink') => set((s) => ({
    session: s.session && { ...s.session, googleLinked: on }, googleLink: { busy: false, err: null }, sheet: openKind(s) === kind ? null : s.sheet,
  }));
  /** Whether this account can have a Google sign-in added at all. */
  const canLink = (s: AccountSession | null): s is AccountSession => !!svc.emailAccounts && s?.kind === 'email';

  /** The account whose deletion this store has seen the server finish; the answer and S-17 can both say it. */
  let gone: string | null = null;
  /** When a deletion this start found under way was asked for. */
  let resumedAt: string | null = null;
  /** The deletion that waits in the outbox: whose it is, and the request's own id, the same however often it is queued. */
  let queuedAs: { accountId: string; id: string } | null = null;
  /** The account whose deletion was asked of the server with no clear answer: it may have arrived (MB-716). */
  let tried: string | null = null;
  /** The last queueing, which a cancel waits for. */
  let queueing: Promise<unknown> = Promise.resolve();
  const queueDeletion = async (accountId: string, id: string, since: string, again: boolean): Promise<boolean> => {
    if (!svc.outbox) return false;
    const sent = svc.outbox.enqueue({ kind: 'account_delete', id, accountId, clientAt: since, deviceId: svc.deviceId?.() ?? '', ...(again ? { tried: true } : {}) });
    queueing = sent.catch(() => undefined);
    return (await sent).queued;
  };
  /** The mark of the queued deletion, for the next start. */
  const markQueued = (q: { accountId: string; id: string }, since: string, tries: number) =>
    void step(() => c.keepReceipt(q.accountId, { receipt: null, since, id: q.id, ...(tried === q.accountId ? { tried: true } : {}), ...(tries ? { tries } : {}) }));
  /** MB-744: the server confirmed the queued deletion to the outbox, perhaps while the app was closed: it ends as any deletion. */
  const carriedOut = async (q: { accountId: string; id: string }): Promise<boolean> => {
    if (!(await svc.outbox?.deletionConfirmed?.(q.accountId, q.id).catch(() => false))) return false;
    if (get().session?.id === q.accountId && gone !== q.accountId) await deletedOnServer();
    return true;
  };
  /** The sign-in was refused while a deletion waited; said only if the deletion is taken back. */
  let refused = false;
  /** This start opened on a queued deletion, so nothing of the account was read yet. */
  let unread = false;

  /** One step of an ending: what throws never stops the steps after it (MB-718, MB-719). */
  const step = async (run: () => unknown) => { try { await run(); } catch { /* the next step still runs */ } };

  const wrongOrLocked = (code: string) => (code === 'WRONG_PASSWORD' ? 'wrong_password' : 'locked');

  const deletedOnServer = async () => {
    const resumed = resumedAt;
    resumedAt = null;
    const id = get().session?.id ?? bound;
    gone = id;
    queuedAs = null;
    set({ session: null, deletion: IDLE_DELETION, stepUp: null, stepUpToken: null });
    if (id) {
      void step(() => c.forgetAccount(id));
      void step(() => c.keepReceipt(id, null));
      void svc.outbox?.forget?.(id).catch(() => undefined);
    }
    bound = null;
    void step(closeSession);
    await step(() => port()?.ended?.('account_deleted'));
    await step(c.wipeLocal);
    const note: EndNote = resumed ? { kind: 'deletedOn', at: dayText(resumed, lang()) } : { kind: 'deleted' };
    set({ screen: 'age', sheet: null, endNote: note }); // the age check says it (prototype L826: a note, no toast)
  };

  const slice: AccountSlice = {
    emailAccounts: !!svc.emailAccounts,
    session: svc.account?.session() ?? null,
    minor: !!svc.minor,
    emailEntry: EMPTY_ENTRY,
    remote: null,
    remoteAccountKind: null,
    stepUp: null,
    stepUpToken: null,
    resumed: null,
    googleLink: { busy: false, err: null },
    deletion: IDLE_DELETION,
    exportView: waitingExport(svc.account?.session()?.id),
    deviceLock: null,
    wdHeld: null,
    endNote: null,
    withdrawRefused: false,
    withdrawQueued: false,
    ...dueOf(svc.account?.session() ?? null),
    clearEndNote() { set({ endNote: null }); },
    doc: { id: 'privacy', back: 'you' },

    ageBounds() { return gate.yearBounds(gate.trustedToday(now())); },
    ageBand(month, year) {
      const today = gate.trustedToday(now());
      const birth = { month, year };
      if (gate.checkBirth(birth, today) !== 'ok') return 'invalid';
      if (!gate.passes(birth, today)) return 'blocked';
      return gate18.passes(birth, today) ? 'adult' : 'minor';
    },
    openDoc(id) {
      const cur = get().screen;
      set({ doc: { id, back: cur === 'doc' ? get().doc.back : cur }, screen: 'doc', sheet: null });
    },
    emailForget() { clearSignupSecret(); resetToken = null; codeWaits(null); },
    emailCameBack() {
      if (codeUntil === null || get().screen !== 'email') return;
      const left = codeUntil - now().getTime();
      const minutesLeft = left <= CODE_HOLDS_MS ? Math.floor(left / 60_000) : 0; // more than it can have: the clock was set back
      if (minutesLeft < 1) unsayBack();
      else set((s) => ({ emailEntry: { ...s.emailEntry, restored: { minutesLeft } } }));
    },

    checkAge(month, year, consented) {
      const today = gate.trustedToday(now());
      const birth = { month, year };
      if (gate.checkBirth(birth, today) !== 'ok') return 'invalid';
      if (!consented) return 'consent';
      // The date is judged here and dropped: only "16-17" is kept (the age contract).
      const band = get().ageBand(month, year);
      set({ minor: band === 'minor', screen: band === 'blocked' ? 'blocked' : 'signin', sheet: null });
      return band === 'blocked' ? 'blocked' : 'ok';
    },

    async signInGoogle(termsAccepted) {
      if (!termsAccepted) return 'terms';
      const p = port();
      if (!p) return 'unknown';
      if (!reachable()) return 'network';
      const r = await c.during(() => p.signInGoogle(lang()));
      if (r.type === 'cancelled') return 'cancelled';
      if (r.type === 'failed') return r.kind;
      await signedInTo(r.session, 'toast.googleIn');
      return 'ok';
    },

    emailGo(mode, termsAccepted) {
      if (!get().emailAccounts) return 'disabled';
      if (!termsAccepted) return 'terms';
      get().openEmail({ mode });
      return 'ok';
    },

    isNewPhone() { return newPhone(); },

    openEmail(entry) {
      codeWaits(null);
      set({ emailEntry: { ...EMPTY_ENTRY, ...entry }, screen: 'email', sheet: null });
    },

    emailBack() {
      clearSignupSecret();
      resetToken = null;
      codeWaits(null);
      set({ screen: get().session ? 'session' : 'signin' }); // "forgot" from inside the app goes back into it (MB-779)
    },

    async emailSignup(email, password) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      const r = await p.signup(email, password, lang());
      if (!r.ok) { clearSignupSecret(); return fail(r); }
      holdSignupSecret(password); // memory only; cleared on verify, on back and on unmount (BE-494)
      codeSent();
      return { ok: true };
    },

    async emailVerify(email, code) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      const password = peekSignupSecret();
      if (password === null) { codeWaits(null); return { ok: false, code: 'CODE_STALE' }; }
      unsayBack();
      const r = await p.verify(email, code, password);
      codeAnswer(r);
      if (!r.ok) return fail(r);
      clearSignupSecret();
      await signedInTo(r.data, get().emailEntry.mode === 'signup' ? 'e.toast.created' : 'e.toast.verified');
      return { ok: true };
    },

    async emailResend(email, purpose) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      const r = await p.resendCode(email, purpose);
      if (!r.ok) return fail(r);
      codeSent();
      toast('e.toast.resent');
      return { ok: true };
    },

    async emailLogin(email, password) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      const r = await p.login(email, password);
      if (!r.ok) {
        // A correct password on an unverified account: the code step needs it (H-31), held in memory only.
        if (r.code === 'UNVERIFIED') { holdSignupSecret(password); codeSent(); }
        return fail(r);
      }
      await signedInTo(r.data, 'e.toast.signedIn');
      return { ok: true };
    },

    async resetRequest(email) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      const r = await p.resetRequest(email);
      if (!r.ok) return fail(r);
      codeSent();
      return { ok: true };
    },

    async resetVerify(email, code) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      unsayBack();
      const r = await p.resetVerify(email, code);
      codeAnswer(r);
      if (!r.ok) return fail(r);
      resetToken = r.data.resetToken;
      return { ok: true };
    },

    async resetConfirm(newPassword) {
      const p = mailPort();
      if (!p) return fail(NOT_BUILT);
      if (!reachable()) return OFFLINE;
      if (!resetToken) return { ok: false, code: 'CODE_STALE' };
      resetting = true;
      const r = await p.resetConfirm(resetToken, newPassword).catch(threw);
      resetting = false;
      const ends = endedMeanwhile.splice(0);
      if (!r.ok) {
        ends[0]?.();
        // What a right code allows is short and good once: a new code is asked for.
        if (r.code === 'UNAUTHENTICATED') { resetToken = null; return { ok: false, code: 'CODE_EXPIRED' }; }
        return fail(r);
      }
      // Every device is signed out, this one too (H-37): the person signs in again with the new password.
      resetToken = null;
      if (get().session) closeSession();
      set({ session: null });
      toast('e.toast.pwSaved');
      return { ok: true };
    },

    async signOut() {
      // MB-742: a sign-out takes from this phone the right to delete the account (BE-824), so it waits for a deletion that
      // was already confirmed: it goes out, or it is cancelled, on its own screen.
      const who = get().session?.id;
      if (who && queuedAs?.accountId === who) { set({ screen: 'delpend', sheet: null }); return; }
      clearSignupSecret();
      leaving = true;
      // MB-717, MB-856 (prototype L931): the dialog said the moments that never went up, and the sentence reports, are deleted and will not go.
      void step(c.dropUnsent);
      // MB-838: the server refuses the next set of this account while this one plays, so its end goes while there is a session.
      const ended = step(c.endPlaying);
      // What this account still owes (an offline withdrawal, deletions) goes under its own session while it
      // has one; what cannot be sent now stays owed in the encrypted store for its next sign-in (SEC-378-2).
      if (reachable()) {
        await Promise.all([
          step(() => within(get().flushPending(), SIGN_OUT_FLUSH_MS, () => undefined)),
          within(ended, SIGN_OUT_END_MS, () => undefined),
        ]);
      }
      await oweToOutbox(who);
      await step(() => port()?.signOut()); // the session ended in memory whatever the keychain said
      void step(closeSession);
      bound = null;
      returnTo = null;
      set({ session: null, remote: null, sheet: null });
      if (who) await step(() => svc.outbox?.forget?.(who)); // refused natively while the withdrawal waits; the worker forgets it then
      await step(c.wipeLocal);
      leaving = false;
      set({ screen: 'age', sheet: null, endNote: { kind: 'out' } }); // prototype L824: a note, no toast
    },

    async refreshDeviceLock() {
      const lock = svc.appLock ? await svc.appLock.canAuthenticate() : 'unsupported';
      set({ deviceLock: lock === 'ok' ? 'ok' : 'none' });
    },

    async deleteAccount(opts = {}) {
      const p = port();
      const sess = get().session;
      if (!p || !sess) return 'failed';
      const again = () => get().deleteAccount(opts);
      // The dialog it is asked in, if any ("try now" on the waiting page has none). Closed before anything left the phone, nothing does (RA-14).
      const dialog = openKind(get()) === 'del' ? get().sheet : null;
      const left = () => !!dialog && !(openKind(get()) && get().sheet === dialog);
      const notSent = () => { set({ stepUpToken: null }); toast('del.notConfirmed'); return 'cancelled' as const; };
      // "לנסות עכשיו" on a queued one: a try that fails leaves it queued, on the phone and on the screen.
      const held = queuedAs?.accountId === sess.id ? queuedAs : null;
      const waiting = held && get().deletion.phase === 'queued' ? get().deletion : null;
      if (!reachable()) {
        if (newPhone()) return 'needs_connection';
        const lock = svc.appLock ? await svc.appLock.canAuthenticate() : 'unsupported';
        if (lock !== 'ok' || !svc.appLock) return 'no_lock_offline';
        const ok = await askPhone(svc.appLock, 'bio.del');
        if (ok === 'cancel') toast('del.notConfirmed'); // prototype L909
        if (ok !== 'ok') return ok === 'cancel' ? 'cancelled' : 'failed';
        if (left()) return notSent();
        const since = waiting?.since ?? now().toISOString();
        const id = held?.id ?? newId();
        if (!(await queueDeletion(sess.id, id, since, !!held || tried === sess.id))) { set({ deletion: waiting ?? { ...IDLE_DELETION, phase: 'failed' } }); return 'failed'; }
        queuedAs = { accountId: sess.id, id };
        const tries = waiting?.tries ?? 0; // nothing was sent now, so this press is not one more
        markQueued(queuedAs, since, tries); // RA-A11: the next start waits for it too
        void step(c.endPlaying); // MB-838: that screen has no way to stop a set that plays
        set({ deletion: { ...IDLE_DELETION, phase: 'queued', since, tries }, screen: 'delpend', sheet: null });
        return 'queued';
      }
      const got = await proofFor('delete', { kind: 'del' }, opts, again);
      if ('stop' in got) return got.stop;
      if (left()) return notSent();
      set({ deletion: { ...IDLE_DELETION, phase: 'busy' } });
      const before = tried;
      const remark = (tries = waiting?.tries ?? 0) => { if (waiting && held) markQueued(held, waiting.since ?? now().toISOString(), tries); };
      tried = sess.id; // on the phone too, before it is sent: the app may be closed before the answer
      remark();
      const r = await ask(got.proof, async () => p.deleteAccount(got.proof)).catch((): PortFail => ({ ok: false, code: 'NETWORK' }));
      set({ stepUpToken: null });
      if (gone === sess.id) return 'done'; // the server said so on the socket before this answer came (S-17)
      if (get().session?.id !== sess.id) { set({ deletion: IDLE_DELETION }); return 'failed'; } // the session ended meanwhile; that end has its own screen
      if (r.ok) {
        void step(() => c.keepReceipt(sess.id, { receipt: r.data.receipt, since: now().toISOString() })); // MB-805: accepted is accepted, kept or not
        void step(c.endPlaying); // MB-838: the server ended it with the account; the music stops here, also while the receipt is waited for
        // 202 with a receipt: the server finishes on its own. Ask once; if it is not done the phone waits on delpend.
        const done = await p.deletionStatus(r.data.receipt).catch(() => null);
        if (gone === sess.id) return 'done';
        if (done?.ok && done.data.state === 'done') { await deletedOnServer(); return 'done'; }
        set({ deletion: { ...IDLE_DELETION, phase: 'sent', receipt: r.data.receipt, since: now().toISOString() }, screen: 'delpend', sheet: null });
        return 'sent';
      }
      // MB-778: one more try that did not delete; a refusal the person can answer (a password, a code, a cancel) is not one.
      const tries = (waiting?.tries ?? 0) + (NOT_DONE.has(r.code) ? 0 : 1);
      if (NOT_DONE.has(r.code)) tried = before;
      remark(tries);
      set({ deletion: waiting ? { ...waiting, tries } : IDLE_DELETION });
      if (waiting) void get().requeueDeletion(); // a queue lost while this try was out was not made again then
      if (r.code === 'CANCELLED') { toast('del.notConfirmed'); return 'cancelled'; }
      if (r.code === 'WRONG_PASSWORD' || r.code === 'RATE_LIMITED') return wrongOrLocked(r.code);
      // Its dialog was closed meanwhile: nothing was deleted, and no code is asked for in its place.
      if (r.code === 'STEPUP_REQUIRED' && left()) return notSent();
      if (r.code === 'STEPUP_REQUIRED') { get().requestStepUp('delete', { kind: 'del' }, again); return 'stepup'; }
      if (!waiting) set({ deletion: { ...IDLE_DELETION, phase: 'failed' } });
      return 'failed';
    },

    async cancelDeletion() {
      // MB-716: "cancelled" is said only when the deletion certainly never left this phone. The server cannot take one back
      // (H-47 deletes at once), so for the rest the screen says that whether it arrived is not known (delpend.unknown).
      const mine = queuedAs;
      const here = () => !!mine && get().session?.id === mine.accountId && get().deletion.phase === 'queued';
      if (!mine || !here()) return 'unavailable';
      let taken = false;
      if (svc.outbox?.cancel && tried !== mine.accountId) {
        queuedAs = null; // nothing queues it again meanwhile
        await queueing;
        taken = await svc.outbox.cancel(mine.accountId, mine.id).catch(() => false);
      }
      if (!taken) {
        if (get().session?.id === mine.accountId) queuedAs = mine;
        if (!(await carriedOut(mine)) && here()) set((s) => ({ deletion: { ...s.deletion, check: 'unknown' } }));
        return 'unavailable';
      }
      c.keepReceipt(mine.accountId, null);
      if (!here()) return 'ok';
      set({ deletion: IDLE_DELETION, screen: 'vault' });
      toast('delpend.cancelled');
      if (refused) { refused = false; get().sessionExpired(); }
      if (unread) { unread = false; void get().boot(); }
      return 'ok';
    },

    async checkDeletion() {
      // Without signing in: the receipt is the proof (H-48). A deletion queued offline has no receipt until the
      // outbox has sent it, and then nothing here can tell whether it arrived: "we could not confirm".
      const p = port();
      const receipt = get().deletion.receipt;
      if (!p || !receipt || !reachable()) { set((s) => ({ deletion: { ...s.deletion, check: 'unknown' } })); return; }
      set((s) => ({ deletion: { ...s.deletion, check: 'checking' } }));
      const r = await p.deletionStatus(receipt).catch((): PortFail => ({ ok: false, code: 'NETWORK' }));
      if (get().deletion.receipt !== receipt) return; // answered already, by S-17
      if (r.ok && r.data.state === 'done') { await deletedOnServer(); return; }
      set((s) => ({ deletion: { ...s.deletion, check: r.ok ? 'idle' : 'unknown' } }));
    },

    async retryDeletion() { return get().deleteAccount(); },
    resumeDeletion(held) {
      resumedAt = held.receipt ? held.since : null; // when a queued one was carried out is not known
      unread = !held.receipt;
      set({ deletion: { ...IDLE_DELETION, phase: held.receipt ? 'sent' : 'queued', receipt: held.receipt, since: held.since, tries: held.tries ?? 0 }, screen: 'delpend', sheet: null });
      if (held.receipt) { void get().checkDeletion(); return; }
      const id = get().session?.id;
      if (id) queuedAs = { accountId: id, id: held.id ?? newId() };
      if (id && held.tried) tried = id;
      void get().requeueDeletion(); // the queue may have been lost while nobody looked (MB-428)
    },
    async requeueDeletion() {
      const mine = queuedAs;
      const { session, deletion } = get();
      const waits = () => queuedAs === mine && get().session?.id === mine?.accountId && get().deletion.phase === 'queued';
      if (!mine || session?.id !== mine.accountId || !waits()) return;
      if ((await carriedOut(mine)) || !waits()) return;
      const since = deletion.since ?? now().toISOString();
      // One that is not in the queue any more may have gone out: added again, it is one that cannot be cancelled (MB-716).
      let kept = await queueDeletion(mine.accountId, mine.id, since, true);
      if (!kept && waits() && svc.outbox?.renewToken) { // the token it is sent with may be what was lost
        await svc.outbox.renewToken(mine.accountId);
        if (waits()) kept = await queueDeletion(mine.accountId, mine.id, since, true);
      }
      // Not in the queue: the screen says that whether it arrived is not known (delpend.unknown), and "try now" is there.
      // Queued again is not an answer to that question, so "not known" stays once it was said.
      if (waits() && !kept) set((s) => ({ deletion: { ...s.deletion, check: 'unknown' } }));
    },

    async exportAll(opts = {}) {
      const p = port();
      if (!p) return 'failed';
      // SP-10: the dialog that asked for a file already made.
      if (asked && get().sheet?.kind === 'expauth' && get().exportView.handle === asked.handle && (opts.password || opts.reauth)) {
        return provenInDialog(p, asked, opts.password ? { password: opts.password } : { google: true });
      }
      asked = null;
      if (!reachable()) { set({ exportView: { phase: 'idle', handle: null, sizeLabel: null } }); return 'offline'; }
      // L817: a file that is ready after its sheet was closed is said in a toast; the sheet is not opened again.
      const from = openKind(get());
      const got = await proofFor('export', { kind: 'exp' }, opts, () => get().exportAll(opts));
      if ('stop' in got) return got.stop === 'needs_connection' || got.stop === 'no_lock_offline' ? 'offline' : got.stop === 'failed' ? 'failed' : got.stop;
      const provenAt = clocks();
      const who = get().session?.id;
      const asking = openKind(get()); // the sheet, or the dialog that took the password
      const run = ++exportRun;
      const epoch = exportEpoch;
      set({ exportView: { phase: 'busy', handle: null, sizeLabel: null } });
      // A request that throws is a failed export, as it is for a deletion: the view is never left busy for good (review D-5).
      const r = await ask(got.proof, async () => p.exportData(got.proof)).catch(threw); // async: one that throws at once is caught too (MB-805)
      set({ stepUpToken: null });
      if (get().session?.id !== who || epoch !== exportEpoch) { // the person left while it was made (even to come back): nothing of theirs stays on the phone
        // A newer export owns the shared folder now; clearing it would take that one's file.
        if (run === exportRun) { void svc.phone?.clearShared?.().catch(() => undefined); set({ exportView: NO_EXPORT }); }
        return 'failed';
      }
      const open = openKind(get());
      const closed = (!!from || !!asking) && open !== 'exp' && (!open || open !== asking);
      if (r.ok) {
        exportUntil = now().getTime() + EXPORT_WAITS_MS;
        proven = { handle: r.data.handle, at: provenAt };
        // MB-805: a phone that cannot write this down still has the copy; only the next start does not know of it.
        if (who) void step(() => svc.local?.setItem(exportKey(who), JSON.stringify({ handle: r.data.handle, size: r.data.sizeLabel, until: exportUntil })));
        set({ exportView: { phase: 'ready', handle: r.data.handle, sizeLabel: r.data.sizeLabel }, ...(closed ? {} : { sheet: { kind: 'exp' } as Sheet }) });
        if (closed) toast('exp.readyLater');
        return 'ready';
      }
      if (r.code === 'STEPUP_REQUIRED' || r.code === 'CANCELLED' || r.code === 'WRONG_PASSWORD' || r.code === 'RATE_LIMITED') {
        set({ exportView: { phase: 'idle', handle: null, sizeLabel: null } });
        if (r.code === 'CANCELLED') { toast('exp.notConfirmed'); return 'cancelled'; }
        if (r.code !== 'STEPUP_REQUIRED') return wrongOrLocked(r.code) as ExportOutcome;
        // RA-9: the password dialog was cancelled while the server looked: no code is asked for in its place.
        if (closed && (from === 'expauth' || asking === 'expauth')) { toast('exp.notConfirmed'); return 'cancelled'; }
        get().requestStepUp('export', { kind: 'exp' }, () => get().exportAll(opts));
        return 'stepup';
      }
      set({ exportView: { phase: 'failed', handle: null, sizeLabel: null } });
      return 'failed';
    },

    async saveExport() { return fileOut('save'); },
    async shareExport() { return fileOut('share'); },
    expireExport() {
      if (get().exportView.phase !== 'ready' || now().getTime() < exportUntil) return false;
      dropExport();
      return true;
    },

    requestStepUp(action, back, again) {
      resume = again;
      check += 1;
      set({ resumed: null, sheet: { kind: 'stepup', back }, stepUp: { action, sent: false, sendErr: null, err: null, busy: false } });
      void get().sendStepUpCode();
    },

    async sendStepUpCode() {
      const su = get().stepUp;
      const p = port();
      if (!su || !p) return;
      if (!reachable()) { set({ stepUp: { ...su, sendErr: get().online ? 'server' : 'offline' } }); return; }
      const mine = check;
      const r = await p.stepUpCode(su.action, lang()).catch(threw);
      const cur = get().stepUp;
      if (!cur || mine !== check) return;
      if (r.ok) {
        set({ stepUp: { ...cur, sent: true, sendErr: null, err: null } });
        if (su.sent) toast('su.resent'); // a second code; the first one goes without a word
        return;
      }
      set({ stepUp: { ...cur, sendErr: r.code === 'NETWORK' ? 'offline' : r.code === 'SENDS_LIMITED' ? 'limited' : 'server' } });
    },

    async verifyStepUp(code) {
      const su = get().stepUp;
      const p = port();
      if (!su || !p) return { ok: false, code: 'CODE_STALE' };
      if (!reachable()) { set({ stepUp: { ...su, sendErr: 'offline' } }); return OFFLINE; }
      set({ stepUp: { ...su, busy: true } });
      const mine = check;
      const r = await p.stepUpVerify(su.action, code).catch(threw);
      // RA-A15: cancelled (or the session ended) while the answer was out: its token is dropped and no sheet moves.
      if (mine !== check || !get().stepUp) return { ok: false, code: 'CANCELLED' };
      if (!r.ok && ['NETWORK', 'SERVER', 'THREW'].includes(r.code)) {
        // The code was not judged, so nothing is said about it (it was "too many wrong tries").
        set({ stepUp: { ...su, busy: false, err: null, sendErr: r.code === 'NETWORK' ? 'offline' : 'server' } });
        return fail(r);
      }
      if (!r.ok) {
        const err: StepUpView['err'] =
          r.code === 'CODE_WRONG' ? { key: 'su.err.wrong', vars: { n: r.triesLeft ?? 0 } }
            : r.code === 'CODE_LOCKED' ? { key: 'su.err.locked' }
              : r.code === 'CODE_EXPIRED' || r.code === 'CODE_STALE' ? { key: 'su.err.expired' }
                : r.code === 'SENDS_LIMITED' ? { key: 'su.err.sends' } : { key: 'su.err.blocked' };
        set({ stepUp: { ...su, busy: false, sendErr: null, err } });
        return fail(r);
      }
      const back = (get().sheet?.kind === 'stepup' ? (get().sheet as Extract<Sheet, { kind: 'stepup' }>).back : null);
      set({ stepUpToken: r.data.stepUpToken, stepUp: null, sheet: back });
      const again = resume;
      resume = null;
      if (!again) return { ok: true };
      // MB-777: the button that asked is long done, so the answer stays in the store for the sheet that is back on the screen.
      const who = get().session?.id;
      const out = await again().catch(() => 'failed');
      if (typeof out !== 'string' || out === 'stepup') return { ok: true };
      set({ resumed: { action: su.action, outcome: out as Resumed['outcome'] } });
      const said = ['done', 'sent', 'queued', 'cancelled'].includes(out);
      if (su.action === 'delete' && !said && who && get().session?.id === who && get().deletion.phase === 'idle') set({ deletion: { ...IDLE_DELETION, phase: 'failed' } });
      return { ok: true };
    },

    cancelStepUp() {
      const sh = get().sheet;
      resume = null;
      check += 1;
      set({ stepUp: null, stepUpToken: null, sheet: sh?.kind === 'stepup' ? sh.back : null });
      toast('su.nothing');
    },

    async changePassword(current, next) {
      const p = mailPort();
      if (!p) return 'failed';
      if (next.length < 10) return 'short';
      if (!reachable()) return 'offline';
      if (newPhone() && !get().stepUpToken) {
        get().requestStepUp('password', { kind: 'pwchg' }, () => get().changePassword(current, next));
        return 'stepup';
      }
      const r = await p.changePassword(current, next, { stepUpToken: get().stepUpToken ?? undefined }).catch(threw);
      set({ stepUpToken: null });
      if (r.ok) { startSession(r.data); set({ sheet: null }); toast('pwchg.done'); return 'ok'; }
      if (r.code === 'WRONG_PASSWORD') return 'wrong';
      if (r.code === 'WEAK_PASSWORD') return 'weak';
      if (r.code === 'RATE_LIMITED') return 'locked';
      if (r.code === 'STEPUP_REQUIRED' && openKind(get()) === 'pwchg') { // the server knows better whether this phone is new
        get().requestStepUp('password', { kind: 'pwchg' }, () => get().changePassword(current, next));
        return 'stepup';
      }
      if (r.code === 'NETWORK') return 'offline';
      return 'failed';
    },

    async requestEmailChange(current, newEmail) {
      if (get().session?.kind === 'google') return 'google';
      const p = mailPort();
      if (!p) return 'failed';
      if (!reachable()) return 'offline';
      if (newEmail.trim().toLowerCase() === get().session?.email.toLowerCase()) return 'same';
      if (newPhone() && !get().stepUpToken) {
        get().requestStepUp('email', { kind: 'emchg' }, () => get().requestEmailChange(current, newEmail));
        return 'stepup';
      }
      const r = await p.requestEmailChange(current, newEmail, { stepUpToken: get().stepUpToken ?? undefined }).catch(threw);
      set({ stepUpToken: null });
      if (r.ok) return 'sent';
      if (r.code === 'WRONG_PASSWORD') return 'wrong';
      if (r.code === 'INVALID_EMAIL') return 'mail';
      if (r.code === 'SAME_EMAIL') return 'same';
      if (r.code === 'GOOGLE_ACCOUNT') return 'google';
      if (r.code === 'RATE_LIMITED') return 'locked';
      if (r.code === 'SENDS_LIMITED') return 'sends';
      if (r.code === 'STEPUP_REQUIRED' && openKind(get()) === 'emchg') {
        get().requestStepUp('email', { kind: 'emchg' }, () => get().requestEmailChange(current, newEmail));
        return 'stepup';
      }
      if (r.code === 'NETWORK') return 'offline';
      return 'failed';
    },

    async linkGoogle() {
      const p = mailPort();
      const who = get().session;
      if (!p?.linkGoogle || !canLink(who)) return 'failed';
      if (get().googleLink.busy) return 'busy';
      if (!reachable()) { const err = get().online ? 'server' : 'offline'; googleIdle(err); return err === 'server' ? 'failed' : err; }
      set({ googleLink: { busy: true, err: null } });
      const gate = await googleGate('google_link', () => get().linkGoogle()).catch(() => ({ stop: 'cancelled' as const }));
      if ('stop' in gate) { googleIdle(); return gate.stop; }
      const r = await c.during(() => p.linkGoogle!(gate)).catch((): PortFail => ({ ok: false, code: 'SERVER' }));
      set({ stepUpToken: null });
      linkCode = !r.ok && gate.stepUpToken && LINK_NOT_SENT.has(r.code) ? { accountId: who.id, token: gate.stepUpToken } : null;
      if (get().session?.id !== who.id) { googleIdle(); return 'failed'; }
      if (r.ok) { googleNow(true, 'glinkacct'); toast('glink.done'); return 'ok'; }
      if (r.code === 'STEPUP_REQUIRED' && openKind(get()) === 'glinkacct') {
        googleIdle();
        get().requestStepUp('google_link', { kind: 'glinkacct' }, () => get().linkGoogle());
        return 'stepup';
      }
      const said = LINK_REFUSED[r.code];
      googleIdle(said ?? 'server');
      return said ?? 'failed';
    },

    async unlinkGoogle() {
      const p = mailPort();
      const who = get().session;
      if (!p?.unlinkGoogle || !canLink(who)) return 'failed';
      if (get().googleLink.busy) return 'busy';
      const shut = (key: StrKey) => { set((s) => ({ googleLink: { busy: false, err: null }, sheet: openKind(s) === 'gunlink' ? null : s.sheet })); toast(key); };
      if (!reachable()) { shut('gunlink.offline'); return 'offline'; }
      set({ googleLink: { busy: true, err: null } });
      const gate = await googleGate('google_unlink', () => get().unlinkGoogle()).catch(() => ({ stop: 'cancelled' as const }));
      if ('stop' in gate) { googleIdle(); return gate.stop; }
      const r = await p.unlinkGoogle(gate).catch((): PortFail => ({ ok: false, code: 'SERVER' }));
      set({ stepUpToken: null });
      if (get().session?.id !== who.id) { googleIdle(); return 'failed'; }
      if (r.ok) { googleNow(false, 'gunlink'); toast('gunlink.done'); return 'ok'; }
      if (r.code === 'STEPUP_REQUIRED' && openKind(get()) === 'gunlink') {
        googleIdle();
        get().requestStepUp('google_unlink', { kind: 'gunlink' }, () => get().unlinkGoogle());
        return 'stepup';
      }
      // CONFLICT: the session is bound to no phone (http.md H-70); a new sign-in binds this one.
      shut(r.code === 'NETWORK' ? 'gunlink.offline' : r.code === 'CONFLICT' ? 'expired.title' : 'e.err.server');
      return r.code === 'NETWORK' ? 'offline' : 'failed';
    },

    async confirmEmailChange(code) {
      const p = mailPort();
      if (!p) return 'failed';
      if (!reachable()) return 'offline';
      const r = await p.confirmEmailChange(code).catch(threw);
      if (r.ok) { startSession(r.data); set({ sheet: null }); toast('emchg.done'); return 'ok'; }
      return CODE_ENDS[r.code] ?? (r.code === 'CODE_WRONG' ? 'wrong' : r.code === 'NETWORK' ? 'offline' : r.code === 'RATE_LIMITED' ? 'limit' : 'failed');
    },

    async notMe() {
      const p = port();
      const sess = get().session;
      if (!get().online) { toast('notme.offline'); return 'failed'; }
      if (!p || !sess || !reachable()) { toast('notme.failed'); return 'failed'; }
      const r = await p.revokeOthers('not_me');
      // CONFLICT: the session is bound to no phone (http.md H-42); a new sign-in binds this one.
      if (!r.ok) { toast(r.code === 'CONFLICT' ? 'expired.title' : 'notme.failed'); return 'failed'; }
      startSession(r.data);
      if (sess.kind === 'email') {
        // The server has sent the reset code already (H-42 not_me).
        get().openEmail({ mode: 'reset', step: 'code', lockEmail: sess.email });
        codeSent();
        return 'ok';
      }
      set({ sheet: null });
      toast('notme.doneWeb');
      return 'ok';
    },

    endedRemotely(reason) {
      if (resetSays(() => get().endedRemotely(reason))) return;
      // The person's own deletion, finished: the server says so here before (or instead of) answering the request.
      if (reason === 'account_deleted' && ['busy', 'sent', 'queued'].includes(get().deletion.phase)) { void deletedOnServer(); return; }
      const kind: RemoteKind = reason === 'other_phone' ? 'other_phone' : reason === 'account_deleted' ? 'deleted' : 'signed_out';
      clearSignupSecret();
      // SEC-378-9: the server ended the account itself; what this phone kept for it (the owed withdrawal, the offline
      // notes, the set mark) goes with it, as after a deletion made here. Any other end keeps them for a sign-in again.
      returnTo = null;
      const erased = reason === 'account_deleted' ? (get().session?.id ?? bound) : null;
      if (erased) { c.forgetAccount(erased); c.keepReceipt(erased, null); void svc.outbox?.forget?.(erased).catch(() => undefined); }
      // These two ends stop the phone's erase token on the server (devices.js eraseTokenCurrent); a sign-in on another phone does not.
      const owed = (reason === 'signed_out_everywhere' || reason === 'password_reset') && !!get().withdrawPending;
      if (!erased) void oweToOutbox(get().session?.id ?? bound, owed);
      set({ remoteAccountKind: get().session?.kind ?? null, session: null, remote: { kind, ...(owed ? { owed: true as const } : {}) }, screen: 'remote', sheet: null, stepUp: null, stepUpToken: null });
      closeSession();
      bound = null;
      void port()?.ended?.(reason);
      void c.wipeLocal();
    },

    leaveRemote() { set({ remote: null, screen: 'age', sheet: null }); },

    setWdHeld(v) { set({ wdHeld: v }); },
    keepHeldData() { set({ wdHeld: null }); toast('wd.kept'); },
    async deleteHeldNow() {
      const p = port();
      if (!p?.deleteHeldHealthData) return 'unavailable';
      if (!reachable()) return 'failed';
      const r: PortResult<Record<string, never>> = await p.deleteHeldHealthData();
      if (!r.ok) return 'failed';
      set({ wdHeld: null, sheet: null });
      toast('wdheldel.done');
      return 'ok';
    },

    sessionExpired() {
      const id = get().session?.id;
      if (!id || leaving || get().sheet?.kind === 'expired' || resetSays(() => get().sessionExpired())) return;
      if (get().deletion.phase === 'sent') return; // the session ends with the account; the receipt says how it went
      // MB-744: the refresh of a deleted account is refused too, so nobody is asked to sign in to an account they deleted.
      if (get().deletion.phase === 'queued' || queuedAs?.accountId === id) { refused = true; set((s) => ({ deletion: { ...s.deletion, check: 'unknown' } })); return; }
      void oweToOutbox(id, true); // MB-833: the outbox needs no session; until it says the server took it, the words ask for a sign-in and promise nothing
      returnTo = { accountId: id, ...c.whereNow() };
      set({ sheet: { kind: 'expired' }, ...(get().withdrawPending ? { withdrawNeedsLogin: true } : {}) });
    },
    withdrawalAnswered(id, result) {
      if (id !== owedItem) return;
      set({ withdrawRefused: result === 'needs_sign_in', withdrawQueued: false });
      if (result === 'done') { owedItem = null; svc.local?.removeItem(OWED_LEFT_KEY); }
      // Under the "expired" dialog the vault still says a sign-in is needed to send it. The debt on the phone stays: the next sign-in settles it.
      if (result === 'done' && get().withdrawPending && id === `wd-${get().withdrawPending}`) set({ withdrawPending: null, withdrawNeedsLogin: false, withdrawTries: 0, withdrawSince: null, consentRecord: 'unknown' });
    },
    async readOwedLeft() {
      let left: { accountId?: unknown; id?: unknown; alone?: unknown } | null = null;
      try { left = JSON.parse(svc.local?.getItem(OWED_LEFT_KEY) ?? 'null'); } catch { /* unreadable: nothing is said */ }
      const who = left?.accountId;
      const id = left?.id;
      if (typeof who !== 'string' || typeof id !== 'string' || get().session || owedItem) return;
      owedItem = id; // its answer may come while the outbox is asked
      const state = await svc.outbox?.waiting?.(who, id).catch(() => null) ?? null;
      if (owedItem !== id || get().session || get().withdrawRefused) return;
      if (state === 'gone') { owedItem = null; svc.local?.removeItem(OWED_LEFT_KEY); } // MB-860: sent while the app was closed; what is owed keeps its own key
      set({ withdrawRefused: state === 'needs_sign_in', withdrawQueued: state === 'queued' && left?.alone === true });
    },
    returnPoint() { return returnTo; },
    async sessionEnded() {
      if (leaving || !get().session || resetSays(() => { void get().sessionEnded(); })) return;
      clearSignupSecret();
      void oweToOutbox(get().session?.id);
      closeSession();
      bound = null;
      returnTo = null;
      set({ session: null, remote: null, sheet: null, stepUp: null, stepUpToken: null });
      await c.wipeLocal();
      set({ screen: 'age', sheet: null });
    },
    refreshSession() {
      const now = port()?.session() ?? null;
      const held = get().session;
      if (now && held && now.id === held.id && (now.email !== held.email || now.newPhoneUntil !== held.newPhoneUntil || (now.name ?? null) !== (held.name ?? null) || now.kind !== held.kind || now.googleLinked !== held.googleLinked || JSON.stringify(now.legal) !== JSON.stringify(held.legal) || JSON.stringify(now.previousPhone) !== JSON.stringify(held.previousPhone))) set({ session: now, ...dueOf(now) });
    },

    relogin() {
      // The moments stay for the same account (`bound`); a sign-in of another one wipes them first (signedInTo).
      closeSession();
      set({ session: null, sheet: null, screen: 'age' });
      toast('expired.note');
    },

    async confirmDevice(reason) {
      const lock = svc.appLock;
      const turning = reason === 'lockon' || reason === 'lockoff';
      if (!lock) { if (turning) toast('applock.toast.needPhoneLock'); return 'error'; }
      if (turning) {
        // L1069: without the phone's own screen lock there is nothing to turn on, and nothing is asked.
        const can = await lock.canAuthenticate();
        if (can !== 'ok') {
          if (reason === 'lockoff' && can === 'no_device_lock') c.deviceLockGone();
          else toast('applock.toast.needPhoneLock');
          return 'error';
        }
        const r = await askPhone(lock, `bio.${reason}` as StrKey);
        const on = reason === 'lockon';
        const kept = r === 'ok' && c.setLock(on);
        if (r === 'ok') set({ sheet: null });
        toast(kept ? (on ? 'applock.toast.on' : 'applock.toast.off') : on ? 'applock.toast.notOn' : 'applock.toast.stillOn');
        return r === 'ok' && !kept ? 'error' : r;
      }
      const r = await askPhone(lock, `bio.${reason}` as StrKey);
      if (reason === 'unlock' && get().locked) {
        if (r === 'ok') c.unlock();
        // N-04: a phone with no screen lock can never answer 'ok'; only its own word for that opens the app.
        else if ((await lock.canAuthenticate()) === 'no_device_lock') c.deviceLockGone();
        return r;
      }
      if (r === 'ok') {
        const ph = get().set.phase;
        set({ sheet: null, ...(reason === 'unlock' ? { screen: (ph === 'playing' || ph === 'ended' ? 'playing' : 'session') as Screen } : {}) });
      }
      return r;
    },

    async reportSentence(kind, ref) {
      if (!svc.moments?.report) return 'unavailable';
      const item = { momentId: ref.momentId, sentenceKey: ref.sentenceKey, reason: kind, lang: lang() };
      // BE-848 (prototype :963): offline, unanswered, 401, 429 or 5xx, it is kept and sent when the line is back.
      const queued = (notBefore?: number): 'queued' | 'failed' => {
        if (!get().queueReport({ ...item, ...(notBefore !== undefined ? { notBefore } : {}) })) return 'failed';
        set({ sheet: null });
        toast('aireport.queued');
        return 'queued';
      };
      if (!reachable()) return queued();
      const r = await svc.moments.report(ref.momentId, { sentenceKey: item.sentenceKey, reason: item.reason, lang: item.lang });
      if (!r.ok && (r.status === 400 || r.status === 404)) return 'gone'; // never takeable (the moment is gone): nothing is kept, and the sheet says so, not "offline"
      if (!r.ok) return queued(r.status === 429 ? now().getTime() + (typeof r.retryAfterSec === 'number' && r.retryAfterSec > 0 ? r.retryAfterSec : 3600) * 1000 : undefined);
      set({ sheet: null });
      toast('aireport.sent');
      return 'sent';
    },

    async openPhoneSettings() { await svc.phone?.openSettings(); },

    termsDecline() { // L959; the question stays open for the next start
      set({ sheet: null, screen: 'termsno' });
      void get().endSet('user_stopped'); // that screen has no way to stop a set that plays
    },
    termsAccept() {
      const { session, termsDue, screen } = get();
      if (session && termsDue !== null) legal.agreed(session.id, termsDue);
      // L958; "read again" on the refusal screen leads here too, and that screen has no other way into the app.
      set({ sheet: null, termsDue: null, ...(screen === 'termsno' ? { screen: 'session' as Screen } : {}) });
      toast('termschg.done');
    },
    policyShown() {
      const { session, policyDue } = get();
      if (session && policyDue !== null) legal.told(session.id, policyDue);
      set({ sheet: { kind: 'polchg' }, policyDue: null });
    },

    async writeSupport(kind) {
      const from = openKind(get());
      const addr = t('support.address', lang());
      const subject = t(kind === 'abuse' ? 'support.subjectAbuse' : kind === 'rights' ? 'rights.subject' : 'support.subject', lang());
      // The owner's address is not set yet (a bracketed placeholder): it is never handed to a mail app.
      const sent = addressIsSet(addr) && svc.phone ? await svc.phone.openMail(addr, subject, svc.phone.supportDetails()) : false;
      if (!sent && (!from || openKind(get()) === from)) set({ sheet: { kind: 'nomail' } }); // not over a sheet that was closed meanwhile (RA-15)
      return sent;
    },

    async copySupport(what) {
      if (!svc.phone) return;
      const done = await svc.phone.copy(what === 'address' ? t('support.address', lang()) : svc.phone.supportDetails());
      if (done === true) toast(what === 'address' ? 'nomail.copiedAddr' : 'nomail.copiedInfo');
      else if (done === false) toast('nomail.copyFailed'); // W-03: a failed copy says so; 'shown' means Android itself told the person
    },
  };
  return slice;
}
