// Typed Socket.IO client for the Kokonada backend. Owns the whole connection
// lifecycle so no screen has to: reqId correlation (stale-response discard),
// reconnect re-hydration (the server's emotion cache is per-socketId), and the
// auth_expired refresh-then-reconnect that stops a dead-token reconnect storm.

import { finalizePrompt } from '../experience/generate/promptSanitizer';
import { monotonicNow } from './serverWait';

export interface SocketLike {
  on(event: string, cb: (payload?: any) => void): void;
  off(event: string, cb: (payload?: any) => void): void;
  emit(event: string, payload?: any): void;
  connect(): void;
  disconnect(): void;
}

export interface EmotionIntent {
  taps: Array<{ x: number; y: number }>;
  textPrompt: string;
  activity: string | null;
}

// C4 (B1 P1 charter:285): why the socket is down, in the shell port's own union (src/app/ports/shell.ts
// ConnectionCause; socketClient.test.ts fails tsc if they differ), so C5 passes it through unmapped.
// `refused`: the server refused its token (a refused handshake, auth_expired); `storm`: the storm cap was
// reached; `network`: the network or the transport, or a refresh that got no verdict while the session
// stands. Optional: `connecting` and `connected` carry none.
export type ConnectionCause = 'network' | 'refused' | 'storm';
export type SocketStatus = 'connected' | 'connecting' | 'disconnected';

export interface KokonadaSocketDeps {
  createSocket: (token: string) => SocketLike;
  getAccessToken: () => string | null;
  refreshToken: () => Promise<string | null>;
  // C4: true while the session still holds its token pair. A null refresh with the session still
  // active was `unavailable` (no verdict from the server): the socket stays down without a logout,
  // and the next ensureOpen() or reconnect() refreshes first. Absent: every null refresh logs out.
  isSessionActive?: () => boolean;
  getEmotionIntent: () => EmotionIntent;
  onPlaylist: (payload: any) => void;
  // Called only when the session has ended, never for a missing token (RA-7). It names the epoch the
  // socket was opened under (C4; undefined without getEpoch), so the wiring ends that session only.
  onLoggedOut: (epoch?: number) => void;
  // C4 (charter:281): the backend's connection_error (a reading it rejected). Called with no
  // arguments: the payload never leaves the socket.
  onReadingRejected?: () => void;
  // C4 (charter:282): the storm cap was reached on a session that still stands. Called once per storm
  // window, for the shell's one /me probe.
  onAuthStorm?: () => void;
  // C4 (charter:284): the session epoch (AuthSession.sessionEpoch). The socket records it at each open.
  getEpoch?: () => number;
  // Backend emitted a generation failure for our current request (no tracks, LLM
  // outage, no HR yet). Gated to the latest reqId so a superseded request is silent.
  onGenerationError?: (message?: string) => void;
  // The current dual-path mode (Part 2b). Pushed to the server on every (re)connect and
  // whenever it flips, so the server knows whether to auto-drive on HR band transitions.
  getLiveMode?: () => boolean;
  // Live-mode cold-buffer recalibration is warming a buffer — the server asks us to show
  // the loader ("assembling your live biometric soundscape") so the wait is never silent.
  onAssembling?: (message?: string) => void;
  // Onboarding: the server is still building the user's MusicProfile (playlist_building) —
  // show a determinate "setting up your library" loader instead of a hard error (D-6). The
  // client auto-retries the SAME request on a bounded schedule until the build completes.
  onBuilding?: (message?: string) => void;
  buildingRetryMs?: number;
  maxBuildingRetries?: number;
  // Injectable scheduler so the building auto-retry is deterministic in tests.
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  // RA-3 (#330): the jitter of the delay before a later refusal's reconnect, a number in [0, 1].
  random?: () => number;
  // Surface the live socket lifecycle so the UI can show a truthful connection badge
  // (the Pulse indicator was previously hardcoded to 'disconnected' — nothing wired it).
  onConnectionChange?: (status: SocketStatus, cause?: ConnectionCause) => void;
  // Cap on refusal→refresh cycles (auth_expired and, C4, a refused handshake) within the window before
  // we give up — the guard against a fresh-but-immediately-dead token looping forever. Giving up keeps
  // a live session down and logs out only an ended one (the architect's ruling B on #309).
  maxAuthRefreshes?: number;
  authWindowMs?: number;
  // The storm window's clock: monotonic unless injected (C1, RA-119), so a wall clock that jumps never
  // resets or stretches the count.
  now?: () => number;
  /**
   * MB-332 (C-P2-4; QA-005, RA-62): how long a heart rate stays current, in ms on `now`'s clock. A re-sent
   * heart request carries its rate only within it, otherwise null; without it, a re-send carries null (an
   * age that cannot be judged is never sent as current). The composition root passes the health lane's
   * LIVE_HR_MAX_AGE_MS, so src/net imports nothing from src/health.
   */
  heartRateMaxAgeMs?: number;
}

