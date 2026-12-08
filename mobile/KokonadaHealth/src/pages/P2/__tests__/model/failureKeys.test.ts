import { failureKey } from '../../model/failureKeys';
import type { PlaylistErrorReason } from '../../../../app/ports/session';

// Charter §3 "Genesis and failure" and "Withdrawal owed"; spec §3: closed codes only (RA-64), never a server string.

describe('failureKey', () => {
  it('maps every server reason to a session.failure key', () => {
    const table: Record<PlaylistErrorReason, string> = {
      TIMEOUT: 'session.failure.timeout',
      USER_NOT_FOUND: 'session.failure.generic',
      NO_PROVIDER: 'session.failure.noProvider',
      TOKEN_REFRESH_FAILED: 'session.failure.generic',
      EMPTY: 'session.failure.empty',
      NO_PLAYABLE_PROVIDER: 'session.failure.noPlayableProvider',
      GENERIC: 'session.failure.generic',
      NO_HEART_RATE: 'session.failure.noHeartRate',
    };
    for (const [reason, key] of Object.entries(table)) {
      expect(failureKey({ source: 'server', reason: reason as PlaylistErrorReason }, true)).toBe(key);
    }
  });

  it('an unknown server reason is generic', () => {
    expect(failureKey({ source: 'server', reason: 'NOPE' as PlaylistErrorReason }, true)).toBe('session.failure.generic');
  });

  it('client kinds follow the connection: withdrawalOwed renders offline or generic (E-P2-2)', () => {
    expect(failureKey({ source: 'client', kind: 'withdrawalOwed' }, true)).toBe('session.failure.generic');
    expect(failureKey({ source: 'client', kind: 'withdrawalOwed' }, false)).toBe('session.failure.offline');
    expect(failureKey({ source: 'client', kind: 'abandoned' }, true)).toBe('session.failure.timeout');
    expect(failureKey({ source: 'client', kind: 'abandoned' }, false)).toBe('session.failure.offline');
    expect(failureKey({ source: 'client', kind: 'timeout' }, true)).toBe('session.failure.timeout');
    expect(failureKey({ source: 'client', kind: 'offline' }, true)).toBe('session.failure.offline');
  });
});
