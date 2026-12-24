// The two things the entry screens read that the store does not carry yet (requests.md, pages-entry -> state): the line the
// age screen opens with after an account has ended (prototype `S.endNote`, L460), and whether a consent given under an older
// wording is still on this phone (prototype `S.consentV1`, L516). Until the store has them they read as "nothing to say", so
// nothing is drawn that does nothing; when it has them the screens already draw them.
import { useApp, useActions } from '../../../app/AppContext';

/** `out`: signed out, `deleted`: the account was deleted here, `deletedOn`: it was deleted on the server on `at`. */
export type EndNote = { kind: 'out' } | { kind: 'deleted' } | { kind: 'deletedOn'; at: string };

type Extra = { endNote?: EndNote | null; consentOutdated?: boolean };
type ExtraActions = { clearEndNote?: () => void };

export function useEndNote(): { note: EndNote | null; clear: () => void } {
  const note = useApp((s) => (s as unknown as Extra).endNote ?? null);
  const a = useActions() as unknown as ExtraActions;
  return { note, clear: () => a.clearEndNote?.() };
}

/** True while a stored consent is of an older wording: the consent screen says the wording changed and asks again. */
export function useConsentOutdated(): boolean {
  return useApp((s) => (s as unknown as Extra).consentOutdated === true);
}