const DEFAULT_MAX_AUTH_REFRESHES = 5;
const DEFAULT_AUTH_WINDOW_MS = 60_000;
// RA-3 (#330): after a window's first refused handshake, each later one waits before its refresh: from
// 1 s up to a ceiling that doubles per refusal (2 s, 4 s, …), capped at 30 s, with jitter (charter:905,
// transport retry 1–30 s), so a handshake refused for a reason other than the token never rotates the
// refresh token back to back.
const REFUSAL_DELAY_MIN_MS = 1_000;
const REFUSAL_DELAY_MAX_MS = 30_000;
// Building auto-retry: each playlist_building (profile build OR the server's warmup
// heartbeat — a retry mid-generation is adopted and answered, never dropped) refreshes
// the loader and schedules a re-request. Patience must OUTLAST the server's 180s warmup
// ceiling so its final verdict (playlist or error) arrives before we give up locally.
const DEFAULT_BUILDING_RETRY_MS = 4_000;
const DEFAULT_MAX_BUILDING_RETRIES = 55; // ≈220s at 4s cadence

// RA-47: a connect_error is logged as a fixed code, never its own text — a release build writes every
// console argument to logcat, and the text is the server's or the transport's, not ours.
function connectErrorCode(err: any): 'unauthorized' | 'transport' | 'other' {
  if (err?.message === 'unauthorized') return 'unauthorized'; // the handshake middleware's refusal (backend/app/sockets/index.js)
  if (err?.type === 'TransportError') return 'transport'; // socket.io-client's transport failure
  return 'other';
}

export class KokonadaSocket {
  private socket: SocketLike | null = null;
  // MB-278: the socket whose 'connect' last fired and that has not dropped since. A request is emitted at
  // once only on it; on a socket still handshaking, handleConnect sends `pending` (socket.io would also
  // flush a buffered emit before 'connect', and the request would go out twice).
  private connectedSocket: SocketLike | null = null;
  private reqCounter = 0;
  private latestReqId = 0;
  private closedByUser = false;
  // The one refresh-then-open in flight (auth_expired or reconnect()): single-flight.
  private recovery: Promise<void> | null = null;
  // Set when the socket's access token was refused and the refresh was unavailable: the next
  // open must go through a refresh, never the refused token.
  private needsRefresh = false;
  // Bumped by disconnect(), so a recovery in flight never reopens after a manual close.
  private closes = 0;
  // The storm window (C4): refusals and auth_expired, each within authWindowMs of the previous one.
  private authFailures = 0;
  private lastRefusalAt = -Infinity;
  // Set once this storm window's one /me probe went out (onAuthStorm); a new window clears it.
  private stormProbed = false;
  // RA-3: the delay scheduled before a later refusal's reconnect; cleared by disconnect() and reconnect().
  private refusalTimer: unknown = null;
  // C4: the session epoch the current (or last) socket was opened under; undefined before any open.
  private epoch: number | undefined = undefined;
  // The in-flight generation request. Set on send, cleared when its response (playlist or
  // error) arrives. Re-issued on every (re)connect so a request swallowed by a token-expiry
  // gate, a socket churn, or a reply to an orphaned socket is never silently lost.
  // MB-277 (SA330-1): `epoch` is getEpoch() when it was sent; it is re-sent only on a socket of that epoch.
  private pending: { kind: 'playlist' | 'heart'; reqId: number; heartRate?: number | null; heartRateAt?: number; epoch: number | undefined } | null = null;
  // Building auto-retry state (D-6): the scheduled retry timer + how many building
  // responses the current request has absorbed. Reset on every new request.
  private buildingTimer: unknown = null;
  private buildingRetries = 0;

