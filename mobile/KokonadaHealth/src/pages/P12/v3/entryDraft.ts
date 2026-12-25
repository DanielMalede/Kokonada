// What the age and sign-in screens hold while the person reads the policy: month, year and the two ticks (prototype S.* keeps them
// across the document, L463 and L759). Above the screen, in memory only, never stored or sent (the age contract: the birth date
// is never kept). The draft goes when the check is passed or a person signs in; `useDraftEnds` is the second of those.
import { useEffect } from 'react';
import { useAppStore } from '../../../app/AppContext';

export type EntryDraft = { month: number | null; year: number | null; ageConsent: boolean; terms: boolean };
const EMPTY: EntryDraft = { month: null, year: null, ageConsent: false, terms: false };
let draft: EntryDraft = EMPTY;

export const entryDraft = {
  read: (): EntryDraft => draft,
  write: (patch: Partial<EntryDraft>) => { draft = { ...draft, ...patch }; },
  clear: () => { draft = EMPTY; },
};

/** While an entry screen is up, a session appearing (someone signed in) empties the draft. */
export function useDraftEnds(): void {
  const store = useAppStore();
  useEffect(() => store.subscribe((s) => { if (s.session) entryDraft.clear(); }), [store]);
}
