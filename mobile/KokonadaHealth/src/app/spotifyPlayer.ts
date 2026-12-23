// The PlayerPort over Spotify App Remote (modules/spotify-remote). App Remote plays one URI at a time, so the set's
// queue lives here. The phone owns the track boundary (socket.md rule 3): when Spotify reports a track other than
// the one this adapter started, the current track ended on its own (Spotify auto-played past it) — a natural
// boundary — and the adapter starts the next one. Its own playUri calls are expected, never boundaries.
import type { PlayerPort, PlayerState, BoundaryCauseOrNull, PlayerLink } from './ports/player';

export type RemoteState = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

export interface RemoteLike {
  playUri(uri: string): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  onPlayerStateChanged(cb: (s: RemoteState) => void): () => void;
  /**
   * MB-478: opens App Remote's link (production: spotifyRemoteAdapter.connect, which also configured the module);
   * rejects with the native code (NEEDS_SIGN_IN when a non-interactive connect needs Spotify's sign-in).
   */
  connect?(opts: { interactive: boolean }): Promise<void>;
  isConnected?(): Promise<boolean>;
  isInstalled?(): Promise<boolean>;
  /** RA-27: one read of the player's state, when no report of the started track came. */
  getPlayerState?(): Promise<RemoteState>;
}

/** RA-27: how long a started track has to be heard playing before the start counts as failed. */
export const START_HEARD_MS = 8_000;

const codeOf = (e: unknown): string => String((e as { code?: unknown } | null)?.code ?? '');