  constructor(private readonly deps: KokonadaSocketDeps) {}

  private now(): number {
    return this.deps.now ? this.deps.now() : monotonicNow();
  }

  // RA-7 (charter:283): no token yet means "not ready", never "the session ended". The token plane may
  // not be read yet (a local-first boot), and ending the session here wiped the stored pair.
  connect(): void {
    const token = this.deps.getAccessToken();
    if (!token) return;
    this.closedByUser = false;
    this.open(token, this.deps.getEpoch?.());
  }

  // C4 (charter:284): state recorded under an older epoch belongs to an older session. replaceFor() ends
  // it at the account boundary as disconnect() does (RA-1, #330): the old session's pending request, reqId
  // gate, needsRefresh, storm budget and scheduled delay go even when its socket is already down. Only if a
  // socket was open or opening does a new one open, on the current token; otherwise the next ensureOpen()
  // opens it. A socket of this epoch or a newer one stays. With no epoch recorded (no getEpoch), an open
  // socket is replaced and nothing else happens. MB-277 (SA330-1): whatever else stays, a request sent
  // under an older epoch (or with none) goes, even when no socket was ever opened (a tokenless request).
  replaceFor(epoch: number): void {
    if (this.pending && !(this.pending.epoch !== undefined && this.pending.epoch >= epoch)) this.dropPending();
    if (this.epoch !== undefined && this.epoch >= epoch) return;
    const held = this.socket !== null || this.recovery !== null;
    if (this.epoch === undefined && !held) return;
    this.disconnect();
    if (held) this.connect();
  }

  // Guarantee a socket to send on. Idempotent: a live socket is left ALONE (never churned),
  // but a session that never opened — a tokenless boot, or a first connect that failed — is
  // (re)opened now. This replaces the one-shot `socketStarted` latch in playbackServices,
  // which permanently blocked reconnection once any initial open failed. Called by every
  // request path so a generation can never be emitted into a null socket. (hasSocket=false bug)
  ensureOpen(): void {
    // MB-278 (RA-2 of #339): a socket opened under an older epoch is the older session's, even while it is
    // live and no replaceFor came (a superseded teardown, an involuntary end): it is replaced before any
    // request of the newer session can ride it. Every request path calls ensureOpen() before its emit.
    const current = this.deps.getEpoch?.();
    if (current !== undefined && this.epoch !== undefined && this.epoch < current) this.replaceFor(current);
    if (this.socket || this.recovery) return; // a live socket, or one being opened on a fresh token
    if (this.needsRefresh) { void this.reconnect(); return; } // its token was refused: refresh first
    console.log('[koko] ensureOpen: no live socket — connecting before send');
    this.connect();
  }

  // C4: the refusal path (the architect's ruling B on #309): refresh, then open on the fresh token — the
  // way back after a refused token left the socket down (the session stands; C1). Single-flight. Only a
  // fresh token replaces a socket: a live one whose token was never refused stays when the refresh is
  // unavailable (RA-10), a dead session logs out, and a disconnect() while it waits wins. A refusal calls
  // it itself (C4): the window's first at once, each later one after a jittered delay (RA-3); the cap
  // stops it. The other triggers (foreground, network back, Try again) are the shell's.
  reconnect(): Promise<void> {
    this.clearRefusalTimer(); // a reconnect from any trigger supersedes a scheduled one
    if (!this.recovery) {
      const run = this.refreshAndReconnect();
      this.recovery = run;
      const settle = () => { if (this.recovery === run) this.recovery = null; };
      run.then(settle, settle); // both paths handled: this promise cannot reject
    }
    return this.recovery;
  }

  // `epoch` is the session epoch the token was obtained under (RA-2, #330): connect()'s own read, or the
  // one a refresh started under, never a later read.
  private open(token: string, epoch: number | undefined): void {
    this.teardown(); // detach the previous socket's listeners BEFORE swapping
    const socket = this.deps.createSocket(token);
    this.socket = socket;
    this.epoch = epoch;
    socket.on('connect', this.handleConnect);
    socket.on('connect_error', this.handleConnectError);
    socket.on('playlist_ready', this.handlePlaylist);
    socket.on('playlist_error', this.handlePlaylistError);
    socket.on('playlist_building', this.handleBuilding);
    socket.on('live_assembling', this.handleAssembling);
    socket.on('auth_expired', this.handleAuthExpired);
    socket.on('disconnect', this.handleDisconnect);
    socket.on('reconnect_failed', this.handleReconnectFailed);
    socket.on('connection_error', this.handleConnectionError);
    this.deps.onConnectionChange?.('connecting');
    console.log('[koko] socket opening (connecting)…');
    socket.connect();
  }

