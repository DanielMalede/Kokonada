// The two things the entry screens read from the store: the line the age screen opens with after an account has ended
// (prototype `S.endNote`, L460) and whether a consent given under an older wording is still on this phone (prototype
// `S.consentV1`, L516). Both are the store's own members (accountSlice `endNote`/`clearEndNote`, appStore `consentOutdated`).
import { useApp, useActions } from '../../../app/AppContext';
import type { EndNote } from '../../../state/v3/accountSlice';

export type { EndNote };

export function useEndNote(): { note: EndNote | null; clear: () => void } {
  const note = useApp((s) => s.endNote);
  const a = useActions();
  return { note, clear: a.clearEndNote };
}

/** MB-834: a withdrawal the last account left on this phone goes only after a sign-in: its outbox was refused. */
export function useWithdrawRefused(): boolean {
  return useApp((s) => s.withdrawRefused);
}

/** UI-1154 (L468): a withdrawal the last account left waits in the phone's outbox, and nothing says it needs a sign-in (the outbox was
 *  not refused and the session did not end under it): it goes on its own, so the sign-in says so. Never true with `useWithdrawRefused`. */
export function useOwedGoesAlone(): boolean {
  return useApp((s) => !s.session && !!s.withdrawPending && !s.withdrawRefused && !s.withdrawNeedsLogin);
}

/** True while a stored consent is of an older wording: the consent screen says the wording changed and asks again. */
export function useConsentOutdated(): boolean {
  return useApp((s) => s.consentOutdated);
}
