// RA-A1: the packet that met the expired token was lost with the server's answer (backend/app/sockets/index.js swallows
// it), so after 15 minutes with no reconnect the end of a set, or the start of one, vanished. The socket now renews its
// token ahead of the end, and never sends on one that is over. Over the stateful socket fake, whose server refuses a
// packet by the clock as the backend does, with tokens that carry their own times.
import { FakeSocketServer } from '../../testing/socket';
import { recoverV3Auth, tokenTimes, V3_RENEW_LEAD_MS } from '../v3SocketAuth';

const LIFE_S = 900; // tokenService.js ACCESS_TTL
const MIN = 60_000;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** `skewMs`: this phone's clock minus the server's. The jest clock is the phone's. */
function setup(o: { skewMs?: number; quiet?: () => boolean } = {}) {
  jest.useFakeTimers({ now: 1_800_000_000_000 });
  const srv = new FakeSocketServer();
  const serverNow = () => Date.now() - (o.skewMs ?? 0);
  let n = 0;
  const mint = () => {
    n += 1;
    const iat = Math.floor(serverNow() / 1000);
    const token = `h${n}.${b64({ typ: 'access', iat, exp: iat + LIFE_S })}.s`;
    srv.accept(token);
    setTimeout(() => srv.expire(token), LIFE_S * 1000);
    return token;
  };
  const auth = {
    current: '', refreshes: 0, unreachable: false,
    async refresh(): Promise<string | null> {
      auth.refreshes += 1;
      if (auth.unreachable) return null;
      auth.current = mint();
      return auth.current;
    },
    hasSession: () => true,
  };
  auth.current = mint();
  let carried = '';
  let front = () => {};
  const sock = srv.createV3Socket(() => { carried = auth.current; return carried; });
  const r = recoverV3Auth(sock, auth, { token: () => carried, quiet: o.quiet, onActive: (cb) => { front = cb; return () => undefined; } });
  sock.connect();
  srv.flush();
  const pass = async (ms: number) => { for (let t = 0; t < ms; t += 1_000) { await jest.advanceTimersByTimeAsync(1_000); srv.flush(); } };
  const send = (event: string) => { r.beforeSend(); sock.emit(event, {}); };
  return { srv, auth, sock, r, pass, send, front: () => front() };
}

describe('RA-A1: the v3 socket renews its token before it ends', () => {
  let stop = () => {};
  afterEach(() => { stop(); jest.useRealTimers(); });
  const start = (o?: Parameters<typeof setup>[0]) => { const h = setup(o); stop = () => h.r.stop(); return h; };

  it('a board open for an hour, then a set: the first packet arrives, and no packet was ever refused', async () => {
    const h = start();
    await h.pass(60 * MIN);
    h.send('set_start');
    h.srv.flush();
    expect(h.srv.receivedOn('set_start')).toHaveLength(1);
    expect(h.srv.refused).toEqual([]);
    expect(h.auth.refreshes).toBeGreaterThanOrEqual(4);
    expect(h.auth.refreshes).toBeLessThanOrEqual(5); // once per token, not a storm
  });

  it('the socket stays up while the refresh is out, and reconnects only when nothing is out on it', async () => {
    let quiet = false;
    const h = start({ quiet: () => quiet });
    await h.pass(LIFE_S * 1000 - V3_RENEW_LEAD_MS + 5_000);
    expect(h.auth.refreshes).toBe(1);
    expect([h.sock.state, h.srv.handshakes.length]).toEqual(['connected', 1]);
    quiet = true;
    await h.pass(3_000);
    expect([h.sock.state, h.srv.handshakes.length, h.auth.refreshes]).toEqual(['connected', 2, 1]);
  });

  it('the timer slept with the screen off: the packet itself waits for the new connection and arrives once', async () => {
    const h = start();
    jest.setSystemTime(Date.now() + 20 * MIN); // the clock moved, no timer ran
    h.srv.expire(h.auth.current);
    h.send('set_end');
    expect(h.r.renewing()).toBe(true);
    await h.pass(2_000);
    expect(h.srv.refused).toEqual([]);
    expect(h.srv.receivedOn('set_end')).toHaveLength(1);
    expect(h.r.renewing()).toBe(false);
  });

  it('back in the foreground with a token about to end: renewed at once', async () => {
    const h = start();
    jest.setSystemTime(Date.now() + 14 * MIN);
    h.front();
    await h.pass(1_000);
    expect(h.auth.refreshes).toBe(1);
    expect(h.srv.handshakes).toHaveLength(2);
  });

  it.each([[60 * MIN], [-60 * MIN], [5 * MIN]])('a phone clock %i ms off the server\'s: no packet refused after the first renewal, no storm', async (skewMs) => {
    const h = start({ skewMs });
    await h.pass(45 * MIN);
    h.send('set_start');
    h.srv.flush();
    expect(h.srv.refused).toEqual([]);
    expect(h.srv.receivedOn('set_start')).toHaveLength(1);
    expect(h.auth.refreshes).toBeLessThanOrEqual(5);
  });

  it('the refresh gets no answer: the socket stays as it is, and is renewed once it does', async () => {
    const h = start();
    h.auth.unreachable = true;
    await h.pass(LIFE_S * 1000 - V3_RENEW_LEAD_MS + 20_000);
    expect(h.sock.state).toBe('connected');
    expect(h.srv.handshakes).toHaveLength(1);
    h.auth.unreachable = false;
    await h.pass(10_000);
    expect(h.srv.handshakes).toHaveLength(2);
  });

  it('a server that refuses the packet anyway while the renewal\'s refresh is out: the same refresh brings the socket back', async () => {
    const h = start();
    let answer!: () => void;
    const real = h.auth.refresh;
    h.auth.refresh = async () => { await new Promise<void>((d) => { answer = d; }); return real(); };
    await h.pass(LIFE_S * 1000 - V3_RENEW_LEAD_MS + 1_000);
    h.srv.expire(h.auth.current);
    h.sock.emit('set_boundary', {});
    expect(h.sock.state).toBe('disconnected');
    answer();
    await h.pass(1_000);
    expect(h.sock.state).toBe('connected');
    expect(h.auth.refreshes).toBe(1);
  });

  it('a token with no readable times is left to the way back after a refusal', () => {
    expect([tokenTimes('tok'), tokenTimes(null), tokenTimes(`h.${b64({ exp: 5 })}.s`)]).toEqual([null, null, null]);
  });
});
