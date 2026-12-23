// Who is signed in, for the v3 mount (PebbleEntry): a session in the one token plane (src/auth/session.ts) AND the
// identity its sign-in put in currentUserStore, of the same account. Both are needed: the v3 services open the socket
// with the token, and the account port answers the signed-in account from the identity.
//
// The key moves when the person or the session changes (a sign-in moves the session's epoch; a rotation does not), so
// the mount rebuilds the v3 store on a new sign-in and never on a refresh. When the session ends (a sign-out, a dead
// refresh, a revoke) the identity goes with it: the v2 fallback routes from currentUserStore, and must not show the
// tabs to nobody. Nothing here reads or writes a token.
import type { AuthSession } from '../auth/authSession';
import type { CurrentUserStore } from '../auth/currentUser';

export type SignedIn = { key: string; accountId: string; email: string };
type SessionSide = Pick<AuthSession, 'hasSession' | 'getSessionUid' | 'sessionEpoch' | 'subscribe'>;

export function signedInOf(session: SessionSide, users: CurrentUserStore): SignedIn | null {
  if (!session.hasSession()) return null;
  const user = users.getState().user;
  if (!user) return null;
  const uid = session.getSessionUid();
  // RA-1: a record that names another account than the identity is nobody's session.
  if (uid !== null && uid !== user.id) return null;
  return { key: `${session.sessionEpoch()}:${user.id}`, accountId: user.id, email: user.email };
}

export interface SignedInSource {
  /** The current sign-in's key, or null: a primitive, so React can compare it. */
  key(): string | null;
  current(): SignedIn | null;
  /** Nobody is signed in because the server refused the last sign-in for good (a dead refresh), not by a sign-out or a revoke. */
  expired(): boolean;
  /** Calls back whenever the key may have moved; returns the unsubscribe. */
  subscribe(onChange: () => void): () => void;
}

export function signedInSource(session: SessionSide, users: CurrentUserStore): SignedInSource {
  let dead = false;
  return {
    key: () => signedInOf(session, users)?.key ?? null,
    current: () => signedInOf(session, users),
    expired: () => dead && signedInOf(session, users) === null,
    subscribe(onChange) {
      const unUsers = users.subscribe(() => onChange());
      const unSession = session.subscribe((e) => {
        dead = e.type === 'ended' && e.reason === 'dead';
        users.getState().clear();
        onChange();
      });
      return () => { unUsers(); unSession(); };
    },
  };
}

/**
 * MB-383: the native outbox refuses account_delete unless its signed-in marker names the account (security review of
 * #381, F1). Names the account on every sign-in and nobody on every end; returns the unbind.
 */
export function bindOutboxSignedIn(source: SignedInSource, outbox: { setSignedIn(accountId: string | null): Promise<void> }): () => void {
  let last: string | null = source.current()?.accountId ?? null;
  let lastKey = source.key();
  const tell = (id: string | null) => { void outbox.setSignedIn(id).catch(() => undefined); };
  if (last !== null) tell(last);
  return source.subscribe(() => {
    const now = source.current();
    const key = now?.key ?? null;
    if (key === lastKey) return;
    lastKey = key;
    const id = now?.accountId ?? null;
    if (id === null && last === null) return;
    last = id;
    tell(id);
  });
}
