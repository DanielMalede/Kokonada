// RA-30: the v3 socket had no way back from an expired token. The server answers a packet sent after the handshake
// token expired with auth_expired and a server disconnect ('io server disconnect', backend/app/sockets/index.js),
// and refuses a handshake whose token it does not accept (connect_error, the socket destroyed); socket.io-client
// reconnects after neither. So a set that outlived its access token lost its line to the server for good (the
// owner's "couldn't end the previous set" until an app restart is the likely face of it). Over the stateful
// socket fake (src/testing/socket.ts), whose v3 socket reads its token at every handshake as createV3Socket does.
import { FakeSocketServer } from '../../testing/socket';
import { recoverV3Auth, V3_AUTH_MAX_CYCLES } from '../v3SocketAuth';

/** Every recovery a test starts is stopped after it (a capped one keeps a timer for the next window). */
const live: Array<{ stop(): void }> = [];
const recover = (...a: Parameters<typeof recoverV3Auth>) => { const r = recoverV3Auth(...a); live.push(r); return r; };
afterEach(() => { live.splice(0).forEach((r) => r.stop()); });


const flush = async (n = 6) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

/** An auth session whose refresh rotates the access token; the server accepts each token it issued. */
function session(srv: FakeSocketServer) {
  let n = 1;
  const s = {
    current: 't1' as string | null,
    refreshes: 0,
    /** The server refuses the refresh family: the session ends. */
    dead: false,
    /** The refresh endpoint cannot be reached: no verdict, the session stands. */
    unreachable: false,
    /** The server issues tokens it refuses at once (a clock skew, a revoked key): the storm the cap exists for. */
    issueDead: false,
    async refresh(): Promise<string | null> {
      s.refreshes += 1;
      if (s.dead) { s.current = null; return null; }
      if (s.unreachable) return null;
      n += 1;
      s.current = `t${n}`;
      if (!s.issueDead) srv.accept(s.current);
      return s.current;
    },
    hasSession: () => s.current !== null,
  };
  srv.accept('t1');
  return s;
}

