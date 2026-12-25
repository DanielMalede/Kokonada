import { PlaybackQueue, type QueueTrack } from './playbackQueue';
import type { MoreLikeThisOutcome } from '../../app/ports/playback';

// The playback conductor. Owns the queue, drives the Spotify controller, and keeps
// its model reconciled with the native truth. All fragile edges are handled here:
// skip spam is coalesced into one command, a dead socket is revived on track-end,
// and a late track-end event can't skip behind the user's back.

// A play command resolves with why it failed, so the orchestrator can tell a severed
// remote ('disconnected' → degrade in place) apart from a track Spotify refused
// ('command_failed'/undefined → report + skip the dead discovery track).
type PlayResult = { ok: boolean; reason?: 'disconnected' | 'command_failed' };

export interface PlaybackPlayer {
  play(uri: string): Promise<PlayResult>;
  pause(): Promise<{ ok: boolean }>;
  resume(): Promise<{ ok: boolean }>;
  // D-1 context playback (optional — absent on legacy fakes → track-play fallback).
  playContext?(contextUri: string, index: number): Promise<PlayResult>;
  skipToIndex?(contextUri: string, index: number): Promise<PlayResult>;
}

export interface PlaybackSocket {
  requestPlaylist(): number;
  requestHeartPlaylist(hr: number | null): number;
  ensureConnected(): void;
}

export interface Scheduler {
  schedule(fn: () => void, ms: number): number;
  cancel(handle: number): void;
}

export interface NowPlaying {
  track: QueueTrack | null;
  isPlaying: boolean;
}

export interface PlaybackOrchestratorDeps {
  player: PlaybackPlayer;
  socket: PlaybackSocket;
  queue?: PlaybackQueue;
  scheduler?: Scheduler;
  onNowPlaying?: (state: NowPlaying) => void;
  coalesceMs?: number;
  // Safety net: if a generation request is lost (socket died mid-flight, server
  // never emits playlist OR playlist_error), the single-flight guard must not wedge
  // forever. After this long with no answer, the guard self-heals. (QA4 Q4)
  generationTimeoutMs?: number;
  // Report a dead DISCOVERY track (one carrying a recordingKey) so the backend can null
  // its stale cached resolved URI (T3 self-heal). A familiar track (recordingKey null) is
  // never reported. (Phase 2 discovery playback report)
  onPlaybackFailed?: (recordingKey: string) => void;
  // Cap on CONSECUTIVE failed plays before the auto-skip gives up. A severed remote also
  // yields ok:false, so without this a dead connection would runaway-skip the whole queue.
  // Default 3.
  maxConsecutiveFailures?: number;
  // (C-P3-2; CMP-034, r3 E-P3-3) May the conductor ask for more on its own at the end of the queue? Read at
  // each request. Absent means v1 (true); v2 passes false, so More goes only through SessionPort's commit.
  autoContinue?: () => boolean;
  // (C-P3-2, RA-54) May the conductor play this pushed set (any trigger but 'emotion' or 'heart')? A refused push is never
  // loaded: queue, cursor, playing state, the generation guard and the set hook are untouched. Absent: v1.
  acceptPushed?: (payload: PlaylistPayload) => boolean;
  // (C-P4-2) Each set the conductor loads (its payload), and null when clear() empties it. Never called for
  // a refused or suspended set (RA-54), so a set-level store follows exactly the set that plays.
  onSet?: (set: PlaylistPayload | null) => void;
}

// The playlist_ready payload the conductor reads. `trigger` and `reqId` come from the socket; `aims` (C-P4-1)
// is opaque here and sanitized by setAimsStore.
export interface PlaylistPayload {
  tracks: QueueTrack[];
  contextUri?: string | null;
  trigger?: string;
  reqId?: number;
  aims?: unknown;
}

const realScheduler: Scheduler = {
  schedule: (fn, ms) => setTimeout(fn, ms) as unknown as number,
  cancel: (h) => clearTimeout(h as unknown as ReturnType<typeof setTimeout>),
};

