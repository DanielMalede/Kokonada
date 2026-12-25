// The installation a sign-in, a request for an erase token or "sign out the others" carries (http.md H-31, H-34, H-42, H-45,
// H-51, H-69): a nonce of the server,
// signed by this phone's own key for one purpose and one account. With it a sign-in makes this the account's one active phone
// and gets an erase token, which a withdrawal or a deletion made with no network needs. Without it the person signs in all the
// same, so every failure and a long wait answer null.

import type { ApiResult } from '../net/apiClient';
import { jwtClaims } from './base64Url';
import type { Installation, InstallationPurpose, NonceResponse } from './wire';

/** The first signature also makes the key, which a security chip can take a few seconds for. */
export const PROOF_WAIT_MS = 6_000;

export type InstallationProofDeps = {
  supported(): boolean;
  nonce(): Promise<ApiResult<NonceResponse>>;
  sign(purpose: InstallationPurpose, account: string, nonce: string): Promise<Installation | null>;
};

/** `account`: `google:<sub>` at a Google sign-in and when one is linked, `password:<address>` at one with an email, `user:<account id>` for a request of a session. */
export type InstallationFor = { purpose: InstallationPurpose; account: string };

/** The account a Google id token names, as the server names it from the same token; null when it cannot be read. */
export function googleAccount(idToken: string): string | null {
  const sub = jwtClaims(idToken)?.sub;
  return typeof sub === 'string' && sub ? `google:${sub}` : null;
}

export async function installationProof(d: InstallationProofDeps, { purpose, account }: InstallationFor): Promise<Installation | null> {
  if (!d.supported()) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), PROOF_WAIT_MS); });
  const proof = (async () => {
    const r = await d.nonce();
    return r.ok && typeof r.data?.nonce === 'string' && r.data.nonce ? d.sign(purpose, account, r.data.nonce) : null;
  })().catch(() => null);
  try { return await Promise.race([proof, late]); } finally { clearTimeout(timer); }
}
