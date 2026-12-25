// UI-886 the terms and the privacy policy changed (prototype L674, L946, L958, L1006). The server may say which versions are
// in force (`terms.version`, `policy.version` on GET /me, whole numbers) and, when it records it, which terms this account
// agreed to (`terms.accepted`). This phone keeps per account the terms it agreed to and the last policy notice it showed.
//
// A server that says nothing asks for nothing. With no record of an agreement on either side, the version in force is taken
// as the one agreed to at the sign-in on this phone; only the server can know better, by sending `accepted`.
import { termsKey } from './accountKeys';
import type { AppServices, AppStore, LocalStore, Screen } from './appStore';

export type LegalVersions = { terms: number | null; termsAccepted: number | null; policy: number | null };
/** What is still to be answered (terms) or told (policy): the version, or null. */
export type LegalDue = { termsDue: number | null; policyDue: number | null };
export const NOTHING_DUE: LegalDue = { termsDue: null, policyDue: null };

const version = (v: unknown): number | null => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null);
const field = (o: unknown, k: string): unknown => (o !== null && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined);

/** The versions in an account's details as the server sent them; null when it names none. */
export function legalVersionsOf(user: unknown): LegalVersions | null {
  const terms = field(user, 'terms');
  const v = { terms: version(field(terms, 'version')), termsAccepted: version(field(terms, 'accepted')), policy: version(field(field(user, 'policy'), 'version')) };
  return v.terms === null && v.policy === null ? null : v;
}

export interface LegalKeeper {
  /** What this account still has to answer or be told. Takes the versions in force as agreed when nothing else is known. */
  due(accountId: string, seen: LegalVersions | null | undefined): LegalDue;
  agreed(accountId: string, terms: number): void;
  told(accountId: string, policy: number): void;
}

type Kept = { terms: number | null; policy: number | null };

export function legalKeeper(local: LocalStore | undefined): LegalKeeper {
  /** Beside the encrypted store: a phone with no room keeps the answer for this run. */
  const run = new Map<string, Kept>();
  const read = (id: string): Kept => {
    const held = run.get(id);
    if (held) return held;
    let disk: unknown = null;
    try { disk = JSON.parse(local?.getItem(termsKey(id)) ?? 'null'); } catch { /* not ours */ }
    return { terms: version(field(disk, 'terms')), policy: version(field(disk, 'policy')) };
  };
  const write = (id: string, next: Kept) => { run.set(id, next); local?.setItem(termsKey(id), JSON.stringify(next)); };
  return {
    due(id, seen) {
      if (!seen) return NOTHING_DUE;
      const had = read(id);
      const agreed = Math.max(had.terms ?? 0, seen.termsAccepted ?? 0) || seen.terms;
      const told = had.policy ?? seen.policy;
      if (agreed !== had.terms || told !== had.policy) write(id, { terms: agreed, policy: told });
      return {
        termsDue: seen.terms !== null && agreed !== null && seen.terms > agreed ? seen.terms : null,
        policyDue: seen.policy !== null && told !== null && seen.policy > told ? seen.policy : null,
      };
    },
    agreed(id, terms) { write(id, { ...read(id), terms }); },
    told(id, policy) { write(id, { ...read(id), policy }); },
  };
}

/** Besides the gates, where a change is not put before the person: the prototype's entry screens (ENTRY_SCR) and a document being read. */
const NOT_OVER: readonly Screen[] = ['signin', 'email', 'connect', 'consent', 'doc'];

/**
 * Raises the sheet once the person is inside the app and nothing else is open: the terms first and until they are answered
 * (a new start and the way back from reading them included), then the policy notice, once for a version. Returns what stops it.
 */
export function watchLegal(store: AppStore, svc: Pick<AppServices, 'signedOut'>, gates: readonly Screen[]): () => void {
  if (svc.signedOut) return () => undefined;
  const look = () => {
    const s = store.getState();
    if ((s.termsDue === null && s.policyDue === null) || !s.session || !s.ready || s.sheet || s.locked || s.update || gates.includes(s.screen) || NOT_OVER.includes(s.screen)) return;
    if (s.termsDue !== null) store.setState({ sheet: { kind: 'termschg' } });
    else s.policyShown();
  };
  look();
  return store.subscribe(look);
}
