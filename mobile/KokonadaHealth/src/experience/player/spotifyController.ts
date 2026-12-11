// Wraps the Spotify App Remote (react-native-spotify-remote) behind a port so its
// notoriously fragile lifecycle can be unit-tested. The whole design goal is a
// SINGLE promise: no matter how the native remote fails — connect rejects, a
// command throws mid-song, the Spotify app is killed, or its auth is revoked — the
// controller resolves to a clean state and NEVER lets a rejection escape to crash
// the JS bundle.

// (C-P3-1, RA-53) Whether this connect may open Spotify's login Activity. Absent means the v1 default
// (interactive). A non-interactive connect that needs a login rejects with NEEDS_SIGN_IN instead.
export interface RemoteConnectOptions { interactive: boolean }

// (C-P3-1, RA-53) The code a remote adapter rejects a non-interactive connect with when only a login would
// let it connect. The controller maps it to the reason `needsSignIn`.
export const NEEDS_SIGN_IN = 'NEEDS_SIGN_IN';

export interface SpotifyRemoteLike {
  connect(token: string, options?: RemoteConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  isConnectedAsync(): Promise<boolean>;
  playUri(uri: string): Promise<void>;
  // D-1 context playback (optional — legacy fakes without them fall back to track play).
  playContext?(contextUri: string, index: number): Promise<void>;
  skipToIndex?(contextUri: string, index: number): Promise<void>;
  skipNext?(): Promise<void>;
  skipPrevious?(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  getPlayerState?(): Promise<{ isPaused: boolean; track?: { uri: string } }>;
  // Client-side cover art for the current track (App Remote imagesApi → file:// path).
  getTrackImage?(imageUri: string): Promise<string>;
  // (CMP-033) App Remote's UserApi capabilities; optional so a legacy fake without it connects as before.
  getCapabilities?(): Promise<{ canPlayOnDemand: boolean }>;
  addListener(event: string, cb: (...args: any[]) => void): void;
  removeAllListeners?(): void;
}

export type PlayerState = 'connected' | 'connecting' | 'disconnected';
// (C-P3-1, RA-72) Why the player cannot connect, beside its state: `notInstalled` from the install probe
// (the readiness check answered null), `needsSignIn` when only a login would connect it. null otherwise,
// a plain connection failure included (that is a disconnect). (CMP-033) `needsPremium` when the connected
// account cannot play on demand (Spotify Free): Policy IV.1 allows streaming for Premium only.
export type PlayerUnavailableReason = 'notInstalled' | 'needsSignIn' | 'needsPremium';
export interface PlaybackSnapshot { isPlaying: boolean; uri?: string; }
// A failed command carries WHY it failed so the caller can tell a severed remote
// ('disconnected' — the link is gone, degrade in place) apart from a track Spotify
// refused ('command_failed' — a genuine command failure worth reporting/skipping).
export interface CommandResult { ok: boolean; reason?: 'disconnected' | 'command_failed'; }

export interface SpotifyControllerDeps {
  remote: SpotifyRemoteLike;
  getToken: () => Promise<string | null>;
  onStateChange?: (state: PlayerState) => void;
  onError?: (err: unknown) => void;
  // D-1: every native PlayerState change (auto-advance, pause/resume, in-Spotify jump) —
  // forwarded so the playback orchestrator can keep its queue in lockstep with reality.
  onRemoteState?: (state: { uri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number; imageUri?: string | null }) => void;
  maxReconnects?: number;
  // (C-P3-1, RA-53) The interactivity policy: may an implicit connect open Spotify's login? On by default
  // (v1); the v2 composition passes `() => false`, so only signIn() makes the one-shot interactive request.
  allowInteractiveAuth?: () => boolean;
  // (C-P3-1, RA-72) Each change of the reason channel, including back to null.
  onReason?: (reason: PlayerUnavailableReason | null) => void;
}

const DEFAULT_MAX_RECONNECTS = 3;

export class SpotifyPlayerController {
  private state: PlayerState = 'disconnected';
  private reconnectBudget: number;
  // The single in-flight connect promise (null when idle). Overlapping callers reuse it.
  private connectInFlight: Promise<boolean> | null = null;
  // Whether that in-flight connect may open the login (a sign-in, or any connect under the v1 policy).
  private inFlightInteractive = false;
  private reason: PlayerUnavailableReason | null = null;

  // Whether the native listeners are attached. dispose() removes them all, so a later connect in the
  // same process must attach them again or it runs deaf (HX-2 M3).
  private listening = false;

  // Bumped by dispose(): a connect or command that began before a dispose may not finish after it.
  // The native module does not cancel a pending connect on disconnect(), so without this a connect
  // still in flight at Disconnect Spotify or logout reopens App Remote, re-attaches the listeners and
  // plays. `disposing` refuses any command or connect while the link is being severed.
  private generation = 0;
  private disposing = 0;

  constructor(private readonly deps: SpotifyControllerDeps) {
    this.reconnectBudget = deps.maxReconnects ?? DEFAULT_MAX_RECONNECTS;
    this.attachListeners();
  }

  private attachListeners(): void {
    if (this.listening) return;
    this.listening = true;
    // The native side can sever the link at any moment; treat it like any failure.
    this.deps.remote.addListener('remoteDisconnected', () => this.markDisconnected());
    // D-1: surface the native PlayerState stream (normalized to { uri, isPaused }).
    if (this.deps.onRemoteState) {
      this.deps.remote.addListener('playerStateChanged', (s: any) =>
        this.deps.onRemoteState?.({
          uri: s?.trackUri ?? null,
          isPaused: !!s?.isPaused,
          positionMs: typeof s?.positionMs === 'number' ? s.positionMs : undefined,
          durationMs: typeof s?.durationMs === 'number' ? s.durationMs : undefined,
          // The current track's art URI → the now-playing cover resolver (decoupled from the queue).
          imageUri: typeof s?.imageUri === 'string' ? s.imageUri : undefined,
        }));
    }
  }

  getState(): PlayerState {
    return this.state;
  }

  private setState(next: PlayerState): void {
    if (this.state === next) return;
    this.state = next;
    this.deps.onStateChange?.(next);
  }

  availabilityReason(): PlayerUnavailableReason | null {
    return this.reason;
  }

  private setReason(next: PlayerUnavailableReason | null): void {
    if (this.reason === next) return;
    this.reason = next;
    this.deps.onReason?.(next);
  }

  private policyAllowsInteractive(): boolean {
    return this.deps.allowInteractiveAuth ? this.deps.allowInteractiveAuth() !== false : true;
  }

  private markDisconnected(err?: unknown): void {
    this.setState('disconnected');
    if (err !== undefined) this.deps.onError?.(err);
  }

  // `{ interactive: true }` is the one-shot sign-in request (signIn()); with no argument the connect is
  // interactive only when the policy allows it (v1: always; v2: never).
  async connect(options?: { interactive?: boolean }): Promise<boolean> {
    if (this.disposing > 0) return false; // never open a link while dispose() is severing it
    const interactive = options?.interactive === true || this.policyAllowsInteractive();
    // Coalesce overlapping connects: a burst of plays/skips during the (slow, native)
    // handshake must await the SAME connect — never spawn concurrent native connects or
    // drain the reconnect budget. Mirrors the native module's single in-flight connect.
    // (RA-53) A sign-in never joins a silent connect: it lets that one settle, then makes its own request.
    while (this.connectInFlight) {
      if (!interactive || this.inFlightInteractive) return this.connectInFlight;
      await this.connectInFlight;
      if (this.state === 'connected') return true;
      if (this.disposing > 0) return false;
    }
    this.inFlightInteractive = interactive;
    const attempt = this.connectOnce(interactive);
    this.connectInFlight = attempt;
    try {
      return await attempt;
    } finally {
      if (this.connectInFlight === attempt) { this.connectInFlight = null; this.inFlightInteractive = false; }
    }
  }

  // (C-P3-1, RA-53) The only path that may open Spotify's login, whatever the policy.
  signIn(): Promise<boolean> {
    return this.connect({ interactive: true });
  }

  private async connectOnce(interactive: boolean): Promise<boolean> {
    const generation = this.generation;
    this.setState('connecting');
    let token: string | null;
    try {
      token = await this.deps.getToken();
    } catch (err) {
      console.warn('[koko] AppRemote.connect readiness-check threw:', (err as any)?.message ?? String(err));
      this.markDisconnected(err);
      return false;
    }
    const ready = token != null;
    console.log('[koko] AppRemote.connect ready=', ready);
    if (!token) {
      console.warn('[koko] AppRemote.connect: Spotify not ready/installed — cannot play');
      this.setReason('notInstalled'); // (RA-72) the install probe's answer, never a native error code
      this.markDisconnected();
      return false;
    }
    if (generation !== this.generation) { this.markDisconnected(); return false; } // disposed meanwhile
    try {
      // v1 (no policy) keeps the exact one-argument call; only a non-interactive connect says so.
      if (interactive && !this.deps.allowInteractiveAuth) await this.deps.remote.connect(token);
      else await this.deps.remote.connect(token, { interactive });
      if (generation !== this.generation) {
        // dispose() ran while this native connect was in flight: close the link it opened.
        console.warn('[koko] AppRemote.connect landed after dispose — closing it');
        try { await this.deps.remote.disconnect(); } catch { /* best-effort */ }
        this.markDisconnected();
        return false;
      }
      // (CMP-033, Policy IV.1) Premium only: a connected account that cannot play on demand is closed again.
      if (await this.cannotPlayOnDemand()) {
        console.warn('[koko] AppRemote.connect: the account cannot play on demand (not Premium) — closing');
        try { await this.deps.remote.disconnect(); } catch { /* best-effort */ }
        this.setReason('needsPremium');
        this.markDisconnected();
        return false;
      }
      if (generation !== this.generation) {
        // dispose() ran while the capabilities were read: close the link the connect opened.
        try { await this.deps.remote.disconnect(); } catch { /* best-effort */ }
        this.markDisconnected();
        return false;
      }
      console.log('[koko] AppRemote.connect SUCCEEDED');
      this.reconnectBudget = this.deps.maxReconnects ?? DEFAULT_MAX_RECONNECTS; // reset on success
      this.attachListeners(); // after a dispose(): hear the native severance + PlayerState again (M3)
      this.setReason(null);
      this.setState('connected');
      return true;
    } catch (err) {
      console.warn('[koko] AppRemote.connect FAILED:', (err as any)?.message ?? String(err));
      const code = String((err as any)?.code ?? '');
      // (RA-53) a login was needed and not allowed, or was cancelled: only the sign-in action can fix it
      this.setReason(code === NEEDS_SIGN_IN || code === 'AUTH_CANCELLED' ? 'needsSignIn' : null);
      this.markDisconnected(err);
      return false;
    }
  }

  // (CMP-033) True only on a definite "no": a read that fails, or a remote without the read, never blocks
  // playback, since the Spotify app itself refuses on-demand play to a Free account.
  private async cannotPlayOnDemand(): Promise<boolean> {
    if (!this.deps.remote.getCapabilities) return false;
    try {
      const caps = await this.deps.remote.getCapabilities();
      return caps?.canPlayOnDemand === false;
    } catch (err) {
      console.warn('[koko] AppRemote.getCapabilities failed:', (err as any)?.message ?? String(err));
      return false;
    }
  }

  // Ensure a live connection, spending from the capped reconnect budget so a
  // permanently-dead remote can't spin forever.
  private async ensureConnected(): Promise<boolean> {
    if (this.disposing > 0) return false; // the link is being severed: nothing may use or reopen it
    if (this.state === 'connected') return true;
    // A connect is already in flight (e.g. the first playlist's play) — await it instead of
    // starting a second native connect and burning another unit of the reconnect budget.
    if (this.connectInFlight) return this.connectInFlight;
    if (this.reconnectBudget <= 0) return false;
    // (CMP-033) A Free account is not reopened by a command: only an explicit connect() or signIn() re-checks.
    if (this.reason === 'needsPremium') return false;
    this.reconnectBudget -= 1;
    return this.connect();
  }

  private async run(action: (r: SpotifyRemoteLike) => Promise<void>): Promise<CommandResult> {
    const generation = this.generation;
    const connected = await this.ensureConnected();
    console.log('[koko] AppRemote.run ensureConnected=', connected, 'state=', this.state, 'budget=', this.reconnectBudget);
    // No live connection, or a dispose() began while it was being made — the command never ran.
    // This is a SEVERANCE, not a track failure.
    if (!connected || generation !== this.generation) return { ok: false, reason: 'disconnected' };
    try {
      await action(this.deps.remote);
      console.log('[koko] AppRemote command OK');
      return { ok: true };
    } catch (err) {
      // Command threw — Spotify refused it (dead track / transient command error). Degrade.
      console.warn('[koko] AppRemote command THREW:', (err as any)?.message ?? String(err));
      this.markDisconnected(err);
      return { ok: false, reason: 'command_failed' };
    }
  }

  async play(uri: string): Promise<CommandResult> {
    // Defensive guard (unreachable from playCurrent, which pre-checks !track.uri): a bad uri is a
    // command-level failure, never a severance — don't let it masquerade as a dropped connection.
    if (typeof uri !== 'string' || uri.length === 0) return { ok: false, reason: 'command_failed' };
    return this.run((r) => r.playUri(uri));
  }

  // D-1: play the session-playlist CONTEXT at a position — Spotify then owns the queue
  // order and its auto-advance walks OUR tracks. Falls back to nothing when the remote
  // lacks context support (the caller checks canPlayContext()).
  canPlayContext(): boolean {
    return typeof this.deps.remote.playContext === 'function';
  }

  async playContext(contextUri: string, index: number): Promise<CommandResult> {
    if (typeof contextUri !== 'string' || contextUri.length === 0 || !this.deps.remote.playContext) return { ok: false };
    const at = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
    return this.run((r) => r.playContext!(contextUri, at));
  }

  async skipToIndex(contextUri: string, index: number): Promise<CommandResult> {
    if (!this.deps.remote.skipToIndex) return { ok: false };
    const at = Number.isFinite(index) && index >= 0 ? Math.floor(index) : 0;
    return this.run((r) => r.skipToIndex!(contextUri, at));
  }

  async skipNext(): Promise<CommandResult> {
    if (!this.deps.remote.skipNext) return { ok: false };
    return this.run((r) => r.skipNext!());
  }

  async skipPrevious(): Promise<CommandResult> {
    if (!this.deps.remote.skipPrevious) return { ok: false };
    return this.run((r) => r.skipPrevious!());
  }

  async pause(): Promise<CommandResult> {
    return this.run((r) => r.pause());
  }

  async resume(): Promise<CommandResult> {
    return this.run((r) => r.resume());
  }

  // Read the native player truth for the foreground reconcile. Any failure (not
  // connected, remote gone) maps to 'disconnected' rather than throwing.
  async getPlaybackState(): Promise<PlaybackSnapshot | 'disconnected'> {
    if (this.state !== 'connected' || !this.deps.remote.getPlayerState) return 'disconnected';
    try {
      const s = await this.deps.remote.getPlayerState();
      return { isPlaying: !s.isPaused, uri: s.track?.uri };
    } catch {
      return 'disconnected';
    }
  }

  async dispose(): Promise<void> {
    this.generation += 1; // a connect or command already in flight may not finish after this
    this.disposing += 1;  // and none may start while the link is severed (released below)
    try {
      this.deps.remote.removeAllListeners?.();
      this.listening = false; // re-attached by the next successful connect
      // The reconnect budget is deliberately NOT zeroed here: a disconnect is not a ban on playing.
      // What stops a late playlist from reconnecting is the orchestrator's suspension (HX-2 B1).
      // Stop audio before severing the link. App Remote's disconnect only drops the
      // CONTROL channel — the Spotify app keeps playing whatever was last commanded —
      // so logout leaked playback until this pause was added. Pause must precede
      // disconnect (native pause needs the live connection) and is guarded on its own
      // so a failing pause never prevents the disconnect. (defect D-2)
      if (this.state === 'connected') {
        try { await this.deps.remote.pause(); } catch { /* best-effort; still disconnect below */ }
      }
      try {
        await this.deps.remote.disconnect();
      } catch {
        /* best-effort teardown */
      }
      this.setState('disconnected');
    } finally {
      this.disposing -= 1;
    }
  }
}