export class PlaybackOrchestrator {
  private readonly player: PlaybackPlayer;
  private readonly socket: PlaybackSocket;
  private readonly queue: PlaybackQueue;
  private readonly scheduler: Scheduler;
  private readonly onNowPlaying?: (state: NowPlaying) => void;
  private readonly coalesceMs: number;
  private readonly generationTimeoutMs: number;
  private readonly onPlaybackFailed?: (recordingKey: string) => void;
  private readonly maxConsecutiveFailures: number;
  private readonly autoContinue: () => boolean;
  private readonly acceptPushed?: (payload: PlaylistPayload) => boolean;
  private readonly onSet?: (set: PlaylistPayload | null) => void;
  // Streak of back-to-back failed plays; cleared by any real play. Caps the auto-skip.
  private consecutiveFailures = 0;

  private isPlaying = false;
  private currentTrackId: string | null = null;
  private pendingPlayHandle: number | null = null;
  // D-1: the session-playlist context backing this queue (null → legacy track playback).
  // With a context, Spotify OWNS the queue order: skips are absolute jumps within it and
  // its auto-advance walks our tracks — divergence is structurally impossible.
  private contextUri: string | null = null;
  private generationPending = false; // a "generate more" request is in flight
  private generationTimeoutHandle: number | null = null;
  // Per-current-track latch: has the native player reported this track actively
  // PLAYING yet? Distinguishes "position 0 at track-end" from "position 0 at start".
  private sawActivePlayback = false;
  // HX-2 B1: set by clear() (Spotify disconnected), cleared by resume() (Spotify linked again).
  // While set, nothing this conductor does may reach the player — a late playlist would otherwise
  // reconnect App Remote through play() → ensureConnected().
  private suspended = false;

  constructor(deps: PlaybackOrchestratorDeps) {
    this.player = deps.player;
    this.socket = deps.socket;
    this.queue = deps.queue ?? new PlaybackQueue();
    this.scheduler = deps.scheduler ?? realScheduler;
    this.onNowPlaying = deps.onNowPlaying;
    this.coalesceMs = deps.coalesceMs ?? 250;
    this.generationTimeoutMs = deps.generationTimeoutMs ?? 20000;
    this.onPlaybackFailed = deps.onPlaybackFailed;
    this.maxConsecutiveFailures = deps.maxConsecutiveFailures ?? 3;
    this.autoContinue = deps.autoContinue ?? (() => true);
    this.acceptPushed = deps.acceptPushed;
    this.onSet = deps.onSet;
  }

  getNowPlaying(): NowPlaying {
    return { track: this.queue.current(), isPlaying: this.isPlaying };
  }

  private emit(): void {
    this.onNowPlaying?.(this.getNowPlaying());
  }

