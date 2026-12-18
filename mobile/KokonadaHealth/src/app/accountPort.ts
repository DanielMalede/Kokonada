// The production AccountPort for the tester build: Google sign-in over src/auth/ and nothing else. Google's own step
// and the backend exchange (H-51) run through googleStep() and exchangeGoogle(); the session pair is installed into
// the one AuthSession token plane, which the socket and the REST client read. Every email-account route answers
// NOT_BUILT: track 6's accountApi (http.md H-30..H-48) is not on this branch, and the screens that call them stay behind
// EMAIL_ACCOUNTS_ENABLED (flags.ts, false). The methods the contract has no route for yet (held health data, sentence
// reports) are left out, so the store answers 'unavailable'.
//
// TODO(track 6, H-30..H-48; integration): the exchange carries `ageAttestation`, `ageConsent` and `terms` only when the
// age check and the terms screens hand them over (ExchangeSends); until the coordinator reconciles that wire this adapter
// sends none, and a server that requires them answers `attestationRequired` / `termsOutdated`, which the sign-in screen
// shows as its own lines.
import { authSession } from '../auth/session';
import { currentUserStore } from '../auth/currentUser';
import { exchangeGoogle, googleStep, signOut as googleSignOut, type KokonadaUser } from '../auth/auth';
import type { AccountPort, AccountSession, GoogleFailKind, GoogleOutcome, PortFail } from '../state/v3/accountPort';

const NOT_BUILT: PortFail = { ok: false, code: 'NOT_BUILT' };
const notBuilt = async (): Promise<PortFail> => NOT_BUILT;

const FAIL_KINDS: readonly GoogleFailKind[] = [
  'network', 'playServices', 'noAccount', 'noEmail', 'rateLimited', 'rejected', 'server', 'unknown',
  'termsOutdated', 'attestationRequired', 'emailHasPassword',
];
const asKind = (k: string): GoogleFailKind => (FAIL_KINDS as readonly string[]).includes(k) ? (k as GoogleFailKind) : 'unknown';

const sessionOf = (u: KokonadaUser): AccountSession => ({ id: u.id, kind: 'google', email: u.email, newPhoneUntil: null });

/**
 * `known`: the account the app already holds a session for (signed in before this store, through the v2 flow or a
 * launch that restored it; src/app/sessionWatch.ts). The port answers it until it signs in or out itself.
 */
export function googleAccountPort(known: () => AccountSession | null = () => null): AccountPort {
  let current: AccountSession | null = null;
  let own = false;
  return {
    session: () => (own ? current : known()),

    async signInGoogle(_lang): Promise<GoogleOutcome> {
      const step = await googleStep();
      if (step.type === 'cancelled' || step.type === 'inProgress') return { type: 'cancelled' };
      if (step.type === 'failed') return { type: 'failed', kind: asKind(step.kind) };
      const out = await exchangeGoogle(step.idToken);
      if (out.type === 'failed') return { type: 'failed', kind: asKind(out.kind) };
      await authSession.setSession(out.record);
      // The identity goes where the app reads it, as the v2 sign-in does: the mount and the v2 flow route from it.
      currentUserStore.getState().setUser(out.user);
      current = sessionOf(out.user);
      own = true;
      return { type: 'signedIn', session: current };
    },

    async signOut() {
      current = null;
      own = false;
      await googleSignOut();
    },

    signup: notBuilt, verify: notBuilt, resendCode: notBuilt, login: notBuilt, resetRequest: notBuilt, resetVerify: notBuilt,
    resetConfirm: notBuilt, changePassword: notBuilt, requestEmailChange: notBuilt, confirmEmailChange: notBuilt,
    revokeOthers: notBuilt, stepUpCode: notBuilt, stepUpVerify: notBuilt, deleteAccount: notBuilt, deletionStatus: notBuilt,
    exportData: notBuilt,
  };
}