  // Remove our listeners from the current socket so a late, buffered event on a
  // replaced (dead) socket can never corrupt the new session — a stale auth_expired
  // must not spuriously log the user out, a stale playlist must not render. (S9-1)
  private teardown(): void {
    const s = this.socket;
    if (!s) return;
    s.off('connect', this.handleConnect);
    s.off('connect_error', this.handleConnectError);
    s.off('playlist_ready', this.handlePlaylist);
    s.off('playlist_error', this.handlePlaylistError);
    s.off('playlist_building', this.handleBuilding);
    s.off('live_assembling', this.handleAssembling);
    s.off('auth_expired', this.handleAuthExpired);
    s.off('disconnect', this.handleDisconnect);
    s.off('reconnect_failed', this.handleReconnectFailed);
    s.off('connection_error', this.handleConnectionError);
  }

  // RA-6: forget a socket socket.io will never bring back, so ensureOpen() opens a new one instead of
  // trusting it for the rest of the process. No listener is left on it, and it is closed.
  private dropSocket(): void {
    this.teardown();
    this.socket?.disconnect();
    this.socket = null;
  }

  // Bound handlers so on/off pair up and `this` is stable.
  private handleConnect = () => {
    console.log('[koko] socket CONNECTED');
    this.connectedSocket = this.socket;
    this.deps.onConnectionChange?.('connected');
    // Re-hydrate the server's per-socketId emotion cache on EVERY connect —
    // including the transient reconnects the injected socket performs itself.
    this.emitEmotion();
    // Re-assert the dual-path mode too (the server's flag is per-socketId, so a fresh
    // socketId starts Manual): without this a Live-mode user would silently stop being
    // auto-driven after any reconnect.
    this.syncLiveMode();
    // Delivery guarantee: if a generation request is still in flight (no response yet),
    // re-issue it on the fresh socket. Covers a request swallowed by the server's
    // token-expiry gate, a socket churn, or a reply sent to an orphaned socket.
    // MB-277 (SA330-1): only on a socket of the request's own epoch; one opened for a later session drops
    // it (a heart request carries the heart rate).
    if (this.pending && this.pending.epoch !== this.epoch) this.dropPending();
    if (this.pending) {
      const p = this.pending;
      console.log('[koko] RE-SENDING pending request after (re)connect:', p.kind, 'reqId=', p.reqId);
      if (p.kind === 'playlist') this.socket?.emit('request_playlist', { reqId: p.reqId });
      else this.socket?.emit('request_heart_playlist', { reqId: p.reqId, heartRate: this.currentRate(p) });
    }
  };

  // A failed connection attempt (bad URL, TLS, unauthorized handshake, network). The
  // library keeps retrying per its backoff; reflect the down state so the UI is honest.
  private handleConnectError = (err?: any) => {
    const code = connectErrorCode(err);
    console.warn('[koko] socket connect_error:', code);
    // RA-6 / MB-183: the handshake middleware refused the token, and socket.io destroyed the socket on
    // that refusal (socket.js:520-527): it never retries it. Drop it, and refresh before the next open,
    // never reusing the refused token. A transport error stays: the Manager retries that socket.
    if (code !== 'unauthorized') {
      this.deps.onConnectionChange?.('disconnected', 'network');
      return;
    }
    this.deps.onConnectionChange?.('disconnected', 'refused');
    this.dropSocket();
    this.needsRefresh = true;
    this.onRefusal(true); // C4 (charter:282, RA-9): one reconnect() per refusal, counted in the storm window
  };

  // C4 (charter:281, P1-E C): the backend rejected a reading. The payload (the server's text) is dropped
  // here; the notice is the wiring's, rate-limited in its store (C6).
  private handleConnectionError = () => {
    this.deps.onReadingRejected?.();
  };

