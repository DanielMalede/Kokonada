// The account port: everything the v3 sign-in, account and privacy screens ask of "the session and the account".
// The screens and the store speak only this narrow port; it is implemented by the Google adapter in
// src/app/accountPort.ts over src/auth/ (the sensitive actions in src/app/accountCalls.ts, the e-mail accounts in emailCalls.ts).
//
// The email-account routes (H-30..H-40) are offered only while EMAIL_ACCOUNTS_ENABLED (src/app/flags.ts) is on; what they still
// wait for is a mail provider (OPEN-17). The export (H-49) answers `NOT_BUILT` while the phone cannot keep a file.
//
// Every call answers `{ ok: true, data }` or `{ ok: false, code }` and never throws; the screens render from `code`
// only (http.md § Conventions). `NETWORK` is a call that could not reach the server.
import type { AuthRevokedReason, Lang } from '../../net/wire';
import type { OnPhoneExport } from '../../storage/wordsStore';
import type { LegalVersions } from './legalVersions';
import type { PreviousPhone } from './previousPhone';

export type AccountKind = 'google' | 'email';

/** `newPhoneUntil`: the instant the 24 h window after a new installation ends (spec r12), or null. `name`: what the
 *  server calls the person (GET /me); absent or null while it is not known. `legal`: the versions of the terms and the policy
 *  it names; absent while it names none. `googleLinked`: an email account's, whether Google opens it too (H-69). */
export type AccountSession = { id: string; kind: AccountKind; email: string; newPhoneUntil: string | null; name?: string | null; legal?: LegalVersions; /** The phone signed in before this one; absent when there is none to tell of. */ previousPhone?: PreviousPhone; googleLinked?: boolean };

export type PortFail = { ok: false; code: string; retryAfterSec?: number; triesLeft?: number };
export type PortResult<T> = { ok: true; data: T } | PortFail;

/** authErrors.ts's kinds, plus the two the Google flow adds. `noAccount`: no Google account on the phone. */
export type GoogleFailKind =
  | 'network' | 'playServices' | 'noAccount' | 'noEmail' | 'rateLimited' | 'rejected' | 'server' | 'unknown'
  | 'termsOutdated' | 'attestationRequired' | 'emailHasPassword';

export type GoogleOutcome =
  | { type: 'signedIn'; session: AccountSession }
  | { type: 'cancelled' }
  | { type: 'failed'; kind: GoogleFailKind };

/** http.md H-43: the actions a new phone must confirm with a code from the email. */
export type StepUpAction = 'export' | 'delete' | 'password' | 'email' | 'google_link' | 'google_unlink';

/** What a sensitive call carries to prove who asks: a step-up token (new phone), a password, or a Google re-auth. */
export type Proof = { stepUpToken?: string; password?: string; google?: true };

export type PurposeOfCode = 'signup' | 'reset';

export interface AccountPort {
  /** The signed-in account, or null. */
  session(): AccountSession | null;
  /** The Google step and the exchange (H-51). A cancel is an outcome, never an error. */
  signInGoogle(lang: Lang): Promise<GoogleOutcome>;
  /** Ends the session on this phone (the server keeps the account). */
  signOut(): Promise<void>;
  /** The server ended this session itself (S-17, a finished deletion): the tokens this phone still holds go too. */
  ended?(reason: AuthRevokedReason): Promise<void>;

  // ── email accounts (EMAIL_ACCOUNTS_ENABLED) ──
  signup(email: string, password: string, lang: Lang): Promise<PortResult<Record<string, never>>>; // H-30
  verify(email: string, code: string, password: string): Promise<PortResult<AccountSession>>; // H-31
  resendCode(email: string, purpose: PurposeOfCode): Promise<PortResult<Record<string, never>>>; // H-32
  login(email: string, password: string): Promise<PortResult<AccountSession>>; // H-33
  resetRequest(email: string): Promise<PortResult<Record<string, never>>>; // H-35
  resetVerify(email: string, code: string): Promise<PortResult<{ resetToken: string }>>; // H-36
  resetConfirm(resetToken: string, newPassword: string): Promise<PortResult<unknown>>; // H-37: every device is signed out, this one too
  changePassword(current: string, next: string, proof: Proof): Promise<PortResult<AccountSession>>; // H-38
  requestEmailChange(current: string, newEmail: string, proof: Proof): Promise<PortResult<Record<string, never>>>; // H-39
  confirmEmailChange(code: string): Promise<PortResult<AccountSession>>; // H-40
  revokeOthers(reason: 'user' | 'not_me'): Promise<PortResult<AccountSession>>; // H-42

  /** H-69: Google's window and the link of the account picked there. CANCELLED: nothing was picked. GOOGLE_FAILED: Google did not answer; nothing was sent. */
  linkGoogle?(proof: Proof): Promise<PortResult<{ googleLinked: boolean }>>;
  unlinkGoogle?(proof: Proof): Promise<PortResult<{ googleLinked: boolean }>>; // H-70

