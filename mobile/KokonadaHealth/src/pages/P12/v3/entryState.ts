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

/** True while a stored consent is of an older wording: the consent screen says the wording changed and asks again. */
export function useConsentOutdated(): boolean {
  return useApp((s) => s.consentOutdated);
}