  // C4: a refusal (auth_expired or a refused handshake) within the window of the previous one counts
  // toward the cap; one after it starts a new window. Under the cap it refreshes and reopens
  // (single-flight); at the cap the loop stops: a live session stays down and gets this window's one
  // /me probe, and only an ended one logs out. RA-3: a refused handshake that is not the window's first
  // waits a jittered delay before its reconnect; auth_expired keeps v1's immediate refresh.
  private onRefusal(handshake = false): void {
    const t = this.now();
    if (t - this.lastRefusalAt <= (this.deps.authWindowMs ?? DEFAULT_AUTH_WINDOW_MS)) {
      this.authFailures += 1;
    } else {
      this.authFailures = 1;
      this.stormProbed = false;
    }
    this.lastRefusalAt = t;
    if (this.authFailures > (this.deps.maxAuthRefreshes ?? DEFAULT_MAX_AUTH_REFRESHES)) {
      // A fresh token keeps dying immediately — stop the loop. That is no proof the session is dead,
      // so a live one stays (down) and only an ended one logs out (the architect's ruling B on #309
      // withdraws the charter's "an auth storm ends the session").
      const stands = this.stopOrStayDown('storm');
      if (stands && !this.stormProbed) {
        this.stormProbed = true;
        this.deps.onAuthStorm?.();
      }
      return;
    }
    if (!handshake || this.authFailures === 1) {
      void this.reconnect();
      return;
    }
    const ceiling = Math.min(REFUSAL_DELAY_MAX_MS, REFUSAL_DELAY_MIN_MS * 2 ** (this.authFailures - 1));
    const jitter = Math.min(1, Math.max(0, this.deps.random ? this.deps.random() : Math.random()));
    const delay = REFUSAL_DELAY_MIN_MS + jitter * (ceiling - REFUSAL_DELAY_MIN_MS);
    this.clearRefusalTimer();
    const closes = this.closes;
    const set = this.deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
    this.refusalTimer = set(() => {
      this.refusalTimer = null;
      if (closes !== this.closes) return; // a disconnect() since: the close wins
      void this.reconnect();
    }, delay);
  }

  private clearRefusalTimer(): void {
    if (this.refusalTimer == null) return;
    const clear = this.deps.clearTimer ?? ((id: unknown) => clearTimeout(id as any));
    clear(this.refusalTimer);
    this.refusalTimer = null;
  }

  // RA-6: the Manager spent its reconnection attempts (manager.js:365-369, through socketFactory's
  // port): this socket is dead for good. Its token was never refused, so the next ensureOpen() opens a
  // new socket on the current token, no refresh first.
  private handleReconnectFailed = () => {
    console.warn('[koko] socket reconnect_failed: the socket is dropped');
    this.dropSocket();
    this.deps.onConnectionChange?.('disconnected', 'network');
  };

  private handlePlaylist = (payload: any) => {
    console.log('[koko] playlist_ready received tracks=', payload?.tracks?.length,
      'reqId=', payload?.reqId, 'trigger=', payload?.trigger, 'latest=', this.latestReqId);
    if (!payload) return;
    // Live-mode band recalibration: the server auto-pushes a `biometric` playlist with no
    // client reqId to correlate. The server already gated it on our live_mode, so accept it
    // unconditionally and route it to the queue — the reqId gate would otherwise drop it.
    // It does NOT clear a pending manual request (that request is still owed a reply).
    if (payload.trigger === 'biometric') { this.deps.onPlaylist(payload); return; }
    // Drop anything that isn't the answer to our most recent request (zombie nav).
    if (payload.reqId !== this.latestReqId || this.latestReqId === 0) return;
    if (this.pending?.reqId === payload.reqId) this.pending = null; // delivered — stop re-issuing
    this.clearBuildingTimer(); // a real answer ends the building retry loop (D-6)
    this.deps.onPlaylist(payload);
  };

  // The server is warming a cold buffer for the new HR band — surface the loader copy.
  private handleAssembling = (payload?: any) => {
    this.deps.onAssembling?.(payload?.message);
  };

