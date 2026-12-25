// The installation a sign-in carries (http.md H-34, H-51): a nonce of the server, signed by this phone's own key. With it the
// server makes this the account's one active phone and gives it an erase token, which a withdrawal or a deletion made with
// no network needs. Without it the person signs in all the same, so every failure and a long wait answer null.

import type { ApiResult } from '../net/apiClient';
import type { Installation, NonceResponse } from './wire';

/** The first signature also makes the key, which a security chip can take a few seconds for. */
export const PROOF_WAIT_MS = 6_000;

export type InstallationProofDeps = {
  supported(): boolean;
  nonce(): Promise<ApiResult<NonceResponse>>;
  sign(nonce: string): Promise<Installation | null>;
};

export async function installationProof(d: InstallationProofDeps): Promise<Installation | null> {
  if (!d.supported()) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), PROOF_WAIT_MS); });
  const proof = (async () => {
    const r = await d.nonce();
    return r.ok && typeof r.data?.nonce === 'string' && r.data.nonce ? d.sign(r.data.nonce) : null;
  })().catch(() => null);
  try { return await Promise.race([proof, late]); } finally { clearTimeout(timer); }
}
