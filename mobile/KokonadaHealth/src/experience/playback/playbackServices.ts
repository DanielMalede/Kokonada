import { KokonadaSocket } from '../../net/socketClient';
import { createBackendSocket } from '../../net/socketFactory';
import { SpotifyPlayerController } from '../player/spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../player/spotifyRemoteAdapter';
import { authSession } from '../../auth/session';
import { playerStatusStore } from '../player/playerStatusStore';
import { store, warmStore } from '../../state/store';
import { PlaybackOrchestrator, type PlaybackSocket } from './playbackOrchestrator';
import { nowPlayingStore } from './nowPlayingStore';
import { setAimsStore } from './setAimsStore';
import { reportPlaybackFailure } from './playbackFailureReporter';
import { CoverArtResolver } from './coverArtResolver';
import { playbackErrorStore } from './playbackErrorStore';
import { generationStatusStore } from '../generate/generationStatusStore';
import { liveModeStore } from '../generate/liveModeStore';
import { ingestNoticeStore } from '../../state/warm/ingestNoticeStore';
import { LIVE_HR_MAX_AGE_MS } from '../../health/liveHrLimits';

// App-level bootstrap: constructs the session → socket → player → orchestrator
// graph and wires them together. This is the on-device glue; every component it
// composes is unit-tested. Native imports (socket.io, spotify-remote, keychain)
// are stubbed in jest so headless renders don't touch real hardware. The single
// AuthSession token plane lives in ../../auth/session so the login flow can
// populate it without importing this native-heavy graph. (QA4 Suspect #1)

export { authSession };

// The Now Playing cover comes from the LIVE App Remote player state (authoritative for
// what is audible), resolved client-side to a local file — NOT from the queue and NOT via
// the Web API (which 403s in Dev Mode). Fire-and-forget, deduped per (image, track), and
// stored with the track URI it was reported with (HX-4 M3).
// (C-P3-3, RA-71) A failed fetch is retried on a bounded, jittered backoff; the status reaches the store.
// The pause after the cap is the Spotify adapter's alone (coverFailureCommand, RA-98); nothing here pauses.
const coverResolver = new CoverArtResolver({
  getTrackImage: (imageUri) => spotifyRemoteAdapter.getTrackImage!(imageUri),
  setCover: (coverUri, trackUri) => nowPlayingStore.getState().setCover(coverUri, trackUri),
  onStatus: (status, trackUri, reason) => nowPlayingStore.getState().setCoverStatus(status, trackUri, reason),
  retry: { maxRetries: 3, baseMs: 800 },
});

