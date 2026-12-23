// RA-30 residue (#378 track 2, resilience re-audit at ecd948b): a refresh that got no verdict (authSession.refresh()
// answers null inside its hold after an unavailable answer: a 429 on /api/auth/refresh, whose limiter is shared with
// sign-in, holds up to 15 minutes) spent a cycle of the cap, so five went in about 20 s and the capped socket stayed
// down until an app restart. Over the stateful socket fake and an auth session that models the hold.
import { FakeSocketServer } from '../testing/socket';
import { recoverV3Auth, V3_AUTH_MAX_CYCLES } from '../net/v3SocketAuth';

/** Every recovery a test starts is stopped after it (a capped one keeps a timer for the next window). */
const live: Array<{ stop(): void }> = [];
const recover = (...a: Parameters<typeof recoverV3Auth>) => { const r = recoverV3Auth(...a); live.push(r); return r; };
afterEach(() => { live.splice(0).forEach((r) => r.stop()); });


/** An auth session as authSession is: `holdMs` after an unavailable answer, null (no request) while it holds. */
function session(srv: FakeSocketServer, clock: { t: number }) {
  let n = 1;
  const s = {
    current: 't1' as string | null,
    requests: 0,
    refreshes: 0,
    /** The refresh endpoint answers 429 with this Retry-After; 0: it answers with a token. */
    retryAfterMs: 0,
    /** The server issues tokens it refuses at once (the storm the cap exists for). */
    issueDead: false,
    holdUntil: 0,
    async refresh(): Promise<string | null> {
      s.refreshes += 1;
      if (clock.t < s.holdUntil) return null; // inside the hold: nothing is sent
      s.requests += 1;
      if (s.retryAfterMs) { s.holdUntil = clock.t + s.retryAfterMs; return null; }
      n += 1;
      s.current = `t${n}`;
      if (!s.issueDead) srv.accept(s.current);
      return s.current;
    },
    hasSession: () => s.current !== null,
    holdMs: () => (clock.t < s.holdUntil ? s.holdUntil - clock.t : null),
  };
  srv.accept('t1');
  return s;
}

function setup(opts: { onActive?: boolean } = {}) {
  jest.useFakeTimers();
  const clock = { t: 0 };
  const srv = new FakeSocketServer();
  const auth = session(srv, clock);
  let active: (() => void) | null = null;
  const sock = srv.createV3Socket(() => auth.current ?? '');
  recover(sock, auth, {
    now: () => clock.t,
    ...(opts.onActive ? { onActive: (cb: () => void) => { active = cb; return () => { active = null; }; } } : {}),
  });
  sock.connect();
  srv.flush();
  /** The clock and the timers move together, and the fake server answers each handshake. */
  const pass = async (ms: number, stepMs = 1_000) => {
    for (let done = 0; done < ms; done += stepMs) {
      clock.t += stepMs;
      await jest.advanceTimersByTimeAsync(stepMs);
      srv.flush();
    }
  };
  return { srv, auth, sock, clock, pass, foreground: () => active?.() };
}

describe('RA-30 residue: a refresh with no verdict never takes the socket down for good', () => {
  afterEach(() => jest.useRealTimers());

  it('a 429 on the refresh (a 15-minute hold): no cycle is spent while it holds, and the socket is back once it ends', async () => {
    const h = setup();
    h.auth.retryAfterMs = 15 * 60_000;
    h.srv.expire('t1');
    h.sock.emit('x'); // auth_expired + server disconnect
    await h.pass(60_000);
    expect(h.auth.requests).toBe(1); // the hold is waited, not hammered
    h.auth.retryAfterMs = 0;
    await h.pass(15 * 60_000, 30_000);
    expect(h.sock.state).toBe('connected');
  });

  it('capped by tokens refused again and again: the next cycle runs once the window has passed, not at an app restart', async () => {
    const h = setup();
    h.auth.issueDead = true;
    h.srv.expire('t1');
    h.sock.emit('x');
    await h.pass(10_000, 500);
    expect(h.auth.refreshes).toBe(V3_AUTH_MAX_CYCLES);
    expect(h.sock.state).toBe('disconnected');
    h.auth.issueDead = false;
    await h.pass(70_000);
    expect(h.sock.state).toBe('connected');
  });

  it('the app back in the foreground re-arms a socket that is down', async () => {
    const h = setup({ onActive: true });
    h.auth.issueDead = true;
    h.srv.expire('t1');
    h.sock.emit('x');
    await h.pass(10_000, 500);
    expect(h.sock.state).toBe('disconnected');
    h.auth.issueDead = false;
    h.foreground();
    await h.pass(2_000);
    expect(h.sock.state).toBe('connected');
  });
});