  // Onboarding graceful loading (D-6): the server's MusicProfile row doesn't exist yet
  // (the background build is still running). Keep the loader alive with the building copy
  // and auto-retry the SAME pending request on a bounded schedule — the user never sees a
  // hard error for a brand-new account. Budget-exhausted → degrade to a soft error.
  private handleBuilding = (payload?: any) => {
    console.log('[koko] playlist_building received: hasMessage=', typeof payload?.message === 'string', 'reqId=', payload?.reqId,
      'retries=', this.buildingRetries, 'latest=', this.latestReqId);
    // Same reqId gate as every response — a superseded request stays silent.
    if (!payload || payload.reqId !== this.latestReqId || this.latestReqId === 0) return;
    if (!this.pending || this.pending.reqId !== payload.reqId) return;

    this.buildingRetries += 1;
    if (this.buildingRetries > (this.deps.maxBuildingRetries ?? DEFAULT_MAX_BUILDING_RETRIES)) {
      // Give up softly: clear the pending request (stop reconnect re-sends too) and surface
      // a friendly retry-later message through the normal error channel.
      this.clearBuildingTimer();
      this.pending = null;
      this.deps.onGenerationError?.(payload.message ?? 'Your library is still being set up — try again shortly.');
      return;
    }

    this.deps.onBuilding?.(payload.message);
    const reqId = payload.reqId;
    this.clearBuildingTimer();
    const set = this.deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
    this.buildingTimer = set(() => {
      this.buildingTimer = null;
      // Only re-issue if this exact request is STILL unanswered (ready/error clears pending).
      if (!this.pending || this.pending.reqId !== reqId) return;
      // MB-277 (SA330-1): the socket here may be a later session's, its emit buffered until its handshake
      // and flushed before handleConnect runs: the request goes instead.
      if (this.pending.epoch !== this.epoch) { this.dropPending(); return; }
      // RA-5 of #339 (MB-168): on a socket not connected now, socket.io would buffer the emit and flush it on
      // reconnect, and handleConnect re-sends `pending` too: that re-send is the retry.
      if (!this.isConnected()) return;
      const p = this.pending;
      console.log('[koko] building retry — re-sending request reqId=', reqId);
      if (p.kind === 'playlist') this.socket?.emit('request_playlist', { reqId });
      else this.socket?.emit('request_heart_playlist', { reqId, heartRate: this.currentRate(p) });
    }, this.deps.buildingRetryMs ?? DEFAULT_BUILDING_RETRY_MS);
  };

  // MB-277: an older session's request ends as disconnect() ends it: no re-send, no building retry, and
  // its late reply is dropped by the reqId gate. RA-3 (#339): no callback fires (no onGenerationError):
  // every drop follows an account change, and the caller's session teardown owns the UI reset (a building
  // loader included). A drop reachable without a teardown (MB-279) must signal the UI instead.
  private dropPending(): void {
    if (this.pending && this.latestReqId === this.pending.reqId) this.latestReqId = 0;
    this.pending = null;
    this.buildingRetries = 0;
    this.clearBuildingTimer();
  }

  // MB-332 (QA-005): the pending heart request's rate, only while it is within the limit; otherwise null.
  private currentRate(p: { heartRate?: number | null; heartRateAt?: number }): number | null {
    const limit = this.deps.heartRateMaxAgeMs;
    if (p.heartRate == null || p.heartRateAt === undefined || typeof limit !== 'number' || !Number.isFinite(limit)) return null;
    const age = this.now() - p.heartRateAt;
    return age >= 0 && age <= limit ? p.heartRate : null;
  }

  /**
   * MB-332 (C-P2-4): the health lane's verdict turned `closed` (a withdrawal, a stale grant, no opt-in): the
   * pending heart request is dropped as an account change drops it, so no reconnect or building retry
   * re-sends it and its late reply is ignored. A pending mood request carries no heart rate and stays.
   */
  abandonPendingHeart(): void {
    // RA-10 (the delta audit at bba0035): a heart request that carries no rate has nothing to protect; it stays
    // pending and silent, and its re-send carries no rate either.
    if (this.pending?.kind !== 'heart' || this.pending.heartRate == null) return;
    this.dropPending();
    // RA-4 (#340), MB-279's rule: a drop reachable without a teardown signals the UI, so the loader never waits
    // out the generation timeout. No message: the UI shows its own generic copy, and no new words are added.
    this.deps.onGenerationError?.();
  }

  private clearBuildingTimer(): void {
    if (this.buildingTimer == null) return;
    const clear = this.deps.clearTimer ?? ((id: unknown) => clearTimeout(id as any));
    clear(this.buildingTimer);
    this.buildingTimer = null;
  }