export function spotifyPlayer(remote: RemoteLike): PlayerPort {
  let uris: string[] = [];
  let index = -1;
  let playing = false;
  let msToTrackEnd = 0;
  /** The URI this adapter last asked for; a report of it is never a boundary. */
  let expected: string | null = null;
  const subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();

  const emit = (cause: BoundaryCauseOrNull) => {
    const s: PlayerState = { index, playing, msToTrackEnd, count: uris.length };
    subs.forEach((cb) => cb(s, cause));
  };

  /** RA-7: SpotifyRemote is one module for the whole app; an adapter left behind by a rebuilt store must not act. */
  let disposed = false;

  // MB-478: the v3 app owns App Remote's link. The v1 boot connected it only when the server said "linked" at launch,
  // so a Spotify linked later in the app never had a link and every playUri was refused "not connected". The link is
  // made here, once at a time, before the commands that need it (play, next, previous, resume).
  let linking: Promise<PlayerLink> | null = null;
  /** RA-29: each play() (and stop) takes a new number; a start of an older one stops where it is. */
  let seq = 0;
  /**
   * RA-27, RA-35: each start waits on its own to hear its track play (a report of it, unpaused). A newer start
   * settles the older one's wait at once (false), never leaves it to time out; stop and dispose settle them all.
   */
  const waits = new Set<{ uri: string; done: (ok: boolean) => void }>();
  const settleAll = () => { [...waits].forEach((w) => w.done(false)); };
  const waitHeard = (uri: string): { promise: Promise<boolean>; cancel: () => void } => {
    settleAll(); // a newer start supersedes every older wait
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settle!: (ok: boolean) => void;
    const promise = new Promise<boolean>((resolve) => {
      let open = true;
      const w = { uri, done: (ok: boolean) => { if (!open) return; open = false; if (timer) clearTimeout(timer); waits.delete(w); resolve(ok); } };
      settle = w.done;
      waits.add(w);
      timer = setTimeout(() => {
        // No report of it: one read of the player decides (a lost state stream is not silence).
        const read = remote.getPlayerState ? remote.getPlayerState().catch(() => null) : Promise.resolve(null);
        void read.then((st) => settle(!!st && st.trackUri === uri && !st.isPaused));
      }, START_HEARD_MS);
    });
    return { promise, cancel: () => settle(false) };
  };
  /** RA-35: the expected track was reported at least once since its start (until then a report of another track is
   *  Spotify's previous state, never a boundary). */
  let expectedSeen = false;
  /** RA-35: the latest start of the current play, and whether a track of its queue was heard playing. */
  let latest: Promise<boolean> | null = null;
  let heardQueue = false;
  const open = async (interactive: boolean): Promise<PlayerLink> => {
    if (!remote.connect) return 'connected';
    try {
      if (remote.isConnected && (await remote.isConnected().catch(() => false))) return 'connected';
      await remote.connect({ interactive });
      return 'connected';
    } catch (e) {
      if (codeOf(e) === 'NEEDS_SIGN_IN') return 'needs_sign_in';
      if (remote.isInstalled && !(await remote.isInstalled().catch(() => true))) return 'not_installed';
      return 'failed';
    }
  };
  const link = (interactive = false): Promise<PlayerLink> => {
    if (!linking) linking = open(interactive).finally(() => { linking = null; });
    return linking;
  };

  const start = (i: number, mine = seq): Promise<boolean> => {
    const p = startOne(i, mine);
    if (mine === seq) latest = p;
    return p;
  };
  const startOne = async (i: number, mine: number): Promise<boolean> => {
    if (disposed || mine !== seq) return false;
    index = i;
    if (i >= uris.length) {
      expected = null;
      playing = false;
      await remote.pause().catch(() => undefined);
      return true;
    }
    const uri = uris[i];
    expected = uri;
    expectedSeen = false;
    try {
      if ((await link()) !== 'connected') throw new Error('no link');
      if (disposed || mine !== seq) return false; // RA-29: a newer play took the player while the link opened
      // RA-27: App Remote accepting playUri is not Spotify playing it (the owner's phone: accepted, then "no track,
      // paused" and silence). The start counts only once the track is heard playing, or one read says so.
      const wait = waitHeard(uri);
      try { await remote.playUri(uri); } catch (e) { wait.cancel(); throw e; }
      const ok = await wait.promise;
      if (mine !== seq) return false;
      playing = ok;
      return ok;
    } catch {
      playing = false;
      return false;
    }
  };

  const unsubscribe = remote.onPlayerStateChanged((st) => {
    if (disposed) return;
    if (typeof st.positionMs === 'number' && typeof st.durationMs === 'number') msToTrackEnd = Math.max(0, st.durationMs - st.positionMs);
    if (st.trackUri && !st.isPaused) {
      [...waits].forEach((w) => { if (w.uri === st.trackUri) w.done(true); });
      if (uris.includes(st.trackUri)) heardQueue = true;
    }
    if (st.trackUri && st.trackUri === expected) expectedSeen = true;
    if (index < 0 || index >= uris.length) return;
    if (!st.trackUri) {
      // RA-27: Spotify reports no track while the set's queue is live: nothing plays, whatever was said before.
      if (playing) { playing = false; emit(null); }
      return;
    }
    if (expected && expectedSeen && st.trackUri && st.trackUri !== expected && !uris.includes(st.trackUri)) {
      // Spotify moved past our track by itself (to a track outside the set): a natural boundary. A late report of
      // a track of the set itself (the one just left) is not one.
      void start(index + 1).then(() => emit('natural'));
      return;
    }
    if (st.trackUri === expected) {
      // Every report of the current track: play state and the time left (steer_set's msToTrackEnd) stay fresh.
      playing = !st.isPaused;
      emit(null);
    }
  });

  return {
    async play(list) {
      if (disposed) return false;
      seq += 1;
      const mine = seq;
      settleAll();
      uris = list.slice();
      heardQueue = false;
      // RA-35: the answer is the latest start of this play (a boundary or a next pressed meanwhile starts another), or
      // any track of its queue heard playing.
      let p = start(0, mine);
      let ok = await p;
      while (mine === seq && latest && latest !== p) { p = latest; ok = await p; }
      if (mine !== seq) return false;
      ok = ok || heardQueue;
      if (!ok) { uris = []; index = -1; return false; }
      emit(null);
      return true;
    },
    async pause() { await remote.pause(); playing = false; emit(null); },
    async resume() { await link(); await remote.resume(); playing = true; emit(null); },
    async connect({ interactive }) {
      if (disposed) return 'failed';
      // A button press may need the interactive path even while a silent attempt is out: wait for it, then go.
      const first = await link(interactive);
      return first === 'connected' || !interactive ? first : link(true);
    },
    async next() {
      if (index < 0 || index >= uris.length) return;
      await start(index + 1);
      emit('skip');
    },
    async previous() {
      if (index <= 0) return;
      await start(index - 1);
      emit('previous');
    },
    async stop() {
      const mine = ++seq;
      settleAll();
      expected = null;
      await remote.pause().catch(() => undefined);
      if (mine !== seq) return; // RA-36: a play that came during the pause owns the player now
      uris = []; index = -1; playing = false;
      emit(null);
    },
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      settleAll(); // RA-36: no wait (nor its timer) outlives the adapter
      unsubscribe();
      subs.clear();
      // RA-26: a track this adapter started is still Spotify's current one (an account switch mid-set): it is paused,
      // so the old account's set does not play on under the new one. Music it did not start is left alone.
      if (expected && index >= 0 && index < uris.length) void remote.pause().catch(() => undefined);
      uris = []; index = -1; expected = null; playing = false;
    },
  };
}
