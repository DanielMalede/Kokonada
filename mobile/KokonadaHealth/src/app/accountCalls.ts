// The account port's server calls that both kinds of account share (http.md H-42 to H-49): step-up, deletion and its receipt, signing
// out every other phone, the export, and for an email account's Google sign-in (H-69, H-70). Each answers what the server said; a deletion is never "done" from here, only its
// receipt is handed back (the store asks for its state). The e-mail account's own routes (H-30 to H-40) are in emailCalls.ts.
import type { AccountApi } from '../auth/accountApi';
import { googleAccount, installationProof, type InstallationFor, type InstallationProofDeps } from '../auth/installationProof';
import type { GoogleLinkResponse, Installation } from '../auth/wire';
import type { GoogleStepOutcome } from '../auth/auth';
import type { ApiResult } from '../net/apiClient';
import type { AccountPort, AccountSession, PortFail, PortResult, Proof } from '../state/v3/accountPort';

export type GoogleConfirm = { type: 'ok'; email: string | null } | { type: 'cancelled' } | { type: 'failed' };

export type AccountCallsDeps = {
  api: Pick<AccountApi, 'stepUpCode' | 'stepUpVerify' | 'deleteAccount' | 'deletionStatus' | 'revokeOthers' | 'exportAccount'> & Partial<Pick<AccountApi, 'googleLink' | 'googleUnlink'>>;
  /** This phone's key and the server's nonce for it: "sign out the others" (H-42), linking Google (H-69) and unlinking it (H-70) are signed. */
  phone: InstallationProofDeps;
  /** Google's own window, always shown; the address of the account that was picked there. */
  confirmGoogle(): Promise<GoogleConfirm>;
  /** Google's own window, always shown, and the id token of the account picked there (H-69). */
  pickGoogle?(): Promise<GoogleStepOutcome>;
  /** Google was linked to this account, or unlinked: whoever answers session() says so from now on. */
  googleLinked?(accountId: string, on: boolean): void;
  /** The signed-in account's address, asked from the server when the phone does not hold it yet. */
  email(): Promise<string | null>;
  session(): AccountSession | null;
  newId(): string;
  now(): Date;
  /** Keeps the export's file for the phone to save or share. Absent while the phone cannot: then nothing is asked of the server. */
  keepExport?(data: unknown): Promise<{ handle: string; sizeLabel: string }>;
};

type Calls = Pick<AccountPort, 'stepUpCode' | 'stepUpVerify' | 'deleteAccount' | 'deletionStatus' | 'revokeOthers' | 'confirmIdentity' | 'exportData' | 'linkGoogle' | 'unlinkGoogle'>;

const fail = (code: string): PortFail => ({ ok: false, code });