  private handlePlaylistError = (payload: any) => {
    console.log('[koko] playlist_error received: hasMessage=', typeof payload?.message === 'string', 'reqId=', payload?.reqId, 'latest=', this.latestReqId);
    // Same reqId gate as playlist responses — a superseded request stays silent.
    if (!payload || payload.reqId !== this.latestReqId || this.latestReqId === 0) return;
    if (this.pending?.reqId === payload.reqId) this.pending = null; // delivered — stop re-issuing
    this.clearBuildingTimer(); // a real answer ends the building retry loop (D-6)
    this.deps.onGenerationError?.(payload.message);
  };

  private handleAuthExpired = () => {
    console.warn('[koko] AUTH_EXPIRED — server rejected the session; refreshing + reconnecting (pending request will be re-sent)');
    // The token is dead: the socket's OWN auto-reconnect would storm with it. Kill
    // this socket and refresh instead. closedByUser suppresses the transient path
    // for the disconnect the server fires right after auth_expired.
    this.closedByUser = true;

    // This socket's token is dead: it is never trusted again, and the refresh below never waits on it
    // (reconnect() keeps only a socket whose token stands, RA-10).
    this.dropSocket();
    this.deps.onConnectionChange?.('disconnected', 'refused');
    this.onRefusal();
  };

  // Transient disconnects (transport close/error) are handled by the injected socket's
  // own reconnection — we do NOT replace the socket here, so we never fight the library's
  // backoff or spawn a parallel one. We reflect the down state to the UI badge.
  // RA-6: a server disconnect is not transient: socket.io destroys the socket the server closed
  // (socket.js:639-643) and never reconnects it, so it is dropped and the next ensureOpen() opens anew.
  private handleDisconnect = (reason?: any) => {
    console.log('[koko] socket DISCONNECTED:', reason);
    this.connectedSocket = null;
    this.deps.onConnectionChange?.('disconnected', 'network');
    if (reason === 'io server disconnect') this.dropSocket();
  };

  private async refreshAndReconnect(): Promise<void> {
    const closes = this.closes;
    const epoch = this.deps.getEpoch?.(); // RA-2: the session this refresh is for
    try {
      let fresh: string | null = null;
      try { fresh = await this.deps.refreshToken(); } catch { /* no verdict: as a null refresh */ }
      if (closes !== this.closes) return; // disconnect() while the refresh was in flight: the close wins
      if (!fresh) {
        // RA-10: a socket still here was never refused (auth_expired and a refused handshake drop theirs),
        // so an unavailable refresh is no reason to lose it. An ended session still logs out.
        if (this.socket && this.deps.isSessionActive?.()) return;
        this.stopOrStayDown();
        return;
      }
      // RA-2 (#330): a sign-in or an end landed while the refresh was answered (AuthSession saves the
      // rotation after its own epoch check): the token belongs to the older session. Nothing opens on it;
      // the next ensureOpen() or reconnect() refreshes for the current one.
      if (this.deps.getEpoch && this.deps.getEpoch() !== epoch) {
        this.needsRefresh = true;
        return;
      }
      this.needsRefresh = false;
      this.closedByUser = false; // permit the fresh session's lifecycle again
      this.dropSocket(); // the old socket goes only now, for one on the fresh token
      this.open(fresh, epoch);
    } catch {
      this.stopOrStayDown();
    }
  }

  // The socket cannot authenticate now. Either way no dead socket is left listening, or trusted by
  // ensureOpen(). A session that has ended (or never was) logs out, naming the epoch the socket served
  // (C4); a live one — its refresh was unavailable (C1), or the storm cap was reached — stays down, and
  // the next ensureOpen() or reconnect() refreshes first. Returns whether the session stands.
  private stopOrStayDown(cause: ConnectionCause = 'network'): boolean {
    this.dropSocket();
    if (this.deps.isSessionActive?.()) {
      this.needsRefresh = true;
      this.deps.onConnectionChange?.('disconnected', cause);
      return true;
    }
    this.deps.onLoggedOut(this.epoch);
    return false;
  }

