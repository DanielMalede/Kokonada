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
  setOver?(): void | Promise<void>;
  /** MB-889: closes the link. Not told as a lost one. */
  unlink?(): Promise<void>;
  /** The link to Spotify ended. It says neither whether Spotify still runs nor whether the music goes on. */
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
  /** Premium, as Spotify says it; rejects when it did not say. */
  canPlayOnDemand?(): Promise<boolean>;
  switchToLocalDevice?(): Promise<void>;
  /** What the phone knows of its own sound (src/native/signals.ts); every answer may be null: not known. */
  phone?: PhoneSound;
}

export interface PhoneSound {
  watch(on: boolean): void;
  sounding(): Promise<boolean | null>;
  /** The same some 2 s from now, timed by the phone itself: right after a link ended one reading proves nothing. */
  soundAfter(): Promise<boolean | null>;
  onSound(cb: (on: boolean) => void): () => void;
  /** Development only: how many players were active that long after a link ended. Listened to only for the trace. */
  onPlayers?(cb: (ms: number, players: number) => void): () => void;
  pauseCause(agoMs: number): Promise<PauseCause | null>;
}

/** RA-27: how long a started track has to be heard playing before the start counts as failed. */
export const START_HEARD_MS = 8_000;

/** RA-A6: App Remote calls can hang. A pause, a resume or a read with no answer after this long counts as failed. */
const ANSWER_MS = 5_000;
/** MB-498: how long a stop waits for the link to open again before its second pause (App Remote's own limit is 20 s). */
const STOP_LINK_MS = 8_000;

/** MB-889: how long the link is kept for a song that was asked for in vain, which would be paused if it started late (RA-41). */
export const LATE_START_MS = 10_000;

/** MB-857: the tries of ours for one link that ended, and for one song when it ends again and again. */
export const LOSS_TRIES = 2;
export const LINK_TRIES = 6;
/** Sound that is back this soon after a silence was taken for a closed Spotify takes that back. */
const TAKEN_BACK_MS = 3_000;
/** A phone silent for longer than this before the link ended was silent for another reason: the music moved, or stalled. */
const QUIET_BEFORE_MS = 2_000;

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

/** The player that began the last set over a link, until it closed the link: one left behind by a rebuilt store does not close it under
 *  the next one's set. */
const holders = new WeakMap<RemoteLike, object | null>();