/** A code of the contract; an old-style answer (`{ error: 'a sentence' }`: the general limit, a 5xx) has none, and its status speaks. */
const CODE = /^[A-Z][A-Z0-9_]*$/;
/** The server's codes as the store reads them; a call with no status never reached the server. */
export function portFail(r: Extract<ApiResult<unknown>, { ok: false }>): PortFail {
  const said = r.code !== undefined && CODE.test(r.code) ? r.code : undefined;
  const code = said === 'STEP_UP_REQUIRED' ? 'STEPUP_REQUIRED'
    : said ?? (r.malformed ? 'SERVER' : r.status === undefined ? 'NETWORK' : r.status === 429 ? 'RATE_LIMITED' : 'SERVER');
  return {
    ok: false, code, ...(r.triesLeft !== undefined ? { triesLeft: r.triesLeft } : {}),
    ...(r.retryAfterSec !== undefined ? { retryAfterSec: r.retryAfterSec } : {}),
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function createAccountCalls(d: AccountCallsDeps): Calls {
  /** One deletion, one key: a retry after a lost answer is the same deletion to the server. */
  let deletion: { accountId: string; key: string } | null = null;

  /** Google's window is the confirmation on a phone with no screen lock: it must be this account that comes back. */
  const confirmed = async (proof: Proof): Promise<PortFail | null> => {
    if (proof.password !== undefined) return fail('NOT_BUILT'); // the server has no password check on these routes
    if (!proof.google) return null;
    const mine = await d.email();
    if (!mine) return fail('NETWORK');
    const g = await d.confirmGoogle();
    if (g.type === 'cancelled') return fail('CANCELLED');
    return g.type === 'ok' && g.email !== null && same(g.email, mine) ? null : fail('WRONG_ACCOUNT');
  };

  /** This phone's signature for one request, or why there is none: what the server said to the nonce, or a phone that cannot sign. */
  const signed = async (what: InstallationFor): Promise<{ installation: Installation } | { stop: PortFail }> => {
    let asked: Awaited<ReturnType<InstallationProofDeps['nonce']>> | undefined;
    const installation = await installationProof({ ...d.phone, nonce: async () => { asked = await d.phone.nonce(); return asked; } }, what);
    if (installation) return { installation };
    return { stop: asked && !asked.ok ? portFail(asked) : fail('CANNOT_SIGN') };
  };
  const linked = (id: string, r: ApiResult<GoogleLinkResponse>, on: boolean): PortResult<{ googleLinked: boolean }> => {
    if (!r.ok) return portFail(r);
    if (r.data?.googleLinked !== on) return fail('SERVER');
    d.googleLinked?.(id, on);
    return { ok: true, data: { googleLinked: on } };
  };

  return {
    async linkGoogle(proof) {
      const id = d.session()?.id;
      if (!id) return fail('UNAUTHENTICATED');
      if (!d.pickGoogle || !d.api.googleLink) return fail('NOT_BUILT');
      const g = await d.pickGoogle();
      if (g.type === 'cancelled' || g.type === 'inProgress') return fail('CANCELLED');
      const account = g.type === 'idToken' ? googleAccount(g.idToken) : null;
      if (g.type === 'failed' || !account) return fail(g.type === 'failed' && g.kind === 'network' ? 'GOOGLE_OFFLINE' : 'GOOGLE_FAILED');
      if (d.session()?.id !== id) return fail('UNAUTHENTICATED'); // another account's session came while Google's window was open
      const s = await signed({ purpose: 'google_link', account });
      if ('stop' in s) return s.stop;
      return linked(id, await d.api.googleLink({ idToken: g.idToken, installation: s.installation }, proof.stepUpToken), true);
    },
    async unlinkGoogle(proof) {
      const id = d.session()?.id;
      if (!id) return fail('UNAUTHENTICATED');
      if (!d.api.googleUnlink) return fail('NOT_BUILT');
      // Every other session of the account ends with it, and the answer is this phone's new one: signed as H-42 is.
      const s = await signed({ purpose: 'sign_out_others', account: `user:${id}` });
      if ('stop' in s) return s.stop;
      const r = await d.api.googleUnlink({ installation: s.installation }, proof.stepUpToken);
      return linked(id, r.ok ? { ...r, data: { googleLinked: r.data.googleLinked !== false } } : r, false);
    },
    async stepUpCode(action, lang): Promise<PortResult<Record<string, never>>> {
      const r = await d.api.stepUpCode({ action, ...(lang ? { lang } : {}) });
      return r.ok ? { ok: true, data: {} } : portFail(r);
    },
    async stepUpVerify(action, code) {
      const r = await d.api.stepUpVerify({ action, code });
      if (!r.ok) return portFail(r);
      return typeof r.data?.stepUpToken === 'string' && r.data.stepUpToken ? { ok: true, data: { stepUpToken: r.data.stepUpToken } } : fail('SERVER');
    },
    async deleteAccount(proof) {
      const id = d.session()?.id;
      if (!id) return fail('UNAUTHENTICATED');
      const stop = await confirmed(proof);
      if (stop) return stop;
      if (d.session()?.id !== id) return fail('UNAUTHENTICATED'); // another account's session came while Google's window was open
      if (deletion?.accountId !== id) deletion = { accountId: id, key: d.newId() };
      const r = await d.api.deleteAccount({ clientAt: d.now().toISOString() }, { idempotencyKey: deletion.key, stepUpToken: proof.stepUpToken });
      if (!r.ok) return portFail(r);
      return typeof r.data?.receipt === 'string' && r.data.receipt ? { ok: true, data: { receipt: r.data.receipt } } : fail('SERVER');
    },
    async deletionStatus(receipt) {
      const r = await d.api.deletionStatus(receipt);
      if (!r.ok) return portFail(r);
      const state = r.data?.state;
      return state === 'done' || state === 'pending' ? { ok: true, data: { state } } : fail('SERVER');
    },
    async revokeOthers(reason) {
      const id = d.session()?.id;
      if (!id) return fail('UNAUTHENTICATED');
      const s = await signed({ purpose: 'sign_out_others', account: `user:${id}` });
      if ('stop' in s) return s.stop;
      const r = await d.api.revokeOthers({ reason, installation: s.installation });
      if (!r.ok) return portFail(r);
      const now = d.session();
      return now ? { ok: true, data: now } : fail('UNAUTHENTICATED');
    },
    async confirmIdentity(proof) {
      if (!proof.google) return fail('NOT_BUILT'); // the server has no password check on its own, and no proof is no proof
      return (await confirmed({ google: true })) ?? { ok: true, data: {} };
    },
    async exportData(proof) {
      if (!d.keepExport) return fail('NOT_BUILT');
      const stop = await confirmed(proof);
      if (stop) return stop;
      const r = await d.api.exportAccount(proof.stepUpToken);
      if (!r.ok) return portFail(r);
      try { return { ok: true, data: await d.keepExport(r.data) }; } catch { return fail('NO_SPACE'); }
    },
  };
}