  private emitEmotion(): void {
    if (!this.socket) return;
    const intent = this.deps.getEmotionIntent();
    this.socket.emit('emotion_update', {
      taps: intent.taps,
      // The cold store keeps the prompt verbatim while typing (so spaces never glue); this is the
      // single SUBMIT/re-hydration point where it's finalized (.trim()) before it crosses the wire.
      textPrompt: finalizePrompt(intent.textPrompt),
      activity: intent.activity,
    });
  }

  // Emit the current intent (re-hydrate) THEN trigger generation, correlated by reqId.
  requestPlaylist(): number {
    this.ensureOpen(); // never emit into a null socket
    this.reqCounter += 1;
    this.latestReqId = this.reqCounter;
    this.pending = { kind: 'playlist', reqId: this.latestReqId, epoch: this.deps.getEpoch?.() };
    this.clearBuildingTimer(); this.buildingRetries = 0; // fresh request → fresh building budget
    console.log('[koko] → request_playlist reqId=', this.latestReqId, 'hasSocket=', !!this.socket);
    if (!this.isConnected()) return this.latestReqId; // handleConnect sends it, the intent first (MB-278)
    this.emitEmotion();
    this.socket?.emit('request_playlist', { reqId: this.latestReqId });
    return this.latestReqId;
  }

  // "Listen to your heart" — generation from the live HR alone (no emotion input).
  // Shares the reqId counter with requestPlaylist, so the playlist response is
  // gated identically. heartRate is only a hint; the server prefers its own window.
  // RA-3 (#340): `sampledAt` is when the reading was taken, on this socket's monotonic clock (the warm store's
  // liveHrAt is the same performance.now() source). A re-send judges the READING's age from it; with none, a
  // re-send carries no rate.
  requestHeartPlaylist(heartRate: number | null, sampledAt?: number): number {
    this.ensureOpen(); // never emit into a null socket
    this.reqCounter += 1;
    this.latestReqId = this.reqCounter;
    const at = typeof sampledAt === 'number' && Number.isFinite(sampledAt) ? sampledAt : undefined;
    this.pending = { kind: 'heart', reqId: this.latestReqId, heartRate, heartRateAt: at, epoch: this.deps.getEpoch?.() };
    this.clearBuildingTimer(); this.buildingRetries = 0; // fresh request → fresh building budget
    // RA-45: whether a heart rate rides along, never the value (a release build logs to logcat).
    console.log('[koko] → request_heart_playlist reqId=', this.latestReqId, 'hasHr=', heartRate != null, 'hasSocket=', !!this.socket);
    if (!this.isConnected()) return this.latestReqId; // handleConnect sends it (MB-278)
    this.socket?.emit('request_heart_playlist', { reqId: this.latestReqId, heartRate });
    return this.latestReqId;
  }

  private isConnected(): boolean {
    return this.socket !== null && this.connectedSocket === this.socket;
  }

  // Push the current Live/Manual mode to the server (per-socketId, so it must be re-asserted
  // on reconnect). Called on every connect and whenever the user flips the toggle. Safe to
  // call before a socket exists — it no-ops until the next connect re-emits it.
  syncLiveMode(): void {
    this.socket?.emit('live_mode', { enabled: this.deps.getLiveMode?.() ?? false });
  }

  disconnect(): void {
    this.closes += 1; // a recovery in flight must not reopen after a manual close
    // ARCH-309-1 = RA-1: ...nor be trusted by ensureOpen() or returned by reconnect() for the next
    // account: the abandoned run settles on its own and its settle leaves a newer run alone.
    this.recovery = null;
    this.needsRefresh = false;
    this.closedByUser = true;
    // RA-5 = MB-016: a disconnect() is the account boundary. An unanswered request belongs to the
    // session that sent it (a heart request carries its heart rate), so the next connect re-sends
    // nothing and a late reply to it is dropped by the gate. reqCounter is NOT reset: reqIds never
    // repeat, so no reply of the old session can pass for a request of the next one.
    this.pending = null;
    this.latestReqId = 0;
    this.buildingRetries = 0;
    this.authFailures = 0; // one account's auth storm never spends the next account's refresh budget
    this.lastRefusalAt = -Infinity;
    this.stormProbed = false;
    this.clearBuildingTimer(); // no building retry may outlive a manual close (D-6)
    this.clearRefusalTimer(); // ...nor a refusal's delayed reconnect (RA-3)
    this.teardown();          // late events after a manual close are inert
    this.socket?.disconnect();
    this.socket = null;
  }
}
