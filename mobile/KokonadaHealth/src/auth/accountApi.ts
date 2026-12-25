// The account and security calls of track 6 (docs/contracts/http.md H-30…H-49), typed by ./wire.ts.
// Every answer is an ApiResult; nothing throws. A Session answer is installed before it is returned: the v2 record
// in the keychain (through AuthSession) and the erase token handed to the outbox (N-02 setEraseToken) with its
// expiry. The erase token is never kept in JS memory here. Email accounts are behind EMAIL_ACCOUNTS_ENABLED on the
// server: while it is off, those routes answer 404 and the UI never offers them.

import { apiClient, type ApiClient, type ApiResult } from '../net/apiClient';
import * as Outbox from '../native/outbox';
import { jwtClaims } from './base64Url';
import { authSession } from './session';
import { SESSION_UID_PATTERN, type AuthSession } from './authSession';
import type {
  Accepted, DeleteAccountBody, DeleteAccountResponse, DeletionStatus, EmailChangeConfirmBody, EmailChangeRequestBody,
  EmailChangeUndoBody, EmailChangeUndoResponse, EraseTokenBody, EraseTokenResponse, GoogleLinkBody, GoogleLinkResponse, GoogleUnlinkBody, LoginBody, NonceResponse, PasswordChangeBody,
  PublicUser, ResendCodeBody, ResetConfirmBody, ResetRequestBody, ResetVerifyBody, ResetVerifyResponse,
  RevokeOthersBody, Session, SignupBody, StepUpCodeBody, StepUpVerifyBody, StepUpVerifyResponse, VerifyBody,
} from './wire';

type Method = 'GET' | 'POST' | 'DELETE' | 'PUT';

export interface AccountApiDeps {
  api: Pick<ApiClient, 'send'>;
  session: Pick<AuthSession, 'setSession' | 'getSessionUid' | 'renewSession' | 'sessionEpoch' | 'whileRenewing' | 'clear'>;
  outbox: { setEraseToken: (accountId: string, token: string, expiresAt: string) => Promise<void> };
  /** The phone's clock: a sign-in's time is kept with its session (MB-442). */
  now?: () => number;
}

/** H-38, H-39: the 401 that is about the password typed, not about the session. */
const PASSWORD_REFUSED = ['WRONG_PASSWORD'];

const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

// The erase token's expiry, read from its `exp` claim (the server signs it; this only reads when to drop it).
export function eraseTokenExpiry(token: string): string | null {
  const exp = jwtClaims(token)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) && exp > 0 ? new Date(exp * 1000).toISOString() : null;
}

