// P2's failure lines (B2 P2 charter §3 "Genesis and failure" and "Withdrawal owed"; spec §3). Closed codes only
// (RA-64): a server string never renders, and the lookup is a Map, never an object literal (RA-80). The internal
// kind `withdrawalOwed` renders the existing offline or generic line (r3, E-P2-2, RA-111); there is no
// session.withdrawalOwed.* key.

import type { PlaylistErrorReason, SessionFailure } from '../../../app/ports/session.ts';

export type FailureKey =
  | 'session.failure.timeout'
  | 'session.failure.offline'
  | 'session.failure.empty'
  | 'session.failure.noPlayableProvider'
  | 'session.failure.noHeartRate'
  | 'session.failure.noProvider'
  | 'session.failure.generic';

const SERVER = new Map<PlaylistErrorReason, FailureKey>([
  ['TIMEOUT', 'session.failure.timeout'],
  ['USER_NOT_FOUND', 'session.failure.generic'],
  ['NO_PROVIDER', 'session.failure.noProvider'],
  ['TOKEN_REFRESH_FAILED', 'session.failure.generic'],
  ['EMPTY', 'session.failure.empty'],
  ['NO_PLAYABLE_PROVIDER', 'session.failure.noPlayableProvider'],
  ['GENERIC', 'session.failure.generic'],
  ['NO_HEART_RATE', 'session.failure.noHeartRate'],
]);

/** The key a failure renders; `online` is whether the phone has a connection now. */
export function failureKey(failure: SessionFailure, online: boolean): FailureKey {
  if (failure.source === 'server') return SERVER.get(failure.reason) ?? 'session.failure.generic';
  switch (failure.kind) {
    case 'offline': return 'session.failure.offline';
    case 'timeout':
    case 'abandoned': return online ? 'session.failure.timeout' : 'session.failure.offline';
    case 'withdrawalOwed': return online ? 'session.failure.generic' : 'session.failure.offline';
  }
  return 'session.failure.generic';
}
