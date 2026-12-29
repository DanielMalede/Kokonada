// The PlayerPort over Spotify App Remote (modules/spotify-remote). App Remote plays one URI at a time, so the set's
// queue lives here. The phone owns the track boundary (socket.md rule 3): when Spotify reports a track other than
// the one this adapter started, the current track ended on its own (Spotify auto-played past it) — a natural
// boundary — and the adapter starts the next one. Its own playUri calls are expected, never boundaries.
// What happens on each call, report, answer and timeout is decided by one pure state machine (spotifyPlayerMachine.ts,
// #378 track 2 round 7); this file only runs its effects against App Remote and feeds their outcomes back as events.
import type { NoAnswer, PlayerPort, PlayerState, BoundaryCauseOrNull, PlayerLink, PlayerSound } from './ports/player';
import type { PauseCause } from '../native';
import { soundPlace } from './soundPlace';
import { within } from './within';
import { initialState, live, soundOf, step, type Effect, type MachineEvent, type MachineState } from './spotifyPlayerMachine';

/** RA-B19: the `code` of a pause or a resume Spotify took and did not answer in time. */
export const NO_ANSWER: NoAnswer = 'NO_ANSWER';

export type RemoteState = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

export interface RemoteLike {
  playUri(uri: string): Promise<void>;
  /** MB-661: plays a playlist from this place in it, with shuffle and repeat off. Absent: a set is played song by song. */
  playAt?(contextUri: string, index: number): Promise<void>;
  /** MB-755: no set of ours is on any more: what was turned off in Spotify for it can come back. */
  setOver?(): void;
  /** The link to Spotify ended and Spotify still runs. It says nothing of the music. */
  onDropped?(cb: () => void): () => void;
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
  /** MB-596: the Spotify app's own process went away. */
  onClosed?(cb: () => void): () => void;
  /** Premium, as Spotify says it; rejects when it did not say. */
  canPlayOnDemand?(): Promise<boolean>;
  switchToLocalDevice?(): Promise<void>;
  /** What the phone knows of its own sound (src/native/signals.ts); every answer may be null: not known. */
  phone?: PhoneSound;
}

export interface PhoneSound {
  watch(on: boolean): void;
  sounding(): Promise<boolean | null>;
  onSound(cb: (on: boolean) => void): () => void;
  pauseCause(agoMs: number): Promise<PauseCause | null>;
}

/** MB-596: the waits before the phone is asked for its silence after Spotify went; Android drops a dead app's player a moment later. */
export const CLOSED_CHECKS_MS: readonly number[] = [0, 500, 1_500];

/** RA-27: how long a started track has to be heard playing before the start counts as failed. */
export const START_HEARD_MS = 8_000;

/** RA-A6: App Remote calls can hang. A pause, a resume or a read with no answer after this long counts as failed. */
const ANSWER_MS = 5_000;
/** MB-498: how long a stop waits for the link to open again before its second pause (App Remote's own limit is 20 s). */
const STOP_LINK_MS = 8_000;

/**
 * MB-857: a link that went while a song plays is opened again at once, then after these waits, and once more PAST_END_MS after the
 * song's end when that comes first or all are used: at most six times for one song (the module's own connect tries four times in
 * each, some 4 s). Never while paused, after the set, or with Spotify closed.
 */
export const RELINK_WAITS_MS: readonly number[] = [0, 3_000, 15_000, 30_000, 60_000];
const PAST_END_MS = 1_000;

export type SpotifyPlayerOptions = {
  /** Whether a set may be played as its playlist (flags.ts setAsPlaylist); read at each play. */
  asPlaylist?: () => boolean;
  /**
   * One line per change of place, mode or play state, per step of a start (MB-497) and of a stop (MB-498): no title and no whole URI,
   * only its kind and the first four characters of its id. Development builds and the lab only (productionServices.ts).
   */
  trace?: (line: string) => void;
};

const TRACK = /^spotify:track:[A-Za-z0-9]+$/;
const PLAYLIST = /^spotify:playlist:[A-Za-z0-9]+$/;
/** The server's playlist holds at most 100 tracks, and only `spotify:track:` ones: any other set has other places in it. */
const sameOrder = (uris: string[], context: string): boolean =>
  PLAYLIST.test(context) && uris.length > 1 && uris.length <= 100 && uris.every((u) => TRACK.test(u));

