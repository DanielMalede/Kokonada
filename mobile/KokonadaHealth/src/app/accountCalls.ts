// The account port's server calls for a Google account (http.md H-42 to H-49): step-up, deletion and its receipt, signing
// out every other phone, the export. Each answers what the server said; a deletion is never "done" from here, only its
// receipt is handed back (the store asks for its state). The e-mail account's own routes are not here: they wait for
// EMAIL_ACCOUNTS_ENABLED and for the installation key the server binds a phone with.
import type { AccountApi } from '../auth/accountApi';
import { installationProof, type InstallationProofDeps } from '../auth/installationProof';
import type { ApiResult } from '../net/apiClient';
import type { AccountPort, AccountSession, PortFail, PortResult, Proof } from '../state/v3/accountPort';

export type GoogleConfirm = { type: 'ok'; email: string | null } | { type: 'cancelled' } | { type: 'failed' };

export type AccountCallsDeps = {
  api: Pick<AccountApi, 'stepUpCode' | 'stepUpVerify' | 'deleteAccount' | 'deletionStatus' | 'revokeOthers' | 'exportAccount'>;
  /** This phone's key and the server's nonce for it: "sign out the others" is signed (H-42). */
  phone: InstallationProofDeps;
  /** Google's own window, always shown; the address of the account that was picked there. */
  confirmGoogle(): Promise<GoogleConfirm>;
  /** The signed-in account's address, asked from the server when the phone does not hold it yet. */
  email(): Promise<string | null>;
  session(): AccountSession | null;
  newId(): string;
  now(): Date;
  /** Keeps the export's file for the phone to save or share. Absent while the phone cannot: then nothing is asked of the server. */
  keepExport?(data: unknown): Promise<{ handle: string; sizeLabel: string }>;
};

type Calls = Pick<AccountPort, 'stepUpCode' | 'stepUpVerify' | 'deleteAccount' | 'deletionStatus' | 'revokeOthers' | 'confirmIdentity' | 'exportData'>;

const fail = (code: string): PortFail => ({ ok: false, code });

/** The server's codes as the store reads them; a call with no status never reached the server. */
export function portFail(r: Extract<ApiResult<unknown>, { ok: false }>): PortFail {
  const code = r.code === 'STEP_UP_REQUIRED' ? 'STEPUP_REQUIRED'
    : r.code ?? (r.malformed ? 'SERVER' : r.status === undefined ? 'NETWORK' : r.status === 429 ? 'RATE_LIMITED' : 'SERVER');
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

  return {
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
      let asked: Awaited<ReturnType<InstallationProofDeps['nonce']>> | undefined;
      const phone = { ...d.phone, nonce: async () => { asked = await d.phone.nonce(); return asked; } };
      const installation = await installationProof(phone, { purpose: 'sign_out_others', account: `user:${id}` });
      if (!installation) return asked && !asked.ok ? portFail(asked) : fail('CANNOT_SIGN');
      const r = await d.api.revokeOthers({ reason, installation });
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