  // ── sensitive actions ──
  stepUpCode(action: StepUpAction, lang?: Lang): Promise<PortResult<Record<string, never>>>; // H-43
  stepUpVerify(action: StepUpAction, code: string): Promise<PortResult<{ stepUpToken: string }>>; // H-44
  deleteAccount(proof: Proof): Promise<PortResult<{ receipt: string }>>; // H-47
  deletionStatus(receipt: string): Promise<PortResult<{ state: 'pending' | 'done' }>>; // H-48
  /**
   * SP-10: the person proves who they are and nothing is asked for: the export that waits on this phone is about to leave it.
   * Only for a phone with no screen lock (a password, or Google's window). An empty proof is never ok.
   */
  confirmIdentity?(proof: Proof): Promise<PortResult<Record<string, never>>>;
  exportData(proof: Proof): Promise<PortResult<{ handle: string; sizeLabel: string }>>; // H-49
  /**
   * Deletes the health data a withdrawal from a new phone held back, before its retention date. No contract item
   * names this route yet (a gap the progress file lists); until it exists the adapter leaves the method out and the
   * store answers 'unavailable'.
   */
  deleteHeldHealthData?(): Promise<PortResult<Record<string, never>>>;
}

/** The phone's own side doors the account screens use (mail app, clipboard, settings, the export's files). */
/** 'gone': the waiting copy of the export was removed (24 hours). 'failed': the file was not written, or the share sheet did not open. 'left_behind': not saved, and a part of a file may have stayed where the person chose. */
export type DeviceResult = 'ok' | 'denied' | 'unsupported' | 'cancelled' | 'no_space' | 'gone' | 'failed' | 'left_behind';
export interface DevicePort {
  /** Opens the mail app with the address, subject and body; false when there is none. */
  openMail(to: string, subject: string, body: string): Promise<boolean>;
  /** 'shown': copied, and the phone itself already told the person (Android 13 and up). False: nothing was copied. */
  copy(text: string): Promise<boolean | 'shown'>;
  openSettings(): Promise<void>;
  /** Removes the picture the last share left on the phone for the app that received it. */
  clearShared?(): Promise<void>;
  /**
   * The export's two files: saved to a folder the person picks, or shared. `onPhone`: the person's own words, which the
   * server never had (DEC-215); the writer adds them to the file on this phone, and they go nowhere else.
   */
  saveExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult>;
  shareExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult>;
  /** Version, phone model and Android version for the support mail (no health data, no moments). */
  supportDetails(): string;
}

/** The two native facades the account flows read (src/native/appLock.ts, outbox.ts), narrowed to what they call. */
export interface AppLockPort {
  canAuthenticate(): Promise<'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported'>;
  authenticate(texts: { title: string; cancel: string }): Promise<'ok' | 'cancel' | 'error'>;
  /**
   * SP-1: whether the Kokonada lock was on, kept outside the encrypted store and readable in the first frame; null: not known.
   * No secret and nothing personal. It decides only when the setting itself cannot be read.
   */
  readonly flagAtStart?: boolean | null;
  setFlag?(on: boolean): Promise<void>;
  /** The lock timer's clock: it runs in deep sleep and never goes back (SystemClock.elapsedRealtime). */
  elapsedRealtime?(): number;
  /** N-04 deviceLockRemoved: the phone's own screen lock was removed. */
  onDeviceLockRemoved?(cb: () => void): () => void;
}
export type OutboxItemIn =
  | { kind: 'account_delete'; id: string; accountId: string; clientAt: string; deviceId: string; /** A request of it may have gone out already. */ tried?: boolean }
  /** MB-740: a withdrawal still owed at a sign-out, for its own account and grant. */
  | { kind: 'consent_withdraw'; id: string; accountId: string; grantId: string; clientAt: string; deviceId: string };
export interface OutboxPort {
  /** N-02: queues the item for WorkManager; an account deletion can be `not_allowed` when the device may not queue one (spec r11, r12). */
  enqueue(item: OutboxItemIn): Promise<{ queued: true } | { queued: false; reason: 'not_allowed' }>;
  /**
   * Takes a queued deletion back ("ביטול המחיקה", MB-716). True only when it still waited and never left the phone; false
   * says nothing about whether the server carried it out.
   */
  cancel?(accountId: string, id: string): Promise<boolean>;
  /** MB-744: the server confirmed this queued deletion, perhaps while the app was closed. */
  deletionConfirmed?(accountId: string, id: string): Promise<boolean>;
  /** The outbox just had a deletion confirmed while the app is open. */
  onDeletionSent?(cb: () => void): () => void;
  /** The outbox had an answer for a consent withdrawal: the server holds that grant no more, or it takes nothing from this phone without a sign-in. */
  onWithdrawal?(cb: (id: string, result: 'done' | 'needs_sign_in') => void): () => void;
  /** MB-854: what one queued item of an account waits for (N-02 `list`); 'gone': it is not in the queue; null: the queue could not be read (MB-860). */
  waiting?(accountId: string, id: string): Promise<'queued' | 'needs_sign_in' | 'gone' | null>;
  /** N-02 forgetAccount: the account is gone, so its erase token on this phone goes too (kept while a withdrawal waits). */
  forget?(accountId: string): Promise<unknown>;
  /** MB-428: a queue (or the token it is sent with) that could not be read was set aside: the accounts, `*` for all of them. */
  onUnreadable?(cb: (accountIds: string[]) => void): () => void;
  /** Asks the server for a new erase token when this phone holds none that lasts. Never rejects. */
  renewToken?(accountId: string): Promise<void>;
}