// (C-P3-3, RA-79) positionAt is monotonic: performance.now() never steps with the wall clock.
const monotonicNow = (): number =>
  (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export const player = new SpotifyPlayerController({
  remote: spotifyRemoteAdapter,
  getToken: getSpotifyReadiness,
  // Surface every player lifecycle transition into an observable store so the
  // Profile screen can show a live Spotify connection badge. (QA4 Suspect #4)
  onStateChange: (status) => {
    playerStatusStore.getState().set(status);
    // Clear the cover dedupe latch on disconnect (native drives this via remoteDisconnected)
    // so a reconnect re-fetches the current cover instead of being deduped into staleness (M4).
    if (status === 'disconnected') coverResolver.reset();
  },
  // D-1: native PlayerState stream → orchestrator lockstep (auto-advance updates the
  // queue + now-playing; pause/resume in the Spotify app mirrors into our UI).
  // `orchestrator` is declared below — the closure resolves at event time, well after init.
  onRemoteState: (s) => {
    orchestrator.syncToRemote(s.uri, s.isPaused, s.positionMs, s.durationMs);
    nowPlayingStore.getState().setPosition(s.uri, s.positionMs, s.durationMs, monotonicNow());
    // Resolve the current track's cover off the playback path (deduped per track change),
    // paired with the track URI from this same PlayerState.
    coverResolver.onImageUri(s.imageUri ?? null, s.uri);
  },
});

export const kokoSocket = new KokonadaSocket({
  createSocket: createBackendSocket,
  // MB-332 (QA-005): a re-sent heart request carries its rate only within the live heart-rate limit; the
  // limit is passed in here, so src/net imports nothing from src/health.
  heartRateMaxAgeMs: LIVE_HR_MAX_AGE_MS,
  getAccessToken: () => authSession.getAccessToken(),
  refreshToken: () => authSession.refresh(),
  // C4: a null refresh while the session still holds its pair was `unavailable` (C1): the socket
  // stays down and its next ensureOpen() or reconnect() refreshes first. Only a session that has
  // ended reaches onLoggedOut, so a network blip never signs the user out.
  isSessionActive: () => authSession.hasSession(),
  getEmotionIntent: () => {
    const e = store.getState().emotion;
    return { taps: e.taps, textPrompt: e.textPrompt, activity: e.activity };
  },
  // (C-P3-2, RA-55; R2, P2-I A; RA-120) No haptic on any playlist_ready: the commit haptic is SessionPort's own.
  onPlaylist: (payload) => { generationStatusStore.getState().settle(); playbackErrorStore.getState().clear(); void orchestrator.handlePlaylist(payload); },
  // C4: the socket records the epoch it opened under. C5 (B1 P1 charter:291): it reports an end only for
  // that session, and the clear is scoped to it, so an end the session already ran is not run again and a
  // newer session (a sign-in meanwhile) is never touched. A missing token is not an end (RA-7).
  getEpoch: () => authSession.sessionEpoch(),
  onLoggedOut: (epoch) => { if (epoch !== undefined) void authSession.clear({ onlyIfEpoch: epoch }); },
  // C5 (charter:289): a reading the backend rejected (connection_error) feeds the quiet notice (C6).
  onReadingRejected: () => { ingestNoticeStore.getState().readingRejected(); },
  onGenerationError: (message) => {
    generationStatusStore.getState().settle();                         // stop the analysis loader
    orchestrator.onGenerationError();                                  // unblock the generation guard
    playbackErrorStore.getState().set(message ?? 'Could not generate a playlist — try again');
  },
  // Drive the (previously dead) Pulse connection badge from the real socket lifecycle.
  // C5 (charter:290): the cause (C4) rides along.
  onConnectionChange: (status, cause) => { warmStore.getState().setConnection(status, cause); },
  // Part 2b: tell the server our Live/Manual mode so it only auto-drives Live-mode users.
  getLiveMode: () => liveModeStore.getState().liveMode,
  // A Live-mode cold-buffer recalibration is warming — show the loader ("assembling …").
  onAssembling: (message) => { generationStatusStore.getState().begin(message); },
  // Onboarding (D-6): the profile is still building — keep the loader alive with the
  // building copy (each event re-arms the 30s auto-settle) while the socket auto-retries.
  onBuilding: (message) => { generationStatusStore.getState().begin(message ?? 'Setting up your library…'); },
});

// Adapter: the orchestrator's PlaybackSocket port over the KokonadaSocket. ensureOpen()
// is idempotent — it opens a socket only when there isn't a live one (reviving a
// background-killed/never-opened session) and leaves a live socket untouched. This
// replaces a one-shot `socketStarted` latch that permanently blocked reconnection once
// the first open failed (e.g. a tokenless boot), which stranded the socket at hasSocket=false.
export const playbackSocket: PlaybackSocket & { syncLiveMode(): void } = {
  requestPlaylist: () => { generationStatusStore.getState().begin(); return kokoSocket.requestPlaylist(); },
  // RA-3 (#340): the reading's stamp, when the caller has one, rides through to the socket.
  requestHeartPlaylist: (hr: number | null, sampledAt?: number) => { generationStatusStore.getState().begin(); return kokoSocket.requestHeartPlaylist(hr, sampledAt); },
  ensureConnected: () => kokoSocket.ensureOpen(),
  // Push the freshly-toggled Live/Manual choice to the server (Part 2b).
  syncLiveMode: () => kokoSocket.syncLiveMode(),
};

export const orchestrator = new PlaybackOrchestrator({
  player,
  socket: playbackSocket,
  onNowPlaying: (state) => nowPlayingStore.getState().set(state),
  // Self-heal: when a discovery track fails to play on device, tell the backend to null its
  // stale cached URI. Fire-and-forget, deduped per session; only fires for a real recordingKey.
  onPlaybackFailed: (recordingKey) => reportPlaybackFailure(recordingKey),
  // (C-P4-2) The aims follow exactly the set that loads: replaced on a new set, cleared on clear().
  onSet: (set) => { if (set) setAimsStore.getState().replace(set.aims ?? null); else setAimsStore.getState().clear(); },
});

// Called once at app entry (after login). Restores the session, connects the socket
// and the Spotify remote. Fire-and-forget; failures degrade gracefully.
export async function startPlayback(): Promise<void> {
  const ok = await authSession.bootstrap();
  if (ok) playbackSocket.ensureConnected();
  void player.connect();
}
