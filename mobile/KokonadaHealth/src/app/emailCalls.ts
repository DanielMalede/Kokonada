// The account port's calls for an account with an e-mail and a password (http.md H-30 to H-40) over accountApi. A password or a
// code is handed to the one request it is for: nothing here keeps, logs or answers one, and a failure is a code alone. A sign-in
// carries this phone's signature (H-31, H-34) for `password:<address>`; a phone that cannot sign, or whose signature the server
// refuses, signs in without it, as with Google.
import type { AccountApi } from '../auth/accountApi';
import { installationProof, type InstallationProofDeps } from '../auth/installationProof';
import type { Installation, PublicUser } from '../auth/wire';
import type { ApiResult } from '../net/apiClient';
import type { AccountPort, AccountSession, PortFail, PortResult } from '../state/v3/accountPort';
import type { Lang, StrKey } from '../i18n/v3/t';
import { portFail } from './accountCalls';

type Routes = 'signup' | 'verify' | 'resendCode' | 'login' | 'resetRequest' | 'resetVerify' | 'resetConfirm' | 'changePassword' | 'requestEmailChange' | 'confirmEmailChange';

export type EmailCallsDeps = {
  api: Pick<AccountApi, Routes>;
  phone: InstallationProofDeps;
  /** The language the app speaks now: the mail's. */
  lang(): Lang;
  session(): AccountSession | null;
  /** The session of a sign-in is installed: whoever answers session() says so from now on. Null: it ended meanwhile. */
  entered(user: PublicUser, toast: StrKey): Promise<AccountSession | null>;
  /** The held session was renewed by its own change (a password, an address): the same account, its details new. */
  renewed(user: PublicUser): void;
  /** A new password signed every device out, this one too. */
  passwordReset(): Promise<void>;
};

const fail = (code: string): PortFail => ({ ok: false, code });
const accepted = (r: ApiResult<unknown>): PortResult<Record<string, never>> => (r.ok ? { ok: true, data: {} } : portFail(r));

export function createEmailCalls(d: EmailCallsDeps): Pick<AccountPort, Routes> {
  /** The code step was reached from a sign-in: the account was there already, and only its address was not verified. */
  let known = false;

  const signature = async (email: string): Promise<{ installation?: Installation }> => {
    const installation = await installationProof(d.phone, { purpose: 'sign_in', account: `password:${email.trim().toLowerCase()}` });
    return installation ? { installation } : {};
  };
  const signedIn = async (r: ApiResult<PublicUser>, toast: StrKey): Promise<PortResult<AccountSession>> => {
    if (!r.ok) return portFail(r);
    const s = await d.entered(r.data, toast);
    return s ? { ok: true, data: s } : fail('SESSION_CHANGED');
  };
  const renewed = (r: ApiResult<PublicUser>): PortResult<AccountSession> => {
    if (!r.ok) return portFail(r);
    d.renewed(r.data);
    const s = d.session();
    return s ? { ok: true, data: s } : fail('UNAUTHENTICATED');
  };

  return {
    async signup(email, password, lang) {
      known = false;
      return accepted(await d.api.signup({ email, password, lang }));
    },
    async verify(email, code, password) {
      const phone = await signature(email);
      let r = await d.api.verify({ email, code, password, purpose: 'signup', ...phone });
      // The server spends the code and marks the account verified before it looks at the signature. So when it is the signature
      // that was refused the account is open, and the same password signs in to it; the code would only read as expired.
      if (!r.ok && phone.installation && (r.code === 'BAD_REQUEST' || r.code === 'UNAVAILABLE')) r = await d.api.login({ email, password });
      return signedIn(r, known ? 'e.toast.verified' : 'e.toast.created');
    },
    async resendCode(email, purpose) { return accepted(await d.api.resendCode({ email, purpose, lang: d.lang() })); },
    async login(email, password) {
      const phone = await signature(email);
      let r = await d.api.login({ email, password, ...phone });
      if (!r.ok && phone.installation && r.code === 'BAD_REQUEST') r = await d.api.login({ email, password });
      if (!r.ok && r.code === 'UNVERIFIED') known = true;
      return signedIn(r, 'e.toast.signedIn');
    },
    async resetRequest(email) { return accepted(await d.api.resetRequest({ email, lang: d.lang() })); },
    async resetVerify(email, code) {
      const r = await d.api.resetVerify({ email, code });
      if (!r.ok) return portFail(r);
      return typeof r.data?.resetToken === 'string' && r.data.resetToken ? { ok: true, data: { resetToken: r.data.resetToken } } : fail('SERVER');
    },
    async resetConfirm(resetToken, newPassword) {
      // No signature: this phone is signed out by the change too, so there is no session to bind it to (the next sign-in binds it).
      const r = await d.api.resetConfirm(resetToken, { newPassword });
      if (r.ok) await d.passwordReset();
      return accepted(r);
    },
    async changePassword(current, next, proof) {
      return renewed(await d.api.changePassword({ currentPassword: current, newPassword: next }, proof.stepUpToken));
    },
    async requestEmailChange(current, newEmail, proof) {
      return accepted(await d.api.requestEmailChange({ currentPassword: current, newEmail, lang: d.lang() }, proof.stepUpToken));
    },
    async confirmEmailChange(code) { return renewed(await d.api.confirmEmailChange({ code })); },
  };
}