const codeOf = (e: unknown): string => String((e as { code?: unknown } | null)?.code ?? '');

/** A command's promise, even when the module throws before returning one. */
const attempt = (f: () => Promise<void>): Promise<void> => {
  try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e); }
};

export function spotifyPlayer(remote: RemoteLike, opts: SpotifyPlayerOptions = {}): PlayerPort {
  let state = initialState();
  const subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();
  const sounds = new Set<(s: PlayerSound) => void>();
  const unpaused = new Set<() => void>();
  let sound: PlayerSound = 'ok';
  const refs = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
  let lastRef = 0;
  const timers = new Map<number, ReturnType<typeof setTimeout>>();

  // MB-478: the v3 app owns App Remote's link. The v1 boot connected it only when the server said "linked" at launch,
  // so a Spotify linked later in the app never had a link and every playUri was refused "not connected". The link is
  // made here, once at a time, before the commands that need it (a start, a resume).
  let linking: Promise<PlayerLink> | null = null;
  const open = async (interactive: boolean): Promise<PlayerLink> => {
    if (!remote.connect) return 'connected';
    try {
      if (remote.isConnected && (await remote.isConnected().catch(() => false))) return 'connected';
      if (state.disposed) return 'failed'; // another player may own the link by now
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

  // Premium: Spotify's word, read each time the link was opened for a command, and when the store asks.
  const demands = new Set<(v: boolean | null) => void>();
  const askOnDemand = () => {
    if (!remote.canPlayOnDemand) return;
    const read = async (): Promise<boolean | null> => { try { return await remote.canPlayOnDemand!(); } catch { return null; } };
    void read().then((v) => { if (!state.disposed) demands.forEach((cb) => cb(v)); });
  };

  // Events are handled one at a time, in order: an event raised while effects run (a subscriber calling back, a
  // module answering synchronously) waits for the current one to finish.
  const queue: MachineEvent[] = [];
  let running = false;
  const dispatch = (e: MachineEvent) => {
    queue.push({ at: Date.now(), ...e });
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        const now = queue.shift()!;
        const [next, fx] = step(state, now, START_HEARD_MS);
        traceStart(state, now, next);
        tell(state, next);
        state = next;
        fx.forEach(run);
        const heard = soundOf(state);
        if (heard !== sound) { sound = heard; sounds.forEach((cb) => cb(heard)); }
      }
    } finally {
      running = false;
    }
    follow();
  };

  const tell = (was: MachineState, is: MachineState) => {
    if (!opts.trace || (was.index === is.index && was.playing === is.playing && was.context === is.context && was.alone === is.alone)) return;
    opts.trace(`player mode=${is.context && !is.alone ? 'playlist' : 'single'} index=${is.index} count=${is.uris.length} playing=${is.playing}`);
  };

  /** MB-497: what one start asked, what Spotify said first, and what the wait decided; MB-498: how a stop's pause went. */
  let sentAt = 0;
  let firstTold = 0;
  const brief = (uri: string) => { const [, kind = '?', id = ''] = uri.split(':'); return `${kind}:${id.slice(0, 4)}`; };
  const traceStart = (was: MachineState, e: MachineEvent, is: MachineState) => {
    if (!opts.trace) return;
    const a = was.start;
    const b = is.start;
    const track = (uri: string | null) => (!uri ? 'none' : uri === a?.uri ? 'asked' : was.uris.includes(uri) ? 'set' : 'other');
    if (a && a.phase !== 'linking') {
      const said = `index=${a.i} ms=${Date.now() - sentAt}`;
      if (e.type === 'report' && firstTold !== a.id) { firstTold = a.id; opts.trace(`start first ${said} track=${track(e.st.trackUri)} paused=${e.st.isPaused}`); }
      if (e.type === 'answer' && e.startId === a.id) opts.trace(`start answer ${said} ok=${e.ok} code=${e.ok ? '' : codeOf(e.error)}`);
      if (e.type === 'timeout' && b?.phase === 'reading' && a.phase === 'sent') opts.trace(`start wait over ${said}`);
      if (e.type === 'read' && e.startId === a.id) opts.trace(`start read ${said} track=${e.st ? track(e.st.trackUri) : 'no answer'} paused=${e.st?.isPaused ?? '?'}`);
    }
    if (a && b?.id !== a.id) {
      const itself = e.type === 'report' || e.type === 'read' || e.type === 'answer' || e.type === 'linked';
      const how = !itself ? 'left' : !b && is.playing ? 'heard' : b && a.byIndex && !b.byIndex && b.i === a.i ? 'again by uri' : 'failed';
      opts.trace(`start ${how} index=${a.i}${e.type === 'linked' ? ' no link' : ''}`);
    }
    if (b && b.phase === 'sent' && (a?.id !== b.id || a.phase === 'linking')) {
      sentAt = Date.now();
      opts.trace(`start sent index=${b.i} by=${b.byIndex ? 'place' : 'uri'} ${brief(b.uri)}`);
    }
    if ((e.type === 'answer' || e.type === 'linked') && e.ref !== undefined) {
      const op = was.ops[e.ref];
      if (op?.kind === 'stop' || op?.kind === 'end') opts.trace(`${op.kind} ${e.type === 'linked' ? 'link' : op.again ? 'pause again' : 'pause'} ok=${e.ok} code=${e.type === 'answer' && !e.ok ? codeOf(e.error) : ''}`);
    }
  };

  /** The phone's own signals are read only while a set is on (docs/contracts/native.md N-12). */
  let watching = false;
  const follow = () => {
    const on = live(state) || !!state.start;
    if (on !== watching) {
      watching = on;
      if (!on) place.reset();
      remote.phone?.watch(on);
      if (!on) remote.setOver?.();
    }
    if (on) place.changed();
  };

  /** MB-754: Spotify plays the person's own music; the stop that ends the set for it does not pause that. */
  let theirs = false;

  const run = (f: Effect) => {
    switch (f.kind) {
      case 'link':
        if (f.ref !== undefined && ['stop', 'end'].includes(state.ops[f.ref]?.kind ?? '')) {
          const ref = f.ref;
          void within(link(), STOP_LINK_MS, () => 'failed' as const).then((r) => dispatch({ type: 'linked', ref, ok: r === 'connected' }));
          break;
        }
        void link().then((r) => {
          if (r === 'connected') askOnDemand();
          dispatch({ type: 'linked', startId: f.startId, ref: f.ref, ok: r === 'connected' });
        });
        break;
      case 'playUri':
        attempt(() => remote.playUri(f.uri)).then(
          () => dispatch({ type: 'answer', startId: f.startId, ok: true }),
          (error) => dispatch({ type: 'answer', startId: f.startId, ok: false, error }),
        );
        break;
      case 'playAt':
        attempt(() => remote.playAt!(f.context, f.index)).then(
          () => dispatch({ type: 'answer', startId: f.startId, ok: true }),
          (error) => dispatch({ type: 'answer', startId: f.startId, ok: false, error }),
        );
        break;
      case 'pause':
      case 'resume': {
        const ref = f.ref;
        if (f.kind === 'pause' && theirs && ref !== undefined) { theirs = false; dispatch({ type: 'answer', ref, ok: true }); break; }
        const asked = attempt(() => (f.kind === 'pause' ? remote.pause() : remote.resume()));
        if (ref === undefined) { asked.catch(() => undefined); break; } // nobody waits for it
        within(asked, ANSWER_MS, () => Promise.reject(Object.assign(new Error('no answer from Spotify'), { code: NO_ANSWER }))).then(
          () => dispatch({ type: 'answer', ref, ok: true }),
          (error) => dispatch({ type: 'answer', ref, ok: false, error }),
        );
        break;
      }
      case 'timer': {
        const id = f.startId;
        timers.set(id, setTimeout(() => { timers.delete(id); dispatch({ type: 'timeout', startId: id }); }, f.ms));
        break;
      }
      case 'clearTimer': {
        const t = timers.get(f.startId);
        if (t !== undefined) clearTimeout(t);
        timers.delete(f.startId);
        break;
      }
      case 'read': {
        // No report of the started track: one read of the player decides (a lost state stream is not silence).
        const id = f.startId;
        const read = remote.getPlayerState ? attemptRead() : Promise.resolve(null);
        void read.then((st) => dispatch({ type: 'read', startId: id, st }));
        break;
      }
      case 'see': {
        const ref = f.ref;
        const seen = remote.getPlayerState ? attemptRead() : Promise.resolve(null);
        void seen.then((st) => dispatch({ type: 'seen', ref, st }));
        break;
      }
      case 'playsOn':
        unpaused.forEach((cb) => cb());
        break;
      case 'why': {
        const id = f.id;
        // No timer here: with the screen off it would stand still, and the next song with it.
        const ask = async () => (await remote.phone?.pauseCause(0)) ?? null;
        void ask().catch(() => null).then((c) => dispatch({ type: 'why', id, held: c === 'call' || c === 'ear' }));
        break;
      }
      case 'emit':
        subs.forEach((cb) => cb(f.state, f.cause));
        break;
      case 'settle': {
        const r = refs.get(f.ref);
        if (!r) break;
        refs.delete(f.ref);
        if (f.error !== undefined) r.reject(f.error); else r.resolve(f.value);
        break;
      }
    }
  };
  const attemptRead = (): Promise<RemoteState | null> => {
    try { return within(Promise.resolve(remote.getPlayerState!()).catch(() => null), ANSWER_MS, () => null); } catch { return Promise.resolve(null); }
  };

  const call = <T>(make: (ref: number) => MachineEvent): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      lastRef += 1;
      const ref = lastRef;
      refs.set(ref, { resolve: resolve as (v: unknown) => void, reject });
      dispatch(make(ref));
    });

  const place = soundPlace({
    playing: () => state.playing && !state.start,
    read: () => (remote.getPlayerState ? attemptRead() : Promise.resolve(null)),
    tell: (on) => dispatch({ type: 'elsewhere', on }),
  });
  const unSound = remote.phone?.onSound((on) => place.sound(on));
  /** Spotify's process went. Its music ended with it only if music was playing and this phone is silent now. */
  const onClosed = async () => {
    if (state.start) return; // the start's own wait decides
    if (!state.playing) { dispatch({ type: 'gone' }); return; }
    const at = state.lastStartId;
    for (const wait of CLOSED_CHECKS_MS) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (state.disposed || state.lastStartId !== at || !state.playing) return; // a song was started since, or Spotify is back and told a pause
      if ((await remote.phone?.sounding()) === false) {
        if (state.lastStartId === at && state.playing) dispatch({ type: 'gone' });
        return;
      }
    }
  };
  /** Where Spotify is now, told as one more report. False: it could not be read, or there is nothing of ours to read. */
  const look = async (): Promise<boolean> => {
    const ours = () => !state.disposed && live(state) && !state.start && !state.gone && !state.away;
    // Without a read, and with Spotify closed, no link is opened: opening it starts Spotify again.
    if (!ours() || !remote.getPlayerState || (await link()) !== 'connected' || !ours()) return false;
    const at = state.lastStartId;
    const st = await attemptRead();
    if (!st || !ours() || state.lastStartId !== at) return false;
    dispatch({ type: 'report', st });
    return true;
  };
  const playsNow = async (): Promise<boolean | null> => {
    if (state.disposed || !live(state)) return false;
    if (state.start) return null; // a song is on its way
    const at = state.lastStartId;
    // Spotify closed during the pause: opening the link would start it again only to be asked.
    // The person's own music is playing there: Spotify is open.
    const read = async () => (!state.gone && (!state.away || state.theirs) && remote.getPlayerState && (await link()) === 'connected' ? attemptRead() : null);
    const st = await within(read(), ANSWER_MS, () => null);
    if (state.disposed || !live(state)) return false;
    if (state.start || state.lastStartId !== at) return null;
    if (!st) return (await remote.phone?.sounding().catch(() => null)) === false ? false : null;
    if (st.isPaused || !st.trackUri) return false;
    const ours = st.trackUri === (state.actual ?? state.uris[state.index]) || (!state.alone && (state.uris.includes(st.trackUri) || state.dropped.includes(st.trackUri)));
    if (ours) dispatch({ type: 'report', st }); else theirs = true;
    return ours;
  };
  /**
   * New songs that come when this app wakes: Spotify may be in the old next song already. Where it is is read first, so that song
   * keeps its place and its name and is left to end, and the new songs come after it. Cutting it would be heard; taking the new
   * songs first would show a name that is not what plays.
   */
  let tails = 0;
  const replaceTail = async (from: number, uris: string[]): Promise<number | null> => {
    tails += 1;
    const mine = tails;
    const c = state.clock;
    if (!state.alone && !state.start && state.playing && c?.playing && c.positionMs + (Date.now() - c.at) > c.durationMs) {
      await within(look(), ANSWER_MS, () => false);
      if (mine !== tails) return null; // a later change, another set or the end of this one came meanwhile (MB-862)
    }
    return call<number | null>((ref) => ({ type: 'tail', from, uris, ref }));
  };
  // MB-857: nothing else opens the link in the middle of a song, and without it the song's end is not seen and the set stops there.
  // Only a link that Spotify itself ended comes here: a closed Spotify is told apart by the module, and is never started again by us.
  let relink: ReturnType<typeof setTimeout> | null = null;
  let shut = false;
  let tries = 0;
  /** The song the tries belong to: each has its own. */
  let triedFor = '';
  const unseen = () => !state.disposed && live(state) && state.playing && !state.gone && !shut;
  const stopRelink = () => { if (relink) clearTimeout(relink); relink = null; };
  const linkAgain = () => {
    if (relink || !unseen()) return;
    const song = `${state.lastStartId}:${state.index}`;
    if (song !== triedFor) { triedFor = song; tries = 0; }
    const c = state.clock;
    const toEnd = c ? c.durationMs - c.positionMs - (Date.now() - c.at) + PAST_END_MS : 0;
    const next: number | undefined = RELINK_WAITS_MS[tries];
    if (next === undefined && toEnd <= 0) return; // the last try was the one after the song's end; opening the app looks again
    const attemptLink = () => {
      relink = null;
      if (!unseen()) return;
      tries += 1;
      opts.trace?.(`link try=${tries}`);
      void look().then((ok) => {
        opts.trace?.(`link ${ok ? 'back' : 'not back'} try=${tries}`);
        if (!ok) linkAgain();
      });
    };
    // The first try has no timer: with the screen off a timer stands still. A later one is never later than the song's end.
    if (next === 0) attemptLink();
    else relink = setTimeout(attemptLink, Math.min(next ?? Infinity, toEnd > 0 ? toEnd : Infinity));
  };
  const unDropped = remote.onDropped?.(() => { opts.trace?.('link lost, Spotify runs'); linkAgain(); });
  const unClosed = remote.onClosed?.(() => { opts.trace?.('Spotify closed'); shut = true; stopRelink(); void onClosed(); });
  const unsubscribe = remote.onPlayerStateChanged((st) => { theirs = false; shut = false; stopRelink(); dispatch({ type: 'report', st }); });

  return {
    play: (list, { contextUri: context } = {}) => { theirs = false; tails += 1; return call<boolean>((ref) => ({
      type: 'play', uris: list, ref,
      context: context && remote.playAt && opts.asPlaylist?.() && sameOrder(list, context) ? context : null,
    })).then((ok) => ok === true); },
    replaceTail,
    look: async () => { await look(); },
    playsNow,
    pause: () => call<void>((ref) => ({ type: 'pause', ref })),
    resume: () => call<void>((ref) => ({ type: 'resume', ref })),
    async connect({ interactive }) {
      if (state.disposed) return 'failed';
      // A button press may need the interactive path even while a silent attempt is out: wait for it, then go.
      const first = await link(interactive);
      return first === 'connected' || !interactive ? first : link(true);
    },
    next: () => call<void>((ref) => ({ type: 'next', ref })),
    previous: () => call<void>((ref) => ({ type: 'previous', ref })),
    stop: () => { tails += 1; return call<void>((ref) => ({ type: 'stop', ref })); },
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    watchPlaysOn(cb) {
      unpaused.add(cb);
      return () => { unpaused.delete(cb); };
    },
    watchSound(cb) {
      sounds.add(cb);
      return () => { sounds.delete(cb); };
    },
    async playHere() {
      if (!remote.switchToLocalDevice || (await link()) !== 'connected') return false;
      try { return await within(remote.switchToLocalDevice().then(() => true), ANSWER_MS, () => false); } catch { return false; }
    },
    pauseCause: async (agoMs) => (await remote.phone?.pauseCause(agoMs)) ?? null,
    watchOnDemand(cb) {
      demands.add(cb);
      return () => { demands.delete(cb); };
    },
    askOnDemand,
    dispose() {
      if (state.disposed) return;
      // RA-7: SpotifyRemote is one module for the whole app; an adapter left behind by a rebuilt store must not act.
      dispatch({ type: 'dispose' });
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      stopRelink();
      unsubscribe();
      unDropped?.();
      unClosed?.();
      unSound?.();
      demands.clear();
      subs.clear();
      sounds.clear();
      unpaused.clear();
    },
  };
}
