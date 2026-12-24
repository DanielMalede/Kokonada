// RA-30: the v3 socket's way back from a refused token. The server answers a packet sent after the handshake token
// expired with auth_expired and a server disconnect (backend/app/sockets/index.js), and its middleware refuses a
// handshake whose token it does not take (connect_error); socket.io-client reconnects after neither ('io server
// disconnect', and a socket the middleware refused is no longer `active`). Here the session is refreshed, then the
// socket connects again; its handshake reads the fresh token itself (createV3Socket's `auth` callback, RA-6).
// A transport drop is left to socket.io's own reconnect. Capped like KokonadaSocket's storm cap; past a full window
// the waits grow (RA-45): each further try doubles the wait, with jitter, up to 15 minutes, until a connect holds.
// One try at a time, and none while a handshake is out (RA-46): socket.io's `active` is true from connect() on.

export interface V3AuthSocket {
  on(event: string, cb: (payload?: any) => void): void;
  off(event: string, cb: (payload?: any) => void): void;
  connect(): void;
  /** socket.io's `active`: false once the socket will not reconnect on its own. */
  readonly active?: boolean;
}

export interface V3AuthSession {
  /** The fresh access token, or null (authSession.refresh: never rejects). */
  refresh(): Promise<string | null>;
  /** False once the session ended (a dead refresh family, a sign-out): nothing is tried any more. */
  hasSession(): boolean;
  /** The ms left of the hold after an unavailable refresh (authSession.refreshHold), or null. */
  holdMs?(): number | null;
}

export interface V3AuthOptions {
  now?: () => number;
  /** Refresh-then-connect cycles within `windowMs` before it gives up and stays down. */
  maxCycles?: number;
  windowMs?: number;
  /** The wait before a refresh that got no verdict is tried again (at least; a longer hold is waited out). */
  retryMs?: number;
  /** The app came back to the foreground (AppState 'active'); returns the unsubscribe. A socket that is down gets one try. */
  onActive?(cb: () => void): () => void;
  /** How long a connect has to hold before the waits start small again (default: the window). */
  stableMs?: number;
  /** The jitter's source, in [0, 1) (default Math.random). */
  random?: () => number;
}

export const V3_AUTH_MAX_CYCLES = 5;
const WINDOW_MS = 60_000;
const RETRY_MS = 5_000;
/** RA-45: the longest wait between tries once the cap was reached. */
export const V3_AUTH_MAX_BACKOFF_MS = 15 * 60_000;

export function recoverV3Auth(socket: V3AuthSocket, session: V3AuthSession, opts: V3AuthOptions = {}): { stop(): void } {
  const now = opts.now ?? (() => Date.now());
  const max = opts.maxCycles ?? V3_AUTH_MAX_CYCLES;
  const windowMs = opts.windowMs ?? WINDOW_MS;
  const retryMs = opts.retryMs ?? RETRY_MS;
  const stableMs = opts.stableMs ?? windowMs;
  const random = opts.random ?? Math.random;
  let stopped = false;
  let running = false;
  /** The socket was refused and has not connected since: what a foreground return and a timed try act on. */
  let down = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  /** RA-45: a connect that has to hold for stableMs before the backoff is let go. */
  let stable: ReturnType<typeof setTimeout> | null = null;
  const cycles: number[] = [];
  /** RA-45: 0 while the cap was never reached since the last connect that held; then the number of tries since. */
  let backoff = 0;
  /** RA-45: no try from a refusal or a timer before this time, once backing off. */
  let nextAt = 0;
  const clearRetry = () => { if (retry) clearTimeout(retry); retry = null; };
  const clearStable = () => { if (stable) clearTimeout(stable); stable = null; };
  const later = (ms: number) => {
    clearRetry();
    retry = setTimeout(() => {
      retry = null;
      if (down) void cycle('timer'); // SEC-378-18: a socket that connected meanwhile is left alone
    }, Math.max(retryMs, ms));
  };

  const cycle = async (why: 'refused' | 'timer' | 'foreground') => {
    // One refresh-then-connect at a time, and none while a handshake is out or the socket is up (RA-46): a second
    // connect() would send socket.io a second CONNECT on the same manager.
    if (stopped || running || socket.active) return;
    const t = now();
    while (cycles.length && t - cycles[0] > windowMs) cycles.shift();
    if (why !== 'foreground') {
      // The storm cap: no more now; the next try once the window's oldest has left it (never only at a restart).
      if (backoff === 0 && cycles.length >= max) { backoff = 1; nextAt = cycles[0] + windowMs + 1; }
      if (backoff > 0 && t < nextAt) { later(nextAt - t); return; }
    }
    // A foreground return gets one try now, but never a fresh window (RA-45): the wait after it grows as well.
    const was = { backoff, nextAt };
    if (backoff > 0) {
      backoff += 1;
      const grown = Math.min(V3_AUTH_MAX_BACKOFF_MS, windowMs * 2 ** (backoff - 1));
      nextAt = t + Math.min(V3_AUTH_MAX_BACKOFF_MS, grown + Math.floor(random() * grown * 0.25));
    }
    cycles.push(t);
    running = true;
    try {
      const token = await session.refresh();
      if (stopped) return;
      if (token) { if (!socket.active) socket.connect(); return; }
      if (!session.hasSession()) return; // a dead session ends here
      // RA-30 residue: no verdict (unreachable, or inside the hold after a 429) was no refusal of a token: it spends
      // no cycle of the cap nor a step of the backoff, and the next one waits the hold out.
      cycles.pop();
      ({ backoff, nextAt } = was);
      later(session.holdMs?.() ?? 0);
    } finally {
      running = false;
    }
  };

  const refused = () => { down = true; clearStable(); void cycle('refused'); };
  const onDisconnect = (reason?: unknown) => { if (reason === 'io server disconnect') refused(); };
  const onConnectError = () => { if (socket.active === false) refused(); };
  const onConnect = () => {
    down = false;
    clearRetry();
    clearStable();
    // A connect that holds lets the backoff go; a refusal before then keeps it.
    stable = setTimeout(() => { stable = null; backoff = 0; nextAt = 0; }, stableMs);
  };
  socket.on('disconnect', onDisconnect);
  socket.on('connect_error', onConnectError);
  socket.on('connect', onConnect);
  // Back in the foreground with the socket still down and no handshake out: one try now.
  const unActive = opts.onActive?.(() => {
    if (stopped || !down || running || socket.active) return;
    void cycle('foreground');
  });

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      clearRetry();
      clearStable();
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('connect', onConnect);
      unActive?.();
    },
  };
}