describe('RA-30: the v3 socket recovers from an expired token', () => {
  it('the token expires mid-session: auth_expired, then a refresh and a new handshake on the fresh token', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth);
    sock.connect();
    srv.flush();
    expect(sock.state).toBe('connected');
    srv.expire('t1');
    sock.emit('set_end', { setId: 's1' }); // refused: auth_expired + 'io server disconnect'
    expect(sock.state).toBe('disconnected');
    await flush();
    expect(auth.refreshes).toBe(1);
    srv.flush();
    expect(sock.state).toBe('connected');
    expect(srv.handshakes[srv.handshakes.length - 1]).toMatchObject({ token: 't2', accepted: true });
    sock.emit('set_end', { setId: 's1' });
    expect(srv.receivedOn('set_end', sock)).toHaveLength(1);
  });

  it('a handshake refused for its token (an app that slept past it): a refresh, then a handshake that is taken', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    srv.expire('t1');
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth);
    sock.connect();
    srv.flush(); // connect_error, destroyed
    await flush();
    srv.flush();
    expect(sock.state).toBe('connected');
    expect(auth.refreshes).toBe(1);
  });

  it('a transport drop is socket.io\'s own reconnect: no refresh', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth);
    sock.connect();
    srv.flush();
    srv.drop(sock);
    await flush();
    srv.flush();
    expect(sock.state).toBe('connected');
    expect(auth.refreshes).toBe(0);
  });

  it('a dead session (the refresh family refused): no new handshake', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    auth.dead = true;
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth);
    sock.connect();
    srv.flush();
    srv.expire('t1');
    sock.emit('x');
    await flush();
    srv.flush();
    expect(sock.state).toBe('disconnected');
    expect(srv.handshakes).toHaveLength(1);
  });

  it('refreshed tokens refused again and again: capped, never a storm', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    auth.issueDead = true;
    srv.expire('t1');
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth, { now: () => 0 });
    sock.connect();
    for (let i = 0; i < 20; i++) { srv.flush(); await flush(); }
    expect(auth.refreshes).toBe(V3_AUTH_MAX_CYCLES);
    expect(sock.state).toBe('disconnected');
  });

  it('RA-38: the cap is a rolling window: past it, a new refusal runs a cycle again', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    auth.issueDead = true;
    srv.expire('t1');
    let t = 0;
    const sock = srv.createV3Socket(() => auth.current ?? '');
    recover(sock, auth, { now: () => t });
    sock.connect();
    for (let i = 0; i < 20; i++) { srv.flush(); await flush(); }
    expect(auth.refreshes).toBe(V3_AUTH_MAX_CYCLES);
    t = 61_000;
    auth.issueDead = false;
    sock.connect(); // a handshake the server refuses (the last token is dead): a new cycle in a new window
    srv.flush();
    await flush();
    expect(auth.refreshes).toBe(V3_AUTH_MAX_CYCLES + 1);
    srv.flush();
    expect(sock.state).toBe('connected');
  });

  it('RA-38: stop() while a refresh is out: its token never reconnects the socket', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    let answer!: (t: string | null) => void;
    const slow = { ...auth, refresh: () => new Promise<string | null>((r) => { answer = r; }) };
    const sock = srv.createV3Socket(() => auth.current ?? '');
    const r = recover(sock, slow);
    sock.connect();
    srv.flush();
    srv.expire('t1');
    sock.emit('x');
    await flush();
    r.stop();
    srv.accept('t9');
    auth.current = 't9';
    answer('t9');
    await flush();
    srv.flush();
    expect(sock.state).toBe('disconnected');
    expect(srv.handshakes).toHaveLength(1);
  });

  it('after stop() (the services closed: a sign-out, an account switch) nothing reconnects', async () => {
    const srv = new FakeSocketServer();
    const auth = session(srv);
    const sock = srv.createV3Socket(() => auth.current ?? '');
    const r = recover(sock, auth);
    sock.connect();
    srv.flush();
    r.stop();
    srv.expire('t1');
    sock.emit('x');
    await flush();
    srv.flush();
    expect(auth.refreshes).toBe(0);
    expect(sock.state).toBe('disconnected');
  });

  it('a refresh that got no verdict is tried again after a wait, within the cap', async () => {
    jest.useFakeTimers();
    try {
      const srv = new FakeSocketServer();
      const auth = session(srv);
      auth.unreachable = true;
      const sock = srv.createV3Socket(() => auth.current ?? '');
      recover(sock, auth);
      sock.connect();
      srv.flush();
      srv.expire('t1');
      sock.emit('x');
      await jest.advanceTimersByTimeAsync(0);
      expect(auth.refreshes).toBe(1);
      auth.unreachable = false;
      await jest.advanceTimersByTimeAsync(10_000);
      srv.flush();
      expect(auth.refreshes).toBe(2);
      expect(sock.state).toBe('connected');
    } finally { jest.useRealTimers(); }
  });

  it('SEC-378-18: over the real socket.io-client, which sends a second CONNECT for a connect() while one is out, a timed try sends none', async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Manager } = require('socket.io-client');
    // The transport is up (the engine alone is replaced), so every CONNECT the client writes is seen here.
    const io = new Manager('http://127.0.0.1:1', { autoConnect: false, reconnection: false });
    const sent: number[] = [];
    io.open = () => io;
    io._close = () => undefined; // the only socket was refused: the client would close the transport
    io._packet = (p: { type: number }) => { sent.push(p.type); };
    io._readyState = 'open';
    const CONNECT = 0;
    const refuse = () => io.emitReserved('packet', { type: 4, nsp: '/', data: { message: 'unauthorized' } });
    const sock = io.socket('/', { auth: { token: 't1' } });
    sock.connect();
    sock.connect();
    expect(sent).toEqual([CONNECT, CONNECT]); // the client itself does not hold the second one back
    jest.useFakeTimers();
    try {
      let refreshes = 0;
      recover(sock, { refresh: async () => { refreshes += 1; return refreshes === 1 ? null : 't2'; }, hasSession: () => true });
      refuse(); // a refresh with no verdict, and a timed try after the wait
      await jest.advanceTimersByTimeAsync(0);
      expect([refreshes, sock.active]).toEqual([1, false]);
      sent.length = 0;
      sock.connect(); // the app's own connect() goes out first
      await jest.advanceTimersByTimeAsync(10_000);
      expect([refreshes, sent]).toEqual([1, [CONNECT]]);
    } finally { jest.useRealTimers(); }
  });

  it('SEC-378-18: a timed try while a handshake is out refreshes nothing and sends no second CONNECT', async () => {
    jest.useFakeTimers();
    try {
      const srv = new FakeSocketServer();
      const auth = session(srv);
      auth.unreachable = true;
      const sock = srv.createV3Socket(() => auth.current ?? '');
      recover(sock, auth);
      sock.connect();
      srv.flush();
      srv.expire('t1');
      sock.emit('x'); // auth_expired: a refresh with no verdict, and a timed try after the wait
      await jest.advanceTimersByTimeAsync(0);
      expect(auth.refreshes).toBe(1);
      auth.unreachable = false;
      srv.accept('t1'); // the app's own connect() goes out before the timed try
      sock.connect();
      const before = srv.handshakes.length;
      await jest.advanceTimersByTimeAsync(10_000);
      srv.flush();
      expect(auth.refreshes).toBe(1);
      expect(srv.handshakes.length - before).toBe(1);
      expect(sock.state).toBe('connected');
    } finally { jest.useRealTimers(); }
  });
});