export function spotifyPlayer(remote: RemoteLike, opts: SpotifyPlayerOptions = {}): PlayerPort {
  let state = initialState();
  const subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();
  const sounds = new Set<(s: PlayerSound) => void>();
  const unpaused = new Set<() => void>();
  let sound: PlayerSound = 'ok';
  const refs = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();
  let lastRef = 0;
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  /** The next look at the start that Spotify took (MB-1011): one start at a time, so one look. */
  let check: ReturnType<typeof setTimeout> | null = null;

  // MB-478: the v3 app owns App Remote's link. The v1 boot connected it only when the server said "linked" at launch,
  // so a Spotify linked later in the app never had a link and every playUri was refused "not connected". The link is
  // made here, once at a time, before the commands that need it (a start, a resume).
  let linking: Promise<PlayerLink> | null = null;
  /** The attempt that is out may show the sign-in. */
  let mayAsk = false;
  /** This player opened the link and has not closed it. */
  let opened = false;
  /** Why the link of the last start was refused (MB-891). */
  let refusal: ReturnType<NonNullable<PlayerPort['startRefusal']>> = null;
  // MB-857: Spotify's first word after a time without the link says what it holds, not what happened: a Spotify that was closed and
  // opened again holds some song, paused. Whoever brings that word marks it, and the machine starts no song for it when it is paused.
  let first = false;
  let breaks = 0;
  const unheard = () => { first = true; breaks += 1; };
  let closing: Promise<unknown> | null = null;
  const open = async (interactive: boolean): Promise<PlayerLink> => {
    if (!remote.connect) return 'connected';
    try {
      if (closing) await closing;
      if (remote.isConnected && (await remote.isConnected().catch(() => false))) return 'connected';
      if (state.disposed) return 'failed'; // another player may own the link by now
      unheard();
      await remote.connect({ interactive });
      return 'connected';
    } catch (e) {
      if (codeOf(e) === 'NEEDS_SIGN_IN') return 'needs_sign_in';
      if (remote.isInstalled && !(await remote.isInstalled().catch(() => true))) return 'not_installed';
      return 'failed';
    }
  };
  const link = (interactive = false): Promise<PlayerLink> => {
    if (!linking) mayAsk = interactive;
    if (!linking) linking = open(interactive).then((r) => { if (r === 'connected') opened = true; return r; }).finally(() => { linking = null; });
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
        tellSound();
      }
    } finally {
      running = false;
    }
    follow();
  };

  /** "Continue" waits for the link: up to 20 s without a word otherwise. */
  let reaching = 0;
  const tellSound = () => {
    const heard = reaching && live(state) ? 'loading' : soundOf(state);
    if (heard !== sound) { sound = heard; sounds.forEach((cb) => cb(heard)); }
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
    if (a && b?.id === a.id && b.resent > a.resent) opts.trace(`start resend index=${b.i} n=${b.resent} ms=${Date.now() - sentAt}`);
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
      if (!on) { place.reset(); hears = null; }
      remote.phone?.watch(on);
      if (!on) given = giveBack();
    }
    if (on) { place.changed(); holders.set(remote, me); toClose = true; }
    if (toClose && over()) { toClose = false; void closeLink(); }
  };

  // MB-889: the link is kept for a set, not for the app. When the set is over, was paused (or could not be) and Spotify has its own
  // shuffle and repeat back, the link is closed; the next start opens it again. A new set meanwhile keeps it.
  const me = {};
  let toClose = false;
  let given: Promise<unknown> = Promise.resolve();
  /** The last pause that nobody waits for. */
  let paused: Promise<unknown> = Promise.resolve();
  const giveBack = () => within(attempt(async () => { await remote.setOver?.(); }).catch(() => undefined), 2 * ANSWER_MS, () => undefined);
  const another = () => { const h = holders.get(remote); return !!h && h !== me; };
  const over = () => !live(state) && !state.start && !Object.values(state.ops).some((o) => o.kind === 'stop' || o.kind === 'end') && !another();
  /** Each closing takes a number: an older one that still waits leaves the link to the newest (MB-895). */
  let closes = 0;
  /** The next closing does not wait for a late start (MB-1012). */
  let atOnce = false;
  /** The person stopped a song that was on its way: its late start is waited for all the same (RA-3). */
  let stoppedMid = false;
  const closeLink = async (): Promise<void> => {
    closes += 1;
    const mine = closes;
    const wait = !atOnce;
    atOnce = false;
    await Promise.all([given, within(paused, ANSWER_MS, () => undefined)]);
    if (wait && state.abandoned) await new Promise<void>((r) => { setTimeout(r, LATE_START_MS); });
    while (linking) await linking;
    if (!over()) { toClose = true; return; }
    await giveBack(); // again: with a lost link it could not be done before the stop opened it
    if (mine !== closes) return;
    if (linking) return closeLink();
    if (!over()) { toClose = true; return; }
    if (!remote.unlink) return;
    holders.set(remote, null); opened = false;
    opts.trace?.('link closed');
    closing = within(attempt(() => remote.unlink!()).catch(() => undefined), ANSWER_MS, () => undefined).finally(() => { closing = null; });
  };

  /** MB-896: the link was opened for no set, or for one that was left before it played. A set that is on keeps it until its end;
   *  a player that was left closes it too, unless the next one has it by now (MB-1001). */
  const release = ({ now = false }: { now?: boolean } = {}) => {
    if (now && !opened && !linking) return;
    atOnce = now && over() && !stoppedMid;
    if (!state.disposed) holders.set(remote, me);
    toClose = true;
    follow();
  };

  /** The last stop pressed: whether Spotify was heard over the link that was up then (`first`), and how often it had ended (MB-892). */
  let pressed = { ref: 0, heard: false, breaks: 0 };

  /** MB-754: Spotify plays the person's own music; the stop that ends the set for it does not pause that. */
  let theirs = false;

  const run = (f: Effect) => {
    switch (f.kind) {
      case 'link':
        if (f.ref !== undefined && ['stop', 'end'].includes(state.ops[f.ref]?.kind ?? '')) {
          const ref = f.ref;
          toClose = true;
          void within(link(), STOP_LINK_MS, () => 'failed' as const).then((r) => dispatch({ type: 'linked', ref, ok: r === 'connected' }));
          break;
        }
        if (f.startId !== undefined) refusal = null;
        void link().then((r) => {
          if (r === 'connected') askOnDemand();
          else if (f.startId !== undefined && state.start?.id === f.startId) refusal = r;
          dispatch({ type: 'linked', startId: f.startId, ref: f.ref, ok: r === 'connected', unheard: first });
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
        if (ref === undefined) { paused = asked.catch(() => undefined); break; } // nobody waits for it but the link's closing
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
        if (check) clearTimeout(check);
        check = null;
        break;
      }
      case 'check': {
        const id = f.startId;
        if (check) clearTimeout(check);
        check = setTimeout(() => {
          check = null;
          const stands = remote.getPlayerState ? attemptRead() : Promise.resolve(null);
          void stands.then((st) => dispatch({ type: 'stands', startId: id, st }));
        }, f.ms);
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
        void seen.then((st) => dispatch({ type: 'seen', ref, st, up: pressed.ref === ref && pressed.heard && pressed.breaks === breaks }));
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
  const unPlayers = opts.trace ? remote.phone?.onPlayers?.((ms, n) => opts.trace?.(`after the link ended ms=${ms} players=${n}`)) : undefined;
  /** The phone's sound as it last told it, and since when; null: nothing told in this set. */
  let hears: boolean | null = null;
  let since = 0;
  const unSound = remote.phone?.onSound((on) => {
    hears = on; since = Date.now();
    place.sound(on);
    if (on && state.gone && since - closedAt <= TAKEN_BACK_MS) takenBack = true;
    if (on) void afterLoss();
  });
  /** Where Spotify is now, told as one more report. False: it could not be read, or there is nothing of ours to read. */
  const look = async (): Promise<boolean> => {
    // Lost in a pause: the link is opened only when something sounds, or a Spotify closed meanwhile would be started for nothing.
    if (lost && live(state) && !state.start && state.away && hears === true) return reach();
    const ours = () => !state.disposed && live(state) && !state.start && !state.gone && !state.away;
    const mark = marker();
    // Without a read, and with Spotify closed, no link is opened: opening it starts Spotify again.
    if (!ours() || !remote.getPlayerState || (await link()) !== 'connected' || !ours()) return false;
    const at = state.lastStartId;
    const st = await attemptRead();
    if (!st || !ours() || state.lastStartId !== at) return false;
    dispatch({ type: 'report', st, first: mark() });
    return true;
  };
  /** Whether what is read after this is Spotify's first word: the listener may have had it a moment before, and it is the same one. */
  const marker = () => { const was = first; const n = breaks; return () => was || breaks !== n; };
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
      if (!lost || hears === true) await within(look(), ANSWER_MS, () => false);
      if (mine !== tails) return null; // a later change, another set or the end of this one came meanwhile (MB-862)
    }
    return call<number | null>((ref) => ({ type: 'tail', from, uris, ref }));
  };
  /** Opens the link and tells where Spotify is, whatever the set is at. */
  const reach = async (): Promise<boolean> => {
    const at = state.lastStartId; // before the link: its first word may be a song's end, and what is read then is older than the next start
    const mark = marker();
    if (state.disposed || (await link()) !== 'connected' || state.disposed) return false;
    const st = remote.getPlayerState ? await attemptRead() : null;
    if (!st || state.disposed) return false;
    lost = false;
    if (state.lastStartId === at) dispatch({ type: 'report', st, first: mark() });
    return true;
  };
  // MB-857: nothing else opens the link in the middle of a song, and without it the song's end is not seen and the set stops there.
  // App Remote does not say whether Spotify was closed or only the link ended, so the phone's sound decides, listened to for 2 s:
  // a closed Spotify counts as sounding for a moment more, and between two songs it is silent. Sounding: a try, and when it fails
  // the phone is listened to again before the second and last one. Silent while a song of ours plays: Spotify was closed. Silent in
  // a pause or before a start is heard: not now; when the sound comes back it is asked again. The phone does not say whose sound it
  // is: with another app's, a Spotify the person closed may be opened, and no song is started for what it then says.
  /** The link ended, and no player state came since. */
  let lost = false;
  let losses = 0;
  /** The tries this loss had. */
  let tried = 0;
  let asking = false;
  let tries = 0;
  /** The song the tries belong to: each has its own. */
  let triedFor = '';
  let closedAt = -Infinity;
  /** Sound came back so soon after "closed" that it is Spotify's own. */
  let takenBack = false;
  const maybeOurs = () => !state.gone || takenBack;
  /** The phone was silent well before the link ended. */
  let quietBefore = false;
  const afterLoss = async (): Promise<void> => {
    const over = () => state.disposed || !lost || tried >= LOSS_TRIES || state.start?.phase === 'linking' || !(live(state) || state.start) || !maybeOurs();
    if (asking) return;
    asking = true;
    while (!over()) {
      const loss = losses;
      const on = (await remote.phone?.soundAfter().catch(() => null)) ?? null;
      if (loss !== losses) continue; // it was asked about the loss before this one
      if (over()) break;
      opts.trace?.(`link lost, the phone sounds=${on}`);
      if (on === false && !quietBefore && state.playing && !state.start && !state.elsewhere) {
        const why = (await remote.phone?.pauseCause(0).catch(() => null)) ?? null;
        if (loss !== losses) continue;
        if (why === 'call' || why === 'ear' || over() || !state.playing || state.start) break; // the phone itself silenced it: a pause
        closedAt = Date.now(); takenBack = false;
        dispatch({ type: 'gone' });
      }
      if (on !== true) break;
      const song = `${state.lastStartId}:${state.index}`;
      if (song !== triedFor) { triedFor = song; tries = 0; }
      if (tries >= LINK_TRIES) break;
      tries += 1;
      tried += 1;
      const back = await reach();
      opts.trace?.(`link try=${tries} ${back ? 'back' : 'not back'}`);
    }
    asking = false;
  };
  const unDropped = remote.onDropped?.(() => {
    unheard();
    lost = true; tried = 0; losses += 1;
    quietBefore = hears === false && Date.now() - since > QUIET_BEFORE_MS;
    if (!state.playing && !state.start) dispatch({ type: 'gone' }); // paused: the pause keeps its cause
    void afterLoss();
  });
  const unsubscribe = remote.onPlayerStateChanged((st) => {
    const mark = first;
    theirs = false; lost = false;
    if (st.trackUri) first = false;
    dispatch({ type: 'report', st, first: mark });
  });

  return {
    play: (list, { contextUri: context } = {}) => { theirs = false; stoppedMid = false; refusal = null; tails += 1; return call<boolean>((ref) => ({
      type: 'play', uris: list, ref,
      context: context && remote.playAt && opts.asPlaylist?.() && sameOrder(list, context) ? context : null,
    })).then((ok) => ok === true); },
    replaceTail,
    look: async () => { await look(); },
    playsNow,
    pause: () => call<void>((ref) => ({ type: 'pause', ref })),
    resume: async () => {
      const at = state.lastStartId;
      if (lost && live(state) && !state.gone) { // our song is still there: it goes on where it was, not from its start
        reaching += 1; tellSound();
        await reach();
        reaching -= 1; tellSound();
      }
      if (state.lastStartId === at) await call<void>((ref) => ({ type: 'resume', ref }));
    },
    async connect({ interactive }) {
      if (state.disposed) return 'failed';
      // A button press may need the interactive path even while a silent attempt is out: wait for it, then go. An attempt that could
      // show the sign-in itself is this press's answer: the screen opens once for one press (MB-898).
      const silent = !!linking && !mayAsk;
      const first = await link(interactive);
      return first === 'connected' || !interactive || !silent ? first : link(true);
    },
    startRefusal: () => refusal,
    release,
    async quiet(list, still) {
      const none = () => !state.disposed && !live(state) && !state.start;
      // A silent phone has nothing to pause, and opening the link would start Spotify for it.
      if (!none() || !remote.getPlayerState || (await remote.phone?.sounding().catch(() => null)) === false || !none()) return true;
      if (!still()) return false;
      if ((await link()) !== 'connected') return true;
      const st = none() && still() ? await attemptRead() : null;
      const wanted = still();
      if (wanted && st?.trackUri && !st.isPaused && list.includes(st.trackUri) && none()) {
        paused = attempt(() => remote.pause()).catch(() => undefined);
        await within(paused, ANSWER_MS, () => undefined);
      }
      release({ now: !wanted }); // a set that began meanwhile keeps the link; left behind another app, no timer may hold it (RA-15)
      return wanted;
    },
    next: () => call<void>((ref) => ({ type: 'next', ref })),
    previous: () => call<void>((ref) => ({ type: 'previous', ref })),
    stop: () => {
      tails += 1;
      stoppedMid = stoppedMid || !!state.start;
      return call<void>((ref) => {
        pressed = { ref, heard: !first, breaks };
        return { type: 'stop', ref, sounds: lost && hears === true && maybeOurs() };
      });
    },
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
      if (linking || opened) release();
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      unsubscribe();
      unDropped?.();
      unSound?.();
      unPlayers?.();
      demands.clear();
      subs.clear();
      sounds.clear();
      unpaused.clear();
    },
  };
}