  // Play the queue's current track NOW. In context mode the command is against the
  // session playlist: a fresh start plays the context at the cursor's playlist row; a
  // user skip is an ABSOLUTE jump (skipToIndex) — burst-safe, because N coalesced skips
  // land as one jump to wherever the cursor ended up. Legacy (no context) plays the URI.
  private async playCurrent(viaSkip = false): Promise<void> {
    const track = this.queue.current();
    if (!track || !track.uri) {
      console.log('[koko] playCurrent: NO playable track (uri missing) — nothing to play');
      this.isPlaying = false; this.currentTrackId = null; this.emit(); return;
    }
    this.currentTrackId = track.id;
    this.sawActivePlayback = false; // fresh track — await the native "playing" confirmation
    let res: PlayResult;
    if (this.contextUri && this.player.playContext) {
      const row = this.queue.playableIndex();
      console.log('[koko] playCurrent → context', viaSkip ? 'skipToIndex' : 'playContext', 'row=', row);
      res = viaSkip && this.player.skipToIndex
        ? await this.player.skipToIndex(this.contextUri, row)
        : await this.player.playContext(this.contextUri, row);
    } else {
      console.log('[koko] playCurrent → player.play uri=', track.uri);
      res = await this.player.play(track.uri);
    }
    console.log('[koko] play RESULT ok=', res.ok, 'uri=', track.uri);
    if (res.ok) {
      this.consecutiveFailures = 0; // a real play clears the failure streak
      this.isPlaying = true;
      this.emit();
      return;
    }
    // A SEVERED/not-connected remote also returns ok:false — but that is NOT a dead track. Degrade
    // in place (cursor stays, no report, no skip, streak untouched) exactly as before reason-threading;
    // the reconnect path owns recovery. Only a genuine command failure (a track Spotify refused to
    // play, reason 'command_failed' or undefined) is treated as a dead discovery track: report it
    // (self-heal the backend's stale cached uri) + silently skip, bounded by the cap.
    if (res.reason === 'disconnected') {
      // [QA-130] self-heal: a severed remote degrades IN PLACE — cursor holds, no report, no skip.
      console.log('[QA-130] disconnected → degrade in place (no report, no skip). track=', track.id, 'uri=', track.uri);
      // L4 (ACCEPTED / SAFE): consecutiveFailures is intentionally NOT reset on a disconnect-interrupted
      // walk. It can only leave the streak >0, so a later jump's cap is at most SHORTER, never runaway —
      // pre-existing and inherited equally by the shipped skip path.
      this.isPlaying = false;
      this.emit();
      return;
    }
    // V1 (ACCEPTED / DEFERRED): a remote that drops DURING action() surfaces here as 'command_failed'
    // (not 'disconnected'), costing one bounded, deduped, self-correcting false report + one skip.
    // Native-error-code classification is the Daniel-accepted deferral — the #130 device logcat closes it.
    if (track.recordingKey) {
      // [QA-130] self-heal: a dead DISCOVERY track (recordingKey present) → fire the backend report.
      console.log('[QA-130] dead discovery track → firing self-heal report. track=', track.id, 'recordingKey=', track.recordingKey);
      // A dead DISCOVERY track (recordingKey present) is reported so the backend nulls its stale
      // cached uri. Fire-and-forget: an injected reporter that throws must never reject playCurrent
      // (its void call sites have no .catch), so swallow to keep playback flowing. (LOW-1)
      try { this.onPlaybackFailed?.(track.recordingKey); } catch { /* reporter must never break playback */ }
    }
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures <= this.maxConsecutiveFailures && this.queue.hasNext()) {
      // [QA-130] self-heal: silently auto-skip the failed track (bounded by the consecutive cap).
      console.log('[QA-130] auto-skip failed track', this.consecutiveFailures, 'of', this.maxConsecutiveFailures, '→ next. failed=', track.id, 'reportable=', !!track.recordingKey);
      this.queue.next();
      await this.playCurrent(viaSkip); // try the next track (bounded recursion ≤ cap)
      return;
    }
    // [QA-130] self-heal: the consecutive-failure cap was hit (or the queue ran out) → stop cleanly.
    console.log('[QA-130] consecutive-failure cap hit / queue end → stop. failures=', this.consecutiveFailures, 'cap=', this.maxConsecutiveFailures, 'hasNext=', this.queue.hasNext());
    // Cap reached, or nothing left to try → stop cleanly and reset the streak for the next action. A
    // failed track at genuine end-of-queue does NOT requestMore: the successful-end onTrackEnded path
    // still owns the legitimate "ran out → generate more" case, unchanged. (LOW-2)
    this.consecutiveFailures = 0;
    this.isPlaying = false;
    this.emit();
  }

  async handlePlaylist(payload: PlaylistPayload): Promise<void> {
    console.log('[koko] orchestrator.handlePlaylist tracks=', payload?.tracks?.length ?? 0,
      'first=', payload?.tracks?.[0]?.uri, 'context=', payload?.contextUri ?? '(none)');
    // (RA-54) A push the conductor may not play touches nothing at all: "load but do not play" would replace
    // the queue under the audible track, and the next PlayerState would reclaim into the pushed set.
    // (audit RA-7) A push is any set that is not an answer to a request of mine: the backend's own
    // userInitiated set is {'emotion','heart'} (biometricHandler.js:947), so 'biometric', 'skip_loop', an
    // unknown trigger and a missing one are all gated.
    const requested = payload?.trigger === 'emotion' || payload?.trigger === 'heart';
    if (!requested && this.acceptPushed && !this.acceptPushed(payload)) return;
    this.cancelPendingPlay();
    this.clearGenerationGuard(); // the requested generation arrived
    // A generation requested before Disconnect Spotify still answers. Drop it: the guard is released
    // above, but no track is loaded and nothing is played.
    if (this.suspended) return;
    this.contextUri = typeof payload?.contextUri === 'string' && payload.contextUri.length > 0
      ? payload.contextUri
      : null;
    this.queue.load(payload?.tracks ?? []);
    this.onSet?.(payload);
    await this.playCurrent();
  }

  // Wire to the socket's playlist_error event so a failed generation unblocks the
  // guard instead of wedging it permanently.
  onGenerationError(): void {
    this.clearGenerationGuard();
  }

  // HX-2: a Spotify disconnect empties everything this conductor holds — the queued tracks (they
  // are Spotify's), a skip still coalescing, the session-playlist context, a generation in flight —
  // and tells Now Playing there is nothing playing. A late native event then finds no track of
  // ours to adopt, so nothing can resurrect the old queue. It also SUSPENDS the conductor until
  // resume(): a late playlist or a play/pause tap can no longer reconnect Spotify (B1).
  clear(): void {
    this.suspended = true;
    this.cancelPendingPlay();
    this.clearGenerationGuard();
    this.contextUri = null;
    this.queue.load([]);
    this.currentTrackId = null;
    this.isPlaying = false;
    this.sawActivePlayback = false;
    this.consecutiveFailures = 0;
    this.onSet?.(null);
    this.emit();
  }

  // The account is linked to Spotify again (a fresh sign-in, or the server reporting the link):
  // playlists may play from here on.
  resume(): void {
    this.suspended = false;
  }

  private clearGenerationGuard(): void {
    this.generationPending = false;
    if (this.generationTimeoutHandle !== null) {
      this.scheduler.cancel(this.generationTimeoutHandle);
      this.generationTimeoutHandle = null;
    }
  }

  private cancelPendingPlay(): void {
    if (this.pendingPlayHandle !== null) {
      this.scheduler.cancel(this.pendingPlayHandle);
      this.pendingPlayHandle = null;
    }
  }

  // Coalesce a burst of skips: advance the cursor now (cheap), but debounce the
  // actual command so a frantic spam issues exactly ONE network/SDK call. In context
  // mode that one command is an absolute skipToIndex — N skips still land correctly.
  private scheduleCoalescedPlay(): void {
    this.cancelPendingPlay();
    this.pendingPlayHandle = this.scheduler.schedule(() => {
      this.pendingPlayHandle = null;
      void this.playCurrent(true);
    }, this.coalesceMs);
  }

  skipNext(): void {
    const t = this.queue.next();
    if (t === null) { this.requestMore(); return; } // ran off the end → generate more
    this.currentTrackId = t.id; // mark intent immediately so a stale end-event is ignored
    this.scheduleCoalescedPlay();
  }

  skipPrev(): void {
    const t = this.queue.prev();
    if (t === null) return;
    this.currentTrackId = t.id;
    this.scheduleCoalescedPlay();
  }

  // Up-Next sheet tap-to-jump: move the cursor to the tapped queued track and play it through
  // the SAME coalesced path as a skip (scheduleCoalescedPlay → playCurrent(viaSkip=true)). This
  // deliberately reuses the skip path so every #130 self-heal invariant still holds under a
  // user-intent jump: a dead discovery track is one-reported + auto-skipped, a severed remote
  // degrades in place, and the consecutive-failure cap bounds the walk. Tapping an id that is not
  // a playable queued row is a no-op (the cursor never lands on a data-only / unknown track).
  jumpToId(id: string): void {
    const t = this.queue.seekToId(id);
    if (t === null) return;
    this.currentTrackId = t.id; // mark intent so a stale end-event is ignored
    this.scheduleCoalescedPlay();
  }

  // Read-only ordered snapshot of the queue for the Up-Next sheet (a copy — the sheet can
  // never mutate the live queue). The live cursor is exposed via getNowPlaying().track.
  getQueueTracks(): QueueTrack[] {
    return this.queue.list();
  }

  // Fired when a track finishes. Ignore a stale end-event for a track the user has
  // already skipped past (it would otherwise double-advance behind their back).
  async onTrackEnded(endedTrackId?: string): Promise<void> {
    if (endedTrackId !== undefined && endedTrackId !== this.currentTrackId) return;
    if (this.queue.hasNext()) {
      this.queue.next();
      await this.playCurrent();
    } else {
      this.requestMore();
    }
  }

  async togglePlayPause(): Promise<void> {
    if (this.suspended) return; // Spotify is disconnected: a resume here would reconnect it (B1)
    // (RA-89) The glyph follows the command's result: a pause or resume the remote refused changes nothing.
    if (this.isPlaying) {
      const res = await this.player.pause();
      if (res?.ok) this.isPlaying = false;
    } else {
      const res = await this.player.resume();
      if (res?.ok) this.isPlaying = true;
    }
    this.emit();
  }

  // Live push from the native PlayerState stream (D-1). This is what ends the "phantom
  // track": a native auto-advance (track end → next) moves the QUEUE CURSOR to the
  // reported track and emits now-playing — WITHOUT re-commanding play (Spotify already
  // advanced; a play command would restart the track). A URI we never queued means the
  // user is driving Spotify directly — reflect not-playing, same rule as reconcile.
  syncToRemote(uri: string | null, isPaused: boolean, positionMs?: number, durationMs?: number): void {
    // A user skip is mid-coalesce: the remote still reports the pre-skip track, and the
    // scheduled play will assert the user's intent in a moment — don't fight it.
    if (this.pendingPlayHandle !== null) return;
    if (!uri) { this.isPlaying = false; this.emit(); return; }
    const ours = this.queue.current();
    if (ours && ours.uri === uri) {
      if (!isPaused) this.sawActivePlayback = true; // native confirms this track is playing
      // D-7/D-8: track-mode auto-advance. With no Spotify context (session-playlist
      // attach 403'd → contextUri=null), Spotify plays a single URI and will NOT walk
      // our queue — a finished track just pauses in place, so playback dead-ends. Detect
      // the finish from the native playback position and drive the SAME onTrackEnded
      // advance that context mode gets for free. In context mode Spotify owns the queue
      // and reports the NEXT uri (the adopt path below), so we must stay out here.
      if (this.contextUri === null && isPaused && this.isTrackFinished(positionMs, durationMs)) {
        void this.onTrackEnded(this.currentTrackId ?? undefined);
        return;
      }
      // Same track — a pause/resume done inside the Spotify app. Mirror it.
      this.isPlaying = !isPaused;
      this.emit();
      return;
    }
    const adopted = this.queue.seekToUri(uri);
    if (adopted) {
      this.currentTrackId = adopted.id;
      this.sawActivePlayback = !isPaused; // adopted a new current track (context auto-advance)
      this.isPlaying = !isPaused;
      this.emit();
      return;
    }
    // FOREIGN track — not ours, not in our queue. In no-context mode Spotify swaps trackUri
    // SEAMLESSLY to its OWN radio when our single-URI track ends (device evidence: it never
    // emits a paused-at-end, so position detection can't catch it). That foreign track IS the
    // reliable "our track finished" signal → reclaim: advance our queue and play our next,
    // instead of freezing NowPlaying on the finished track (defect A). The sawActivePlayback
    // latch fires this exactly ONCE per incursion (playCurrent resets it), so radio bleeding a
    // few more events can't runaway-skip the queue. Guarded to no-context + a track we actually
    // saw playing, so context mode and "user is driving Spotify directly" still yield (S11-1).
    if (this.contextUri === null && this.sawActivePlayback && this.queue.current()) {
      this.sawActivePlayback = false;
      void this.onTrackEnded(this.currentTrackId ?? undefined);
      return;
    }
    this.isPlaying = false; // foreign track, and we are not driving — reflect reality (S11-1)
    this.emit();
  }

  // A single-URI (no-context) track has finished when the native player is PAUSED and
  // the position sits at the very end — OR has reset to the start after we saw the track
  // actively playing. Without native position (a legacy native build emits only
  // {uri,isPaused}) end is indistinguishable from a user pause, so we report false and
  // fall back to mirroring the pause — today's behaviour, no phantom skips.
  private isTrackFinished(positionMs?: number, durationMs?: number): boolean {
    if (typeof positionMs !== 'number' || typeof durationMs !== 'number' || durationMs <= 0) return false;
    const END_EPSILON_MS = 1500; // "at the end" tolerance for the final PlayerState tick
    if (positionMs >= durationMs - END_EPSILON_MS) return true;
    if (positionMs <= 250 && this.sawActivePlayback) return true; // reset-to-0-at-end variant
    return false;
  }

  // Reconcile the local model with the native Spotify truth (foreground / desync).
  // If the remote reports one of OUR queued tracks, adopt it (the cursor may have
  // drifted while backgrounded — same lockstep rule as syncToRemote). A track we did
  // NOT queue (the user played something else in the Spotify app directly) means
  // Kokonada is not driving playback — reflect that truthfully as not-playing rather
  // than leaving a "ghost" claiming our track. (S11-1)
  reconcile(remote: { isPlaying: boolean; uri?: string } | 'disconnected'): void {
    if (remote === 'disconnected') { this.isPlaying = false; this.emit(); return; }
    const ours = this.queue.current();
    if (typeof remote.uri === 'string' && remote.uri.length > 0 && (!ours || remote.uri !== ours.uri)) {
      const adopted = this.queue.seekToUri(remote.uri);
      if (adopted) { this.currentTrackId = adopted.id; this.isPlaying = !!remote.isPlaying; this.emit(); return; }
      this.isPlaying = false; this.emit(); return; // truly foreign
    }
    this.isPlaying = !!remote.isPlaying;
    this.emit();
  }

  // Single-flight: a frantic skip past the end (or repeated track-ends) must not
  // fire a storm of generation requests / hit Spotify rate limits. One request is
  // in flight until its playlist arrives (or errors). (S11-2)
  private requestMore(): void {
    // (C-P3-2; CMP-034, r3 E-P3-3) v2 never asks for more on its own: both end-of-queue calls stop here, and
    // More like this goes only through SessionPort's commit (createMoreLikeThis), under the item-119 gate.
    if (!this.autoContinue()) return;
    if (this.generationPending) return;
    this.generationPending = true;
    this.socket.ensureConnected(); // revive a background-killed socket first
    this.socket.requestPlaylist();
    // Arm the self-heal watchdog: if neither playlist nor playlist_error comes back
    // (a lost request over a dead socket), release the guard so the user isn't stuck
    // with a permanently-disabled "generate" and a spinner that never resolves.
    this.generationTimeoutHandle = this.scheduler.schedule(() => {
      this.generationTimeoutHandle = null;
      this.generationPending = false;
    }, this.generationTimeoutMs);
  }
}

