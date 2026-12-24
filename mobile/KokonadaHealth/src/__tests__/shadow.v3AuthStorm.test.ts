// The v3 socket's recovery under a server that keeps refusing (#378 track 2, re-audit at c8aba9d: RA-45, RA-46,
// RA-47, SEC-378-18). Proposed by the auditor; over the stateful socket fake.
import { FakeSocketServer } from '../testing/socket';
import { recoverV3Auth, V3_AUTH_MAX_CYCLES } from '../net/v3SocketAuth';

const live: Array<{ stop(): void }> = [];

function setup(opts: { dead: boolean }) {
  jest.useFakeTimers();
  const clock = { t: 0 };
  const srv = new FakeSocketServer();
  srv.accept('t1');
  let n = 1;
  const auth = {
    current: 't1',
    refreshes: 0,
    async refresh(): Promise<string | null> {
      auth.refreshes += 1;
      n += 1;
      auth.current = `t${n}`;
      if (!opts.dead) srv.accept(auth.current);
      return auth.current;
    },
    hasSession: () => true,
  };
  let active: (() => void) | null = null;
  const off = jest.fn(() => { active = null; });
  const sock = srv.createV3Socket(() => auth.current);
  const recovery = recoverV3Auth(sock, auth, { now: () => clock.t, onActive: (cb) => { active = cb; return off; } });
  live.push(recovery);
  sock.connect();
  srv.flush();
  const pass = async (ms: number, stepMs = 500) => {
    for (let done = 0; done < ms; done += stepMs) {
      clock.t += stepMs;
      await jest.advanceTimersByTimeAsync(stepMs);
      srv.flush();
    }
  };
  return { srv, auth, sock, recovery, off, pass, foreground: () => active?.() };
}

describe('the v3 socket recovery under a server that keeps refusing', () => {
  afterEach(() => { live.splice(0).forEach((r) => r.stop()); jest.useRealTimers(); });

  it('1 RA-45: ten minutes of refused handshakes back off instead of rotating five tokens a minute', async () => {
    const h = setup({ dead: true });
    h.srv.expire('t1');
    h.sock.emit('x');
    await h.pass(10 * 60_000);
    expect(h.auth.refreshes).toBeLessThanOrEqual(3 * V3_AUTH_MAX_CYCLES);
  });

  it('2 RA-45: ten foreground returns in a minute do not each open a fresh window', async () => {
    const h = setup({ dead: true });
    h.srv.expire('t1');
    h.sock.emit('x');
    await h.pass(5_000);
    for (let i = 0; i < 10; i++) { h.foreground(); await h.pass(5_000); }
    expect(h.auth.refreshes).toBeLessThanOrEqual(V3_AUTH_MAX_CYCLES + 10);
  });

  it('3 RA-46: a foreground return while the handshake is out refreshes nothing more', async () => {
    const h = setup({ dead: false });
    h.srv.expire('t1');
    h.sock.emit('x');
    await jest.advanceTimersByTimeAsync(0);
    expect(h.auth.refreshes).toBe(1);
    expect(h.sock.state).toBe('connecting');
    h.foreground();
    await jest.advanceTimersByTimeAsync(0);
    h.srv.flush();
    expect(h.auth.refreshes).toBe(1);
    expect(h.sock.state).toBe('connected');
  });

  it('4 RA-47: stop() leaves no timer, no socket listener and no foreground listener', async () => {
    const h = setup({ dead: true });
    h.srv.expire('t1');
    h.sock.emit('x');
    await h.pass(5_000);
    expect(jest.getTimerCount()).toBe(1);
    h.recovery.stop();
    expect(jest.getTimerCount()).toBe(0);
    expect(h.off).toHaveBeenCalledTimes(1);
    expect(h.sock.listenerCount()).toBe(0);
  });
});
