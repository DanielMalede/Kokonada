// RA-30: the v3 socket's way back from a refused token. The server answers a packet sent after the handshake token
// expired with auth_expired and a server disconnect (backend/app/sockets/index.js), and its middleware refuses a
// handshake whose token it does not take (connect_error); socket.io-client reconnects after neither ('io server
// disconnect', and a socket the middleware refused is no longer `active`). Here the session is refreshed, then the
// socket connects again; its handshake reads the fresh token itself (createV3Socket's `auth` callback, RA-6).
// A transport drop is left to socket.io's own reconnect. Capped like KokonadaSocket's storm cap.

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
  /** The app came back to the foreground (AppState 'active'); returns the unsubscribe. A socket that is down is re-armed. */
  onActive?(cb: () => void): () => void;
}

export const V3_AUTH_MAX_CYCLES = 5;
const WINDOW_MS = 60_000;
const RETRY_MS = 5_000;

export function recoverV3Auth(socket: V3AuthSocket, session: V3AuthSession, opts: V3AuthOptions = {}): { stop(): void } {
  const now = opts.now ?? (() => Date.now());
  const max = opts.maxCycles ?? V3_AUTH_MAX_CYCLES;
  const windowMs = opts.windowMs ?? WINDOW_MS;
  const retryMs = opts.retryMs ?? RETRY_MS;
  let stopped = false;
  let running = false;
  /** The socket was refused and has not connected since: what a foreground return re-arms. */
  let down = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  const cycles: number[] = [];
  const later = (ms: number) => {
    if (retry) clearTimeout(retry);
    retry = setTimeout(() => { retry = null; void cycle(); }, Math.max(retryMs, ms));
  };

  const cycle = async () => {
    if (stopped || running) return; // one refresh-then-connect at a time
    const t = now();
    while (cycles.length && t - cycles[0] > windowMs) cycles.shift();
    // The storm cap: no more now; the next cycle once the window's oldest has left it (never only at a restart).
    if (cycles.length >= max) { later(windowMs - (t - cycles[0]) + 1); return; }
    cycles.push(t);
    running = true;
    try {
      const token = await session.refresh();
      if (stopped) return;
      if (token) { socket.connect(); return; }
      if (!session.hasSession()) return; // a dead session ends here
      // RA-30 residue: no verdict (unreachable, or inside the hold after a 429) was no refusal of a token: it spends
      // no cycle of the cap, and the next one waits the hold out.
      cycles.pop();
      later(session.holdMs?.() ?? 0);
    } finally {
      running = false;
    }
  };

  const onDisconnect = (reason?: unknown) => { if (reason === 'io server disconnect') { down = true; void cycle(); } };
  const onConnectError = () => { if (socket.active === false) { down = true; void cycle(); } };
  const onConnect = () => { down = false; if (retry) { clearTimeout(retry); retry = null; } };
  socket.on('disconnect', onDisconnect);
  socket.on('connect_error', onConnectError);
  socket.on('connect', onConnect);
  // Back in the foreground with the socket still down: a fresh window, tried now.
  const unActive = opts.onActive?.(() => {
    if (stopped || !down || running) return;
    cycles.length = 0;
    void cycle();
  });

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      if (retry) clearTimeout(retry);
      retry = null;
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('connect', onConnect);
      unActive?.();
    },
  };
}