export function createAccountApi(deps: AccountApiDeps) {
  const { api, session, outbox, now } = deps;

  async function handErase(accountId: string | null, token: string, expiresAt: string | null): Promise<void> {
    if (!accountId || !expiresAt) return;
    try { await outbox.setEraseToken(accountId, token, expiresAt); } catch { /* the outbox asks again (H-45) */ }
  }

  // Installs a Session answer; a malformed one is refused and nothing changes. The erase token is null for a session
  // asked with no installation (the server binds it to a phone): the session is installed, the outbox gets nothing.
  // `epoch`: the held session the call went out under. For the same account the answer renews that session (this phone
  // stays signed in and nothing restarts); a session that ended or changed meanwhile is not replaced.
  async function install(result: ApiResult<Session>, epoch?: number): Promise<ApiResult<PublicUser>> {
    if (!result.ok) return result;
    const s = result.data as (Omit<Partial<Session>, 'eraseToken'> & { eraseToken?: unknown }) | null;
    const uid = (s?.user as { id?: unknown } | undefined)?.id;
    const erase = s?.eraseToken;
    const eraseOk = erase === null || erase === undefined || isText(erase);
    if (!s || !isText(s.token) || !isText(s.refreshToken) || !eraseOk || typeof uid !== 'string' || !SESSION_UID_PATTERN.test(uid)) {
      return { ok: false, malformed: true, error: 'invalid session' };
    }
    if (epoch !== undefined) {
      if (session.getSessionUid() !== uid || !(await session.renewSession({ access: s.token, refresh: s.refreshToken }, { onlyIfEpoch: epoch }))) {
        return { ok: false, code: 'SESSION_CHANGED', error: 'the session changed' };
      }
      if (isText(erase)) await handErase(uid, erase, eraseTokenExpiry(erase));
    } else {
      const before = session.sessionEpoch();
      const kept = session.setSession({ v: 2, access: s.token, refresh: s.refreshToken, uid, ...(now ? { signedInAt: now() } : {}) });
      const mine = session.sessionEpoch();
      // A session the keychain did not take would be gone at the next start: this sign-in fails now, where it can be retried.
      try { await kept; } catch {
        if (mine !== before) await session.clear({ onlyIfEpoch: mine }).catch(() => undefined);
        return { ok: false, code: 'NOT_KEPT', error: 'the session was not kept' };
      }
      if (isText(erase)) void handErase(uid, erase, eraseTokenExpiry(erase)); // the sign-in does not wait for the outbox
    }
    return { ok: true, data: s.user as PublicUser };
  }

  const pub = <T>(method: Method, path: string, body?: unknown) => api.send<T>(method, path, { body, auth: 'none' });
  const own = <T>(method: Method, path: string, body?: unknown, stepUpToken?: string, more: Record<string, string> = {}, refusals?: readonly string[]) =>
    api.send<T>(method, path, { body, refusals, headers: { ...more, ...(stepUpToken ? { 'X-Step-Up-Token': stepUpToken } : {}) } });

  const renew = async (ask: () => Promise<ApiResult<Session>>) => {
    const epoch = session.sessionEpoch();
    return session.whileRenewing(async () => install(await ask(), epoch));
  };

  return {
    signup: (b: SignupBody) => pub<Accepted>('POST', '/api/auth/signup', b),                                   // H-30
    verify: async (b: VerifyBody) => install(await pub<Session>('POST', '/api/auth/verify', b)),               // H-31
    resendCode: (b: ResendCodeBody) => pub<Accepted>('POST', '/api/auth/code/resend', b),                      // H-32
    login: async (b: LoginBody) => install(await pub<Session>('POST', '/api/auth/login', b)),                  // H-33
    nonce: () => pub<NonceResponse>('POST', '/api/auth/nonce'),                                                 // H-34
    resetRequest: (b: ResetRequestBody) => pub<Accepted>('POST', '/api/auth/password/reset/request', b),       // H-35
    resetVerify: (b: ResetVerifyBody) => pub<ResetVerifyResponse>('POST', '/api/auth/password/reset/verify', b), // H-36
    // H-37: a new password signs every device out, this one too, and the person signs in with it (prototype L499). So the
    // session the server answers with is not installed: it is ended there at once, and nothing of it is kept.
    resetConfirm: async (resetToken: string, b: ResetConfirmBody): Promise<ApiResult<Accepted>> => {
      const r = await api.send<Partial<Session> | null>('POST', '/api/auth/password/reset/confirm', { body: b, auth: { bearer: resetToken } });
      if (!r.ok) return r;
      const { token, refreshToken } = r.data ?? {};
      if (isText(token)) void api.send('POST', '/api/auth/logout', { body: { refreshToken }, auth: { bearer: token } });
      return { ok: true, data: {} };
    },
    changePassword: async (b: PasswordChangeBody, stepUpToken?: string) =>                                     // H-38
      renew(() => own<Session>('POST', '/api/auth/password/change', b, stepUpToken, {}, PASSWORD_REFUSED)),
    requestEmailChange: (b: EmailChangeRequestBody, stepUpToken?: string) =>                                   // H-39
      own<Accepted>('POST', '/api/auth/email/change/request', b, stepUpToken, {}, PASSWORD_REFUSED),
    confirmEmailChange: async (b: EmailChangeConfirmBody) =>                                                   // H-40
      renew(() => own<Session>('POST', '/api/auth/email/change/confirm', b)),
    undoEmailChange: (b: EmailChangeUndoBody) => pub<EmailChangeUndoResponse>('POST', '/api/auth/email/change/undo', b), // H-41
    revokeOthers: async (b: RevokeOthersBody, stepUpToken?: string) =>                                         // H-42
      renew(() => own<Session>('POST', '/api/auth/sessions/revoke-others', b, stepUpToken)),
    stepUpCode: (b: StepUpCodeBody) => own<Accepted>('POST', '/api/auth/step-up/code', b),                     // H-43
    stepUpVerify: (b: StepUpVerifyBody) => own<StepUpVerifyResponse>('POST', '/api/auth/step-up/verify', b),   // H-44
    refreshEraseToken: async (b: EraseTokenBody): Promise<ApiResult<EraseTokenResponse>> => {                                   // H-45
      const uid = session.getSessionUid(); // the account it is asked for, whoever is signed in when the answer comes
      const r = await own<EraseTokenResponse>('POST', '/api/auth/erase-token', b);
      if (r.ok && isText(r.data?.eraseToken) && isText(r.data?.expiresAt)) {
        await handErase(uid, r.data.eraseToken, r.data.expiresAt);
      }
      return r;
    },
    googleLink: (b: GoogleLinkBody, stepUpToken?: string) =>                                                   // H-69
      own<GoogleLinkResponse>('POST', '/api/auth/google/link', b, stepUpToken),
    googleUnlink: async (b: GoogleUnlinkBody, stepUpToken?: string) =>                                         // H-70
      renew(() => own<Session>('POST', '/api/auth/google/unlink', b, stepUpToken)),
    /** The erase token of a sign-in's answer (H-51), handed straight to the outbox with its own expiry. Never rejects. */
    holdEraseToken: (accountId: string, token: string) => handErase(accountId, token, eraseTokenExpiry(token)),
    deleteAccount: (b: DeleteAccountBody, opts: { idempotencyKey: string; stepUpToken?: string }) =>         // H-47
      own<DeleteAccountResponse>('DELETE', '/api/auth/account', b, opts.stepUpToken, { 'Idempotency-Key': opts.idempotencyKey }),
    exportAccount: (stepUpToken?: string) =>                                                                   // H-49
      own<Record<string, unknown>>('GET', '/api/auth/account/export', undefined, stepUpToken),
    deletionStatus: (receipt: string) =>                                                                       // H-48
      api.send<DeletionStatus>('GET', '/api/auth/account/deletion-status', { auth: { bearer: receipt } }),
  };
}

export type AccountApi = ReturnType<typeof createAccountApi>;

export const accountApi: AccountApi = createAccountApi({ api: apiClient, session: authSession, outbox: Outbox, now: () => Date.now() });
