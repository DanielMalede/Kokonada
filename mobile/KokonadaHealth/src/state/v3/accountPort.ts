// The account port: everything the v3 sign-in, account and privacy screens ask of "the session and the account".
// The screens and the store speak only this narrow port; it is implemented by the Google adapter in
// src/app/accountPort.ts over src/auth/ today, and by track 6's account client later.
//
// TODO(track 6, http.md H-30..H-48): the email-account routes (signup, verify, resend, login, reset, change
// password, change email, revoke-others, step-up, deletion, deletion-status, export) are implemented by track 6's
// accountApi, which is not on this branch. Until it is, the production adapter answers `NOT_BUILT` for each of
// them, and the whole email part stays behind EMAIL_ACCOUNTS_ENABLED (src/app/flags.ts, false).
//
// Every call answers `{ ok: true, data }` or `{ ok: false, code }` and never throws; the screens render from `code`
// only (http.md § Conventions). `NETWORK` is a call that could not reach the server.
import type { AuthRevokedReason, Lang } from '../../net/wire';
import type { OnPhoneExport } from '../../storage/wordsStore';

export type AccountKind = 'google' | 'email';

/** `newPhoneUntil`: the instant the 24 h window after a new installation ends (spec r12), or null. */
export type AccountSession = { id: string; kind: AccountKind; email: string; newPhoneUntil: string | null };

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
  resetConfirm(resetToken: string, newPassword: string): Promise<PortResult<AccountSession>>; // H-37
  changePassword(current: string, next: string, proof: Proof): Promise<PortResult<AccountSession>>; // H-38
  requestEmailChange(current: string, newEmail: string, proof: Proof): Promise<PortResult<Record<string, never>>>; // H-39
  confirmEmailChange(code: string): Promise<PortResult<AccountSession>>; // H-40
  revokeOthers(reason: 'user' | 'not_me'): Promise<PortResult<AccountSession>>; // H-42

  // ── sensitive actions ──
  stepUpCode(action: StepUpAction): Promise<PortResult<Record<string, never>>>; // H-43
  stepUpVerify(action: StepUpAction, code: string): Promise<PortResult<{ stepUpToken: string }>>; // H-44
  deleteAccount(proof: Proof): Promise<PortResult<{ receipt: string }>>; // H-47
  deletionStatus(receipt: string): Promise<PortResult<{ state: 'pending' | 'done' }>>; // H-48
  exportData(proof: Proof): Promise<PortResult<{ handle: string; sizeLabel: string }>>; // H-49
  /**
   * Deletes the health data a withdrawal from a new phone held back, before its retention date. No contract item
   * names this route yet (a gap the progress file lists); until it exists the adapter leaves the method out and the
   * store answers 'unavailable'.
   */
  /** Reports the explanation sentence of a set ("למה המוזיקה הזו"). No contract item names a route yet; optional until one exists. */
  reportSentence?(kind: 'offensive' | 'untrue' | 'other', sentence: string): Promise<PortResult<Record<string, never>>>;
  deleteHeldHealthData?(): Promise<PortResult<Record<string, never>>>;
}

/** The phone's own side doors the account screens use (mail app, clipboard, settings, share). */
export type DeviceResult = 'ok' | 'denied' | 'unsupported' | 'cancelled' | 'no_space';
export interface DevicePort {
  /** Opens the mail app with the address, subject and body; false when there is none. */
  openMail(to: string, subject: string, body: string): Promise<boolean>;
  copy(text: string): Promise<boolean>;
  openSettings(): Promise<void>;
  /** The share card of a moment (colour and points, optional word and date), saved to photos or shared. */
  saveCard(card: ShareCard): Promise<DeviceResult>;
  shareCard(card: ShareCard): Promise<DeviceResult>;
  /**
   * The export's two files: saved to a folder the person picks, or shared. `onPhone`: the person's own words, which the
   * server never had (DEC-215); the writer adds them to the file on this phone, and they go nowhere else.
   */
  saveExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult>;
  shareExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult>;
  /** Version, phone model and Android version for the support mail (no health data, no moments). */
  supportDetails(): string;
}

export type ShareCard = { momentId: string; word: string | null; date: string | null };

/** The two native facades the account flows read (src/native/appLock.ts, outbox.ts), narrowed to what they call. */
export interface AppLockPort {
  canAuthenticate(): Promise<'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported'>;
  authenticate(texts: { title: string; cancel: string }): Promise<'ok' | 'cancel' | 'error'>;
  /** The lock timer's clock: it runs in deep sleep and never goes back (SystemClock.elapsedRealtime). */
  elapsedRealtime?(): number;
  /** N-04 deviceLockRemoved: the phone's own screen lock was removed. */
  onDeviceLockRemoved?(cb: () => void): () => void;
}
export interface OutboxPort {
  /** N-02: queues the account deletion for WorkManager; `not_allowed` when the device may not queue one (spec r11, r12). */
  enqueue(item: { kind: 'account_delete'; id: string; accountId: string; clientAt: string; deviceId: string }): Promise<{ queued: true } | { queued: false; reason: 'not_allowed' }>;
  /**
   * Takes a queued deletion back ("ביטול המחיקה"). The native outbox (N-02) has no such call yet, so the production
   * adapter leaves it out and the screen offers no cancel (a gap the progress file lists).
   */
  cancel?(kind: 'account_delete'): Promise<void>;
}