// (r3, E-P3-3; RA-158, RA-78, UI-354) PlaybackPort.moreLikeThis, the pure core the Spotify adapter wraps.
// `request()` delegates to SessionPort's commit, so the item-119 gate (P2's C-P2-3) covers it, and it never
// emits request_playlist itself. It is single-flight and always resolves an outcome P3 can draw.
// The structural shape of SessionPort's `SessionStart` that this core reads. It is declared here, not imported
// from src/app/ports/session.ts: that port type-imports the v2 Plate components, and this module ships in v1,
// so the import would put them in the shipped graph QA-116 scans. shadow.p3MoreOutcome pins, at compile time,
// that SessionPort['commit'] is assignable to MoreLikeThisDeps['commit'].
export type SessionStartLike =
  | { readonly kind: 'started' }
  | { readonly kind: 'latched' }
  | {
      readonly kind: 'failed';
      readonly failure:
        | { readonly source: 'server'; readonly reason: string }
        | { readonly source: 'client'; readonly kind: 'offline' | 'timeout' | 'withdrawalOwed' | 'abandoned' };
    };

export interface MoreLikeThisDeps {
  /** SessionPort.commit. */
  commit: () => Promise<SessionStartLike>;
  /** The last item of the current set is the one on screen. */
  endOfSet: () => boolean;
  /** (RA-78) The cold lane still holds, byte-equal, the intent that produced the set (the adapter's check). */
  intentMatches: () => boolean;
}

