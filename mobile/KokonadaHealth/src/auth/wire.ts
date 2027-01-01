// Account and security wire types (seam SM-7): the HTTP routes H-30…H-53 (docs/contracts/http.md § Track 6).
// TypeScript types only — this module emits nothing at runtime. Error bodies use ApiError from src/net/wire.ts.

import type { KokonadaUser } from './auth';
import type { IsoTime, Lang } from '../net/wire';

export type PublicUser = KokonadaUser;

/** What a signature is made for; the server accepts it for nothing else (http.md H-31). */
export type InstallationPurpose = 'sign_in' | 'erase_token' | 'sign_out_others' | 'google_link';
/** `publicKey` on first use only; `sig` signs the server nonce from H-34 with its purpose and account. */
export type Installation = { installationId: string; publicKey?: string; model: string; nonce: string; sig: string };
/** `eraseToken` is null when the session was asked with no installation (the server binds it to a phone). */
export type Session = { token: string; refreshToken: string; eraseToken: string | null; user: PublicUser };

export type StepUpAction = 'export' | 'delete' | 'password' | 'email' | 'google_link' | 'google_unlink';

export type AuthErrorCode =
  | 'WEAK_PASSWORD' | 'INVALID_EMAIL'                                        // H-30
  | 'CODE_WRONG' | 'CODE_LOCKED' | 'CODE_EXPIRED' | 'CODE_STALE'             // H-31, H-36, H-40, H-44
  | 'SENDS_LIMITED'                                                          // H-32
  | 'INVALID_CREDENTIALS' | 'UNVERIFIED'                                     // H-33
  | 'WRONG_PASSWORD'                                                         // H-38
  | 'GOOGLE_ACCOUNT'                                                         // H-39, H-69, H-70
  | 'GOOGLE_UNVERIFIED' | 'GOOGLE_OTHER_EMAIL' | 'GOOGLE_TAKEN'               // H-69
  | 'NO_PASSWORD'                                                            // H-70
  | 'UNDO_EXPIRED'                                                           // H-41
  | 'EMAIL_HAS_PASSWORD_ACCOUNT';                                            // H-51
/** CODE_WRONG carries the tries left. */
export type CodeWrongError = { code: 'CODE_WRONG'; triesLeft: number };

// H-30 POST /api/auth/signup → always 202 {}
export type SignupBody = { email: string; password: string; lang: Lang };
export type Accepted = Record<string, never>;
// H-31 POST /api/auth/verify → Session. SEC-382-2: the signup's password travels with the code; a wrong one
// answers exactly as a wrong code (CODE_WRONG with triesLeft).
export type VerifyBody = { email: string; code: string; password: string; purpose: 'signup'; installation?: Installation };
// H-32 POST /api/auth/code/resend → 202
/** `lang` here, in H-35 and in H-39: the mail's language (the server reads he without it). */
export type ResendCodeBody = { email: string; purpose: 'signup' | 'reset'; lang?: Lang };
// H-33 POST /api/auth/login → Session
export type LoginBody = { email: string; password: string; installation?: Installation };
// H-34 POST /api/auth/nonce
export type NonceResponse = { nonce: string; expiresAt: IsoTime };
// H-35 POST /api/auth/password/reset/request → 202
export type ResetRequestBody = { email: string; lang?: Lang };
// H-36 POST /api/auth/password/reset/verify
export type ResetVerifyBody = { email: string; code: string };
export type ResetVerifyResponse = { resetToken: string };
// H-37 POST /api/auth/password/reset/confirm (reset token) → Session
export type ResetConfirmBody = { newPassword: string; installation?: Installation };
// H-38 POST /api/auth/password/change → Session
export type PasswordChangeBody = { currentPassword: string; newPassword: string };
// H-39 POST /api/auth/email/change/request → 202
export type EmailChangeRequestBody = { currentPassword: string; newEmail: string; lang?: Lang };
// H-40 POST /api/auth/email/change/confirm → Session
export type EmailChangeConfirmBody = { code: string };
// H-41 POST /api/auth/email/change/undo
export type EmailChangeUndoBody = { undoToken: string };
export type EmailChangeUndoResponse = { restored: true };
// H-42 POST /api/auth/sessions/revoke-others → Session: signed for `sign_out_others` and `user:<account id>`
export type RevokeOthersBody = { reason: 'user' | 'not_me'; installation: Installation };
// H-43 POST /api/auth/step-up/code → 202
/** `lang`: the mail's language (the server reads he without it). */
export type StepUpCodeBody = { action: StepUpAction; lang?: Lang };
// H-44 POST /api/auth/step-up/verify
export type StepUpVerifyBody = { action: StepUpAction; code: string };
export type StepUpVerifyResponse = { stepUpToken: string };
// H-45 POST /api/auth/erase-token: signed for `erase_token` and `user:<account id>`
export type EraseTokenBody = { installation: Installation };
export type EraseTokenResponse = { eraseToken: string; expiresAt: IsoTime };
// H-47 DELETE /api/auth/account (access + stepup delete, or erase) → 202
export type DeleteAccountBody = { clientAt: IsoTime };
export type DeleteAccountResponse = { receipt: string };
// H-48 GET /api/auth/account/deletion-status (receipt) — nothing else.
export type DeletionStatus = { state: 'pending' | 'done' };
// H-50 POST /api/auth/refresh: unchanged shape; a revoked device's family answers 401 SESSION_REVOKED.
// H-51 POST /api/auth/google (CHANGED): the body gains `installation`.
export type GoogleSignInV3Fields = { installation: Installation };
// H-69 POST /api/auth/google/link: signed for `google_link` and `google:<sub>`
export type GoogleLinkBody = { idToken: string; installation: Installation };
export type GoogleLinkResponse = { googleLinked: boolean };
// H-70 POST /api/auth/google/unlink → Session: signed for `sign_out_others` and `user:<account id>`, as H-42
export type GoogleUnlinkBody = { installation: Installation };
// H-52 POST /api/auth/apple: removed. H-53 POST /api/auth/logout: the same call; the phone's erase token then only withdraws.