/** SessionPort's answer as P3 draws it. `latched` is a start already in flight (P2 generating): one latch. */
export function moreOutcomeOf(start: SessionStartLike): MoreLikeThisOutcome {
  if (start.kind !== 'failed') return { kind: 'started' };
  const f = start.failure;
  if (f.source === 'client') {
    if (f.kind === 'abandoned') return { kind: 'failed', reason: 'timeout' }; // the 30 s auto-settle (RA-60)
    return { kind: 'failed', reason: f.kind };
  }
  return { kind: 'failed', reason: 'generic' }; // a server reason is drawn with P2's generic line
}

export function createMoreLikeThis(deps: MoreLikeThisDeps): { readonly available: boolean; request(): Promise<MoreLikeThisOutcome> } {
  let inFlight = false;
  return {
    get available() {
      return !inFlight && deps.endOfSet() && deps.intentMatches();
    },
    async request(): Promise<MoreLikeThisOutcome> {
      // A second press while the first runs sends nothing; P3 already shows the first one's busy state.
      if (inFlight) return { kind: 'started' };
      // Not offered (P3 routes to P2 instead): a stray press commits nothing and fails closed.
      if (!deps.endOfSet() || !deps.intentMatches()) return { kind: 'failed', reason: 'generic' };
      inFlight = true;
      try {
        return moreOutcomeOf(await deps.commit());
      } catch {
        return { kind: 'failed', reason: 'generic' };
      } finally {
        inFlight = false;
      }
    },
  };
}
