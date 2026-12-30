// The Spotify player as one explicit state machine (#378 track 2, round 7: RA-39 to RA-44, MB-499). A pure function
// (state, event) -> (state, effects): every await of the old adapter is now an event that names the start (or the call)
// it belongs to, so nothing is ever read across an await. spotifyPlayer.ts runs the effects against App Remote.
//
// One start at a time. A start opens the link, sends playUri and waits START_HEARD_MS to hear its track play: a report
// of it, unpaused, or (MB-499) of another URI of this set, which is Spotify relinking the one asked for; the set goes on
// from the position that was asked for. With no report, one read of the player decides. A newer start (a play, next,
// previous, a natural boundary) supersedes the pending one, whose late answers, reads and timeouts change nothing.
// While a start is pending a report of a track outside the set is ignored (Spotify's state from before); once it has
// settled, heard or not, an outside track is a natural boundary again (RA-39).
//
// MB-661: a set can be played as one playlist (`context`). Spotify then moves from song to song by itself, also while this
// app is asleep, and the machine follows what Spotify reports instead of starting each song. A start by index that is not
// heard goes on song by song (`context` null) from the same place, for the rest of the set.
import type { BoundaryCauseOrNull, PlayerSound, PlayerState } from './ports/player';

export type Report = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

/** A song asked for by its place in the playlist is heard within this long, or the set goes on song by song. */
export const CONTEXT_HEARD_MS = 5_000;
/** MB-1011: a cold Spotify can take a play, answer ok, drop it and then tell that it stands paused. Still so this long after: the play is
 *  sent once more. One that told nothing since its answer may only be slow, and a second play would make it start over. */
export const RESEND_MS = 1_500;
/** The resends of one start, also when it goes on by its URI. */
export const RESENDS = 2;
/** A pause this close to a song's end is its end. */
const END_MS = 1_000;
/** Spotify's own clock and this phone's may differ by this much at a song's end. */
const NEAR_MS = 3_000;
/** A report this long after the song was due to end is told by an app that slept, not by a song that just ended. */
const SLEPT_MS = 60_000;
/** A late report of the song just left can still come this long after the next one was heard. */
const LEFT_MS = 2_000;

type Start = {
  id: number;
  /** The queue position that was asked for. */
  i: number;
  uri: string;
  /** The URI that was current when this start began: a late report of it is never this start heard. */
  from: string | null;
  cause: BoundaryCauseOrNull;
  phase: 'linking' | 'sent' | 'reading';
  /** Asked for by its place in the playlist, not by its URI. */
  byIndex: boolean;
  /** What Spotify last reported before this start was sent. */
  before: string | null;
  /** next()/previous() calls that end when this start ends (heard, failed or superseded). */
  waiters: number[];
  /** Spotify answered ok. */
  taken: boolean;
  /** Spotify told after its answer that it stands paused. */
  idle: boolean;
  /** How often the play was sent again (MB-1011). */
  resent: number;
  /** Something played in Spotify since the play was sent, or right before it, or "pause" was pressed: how Spotify stands now may be the
   *  person's own doing, and nothing is sent again. */
  touched: boolean;
  /** The other song Spotify stood at, paused, when the play was sent. */
  stood: string | null;
};

/** `again`: the stop's pause failed once; the link is opened again and the pause is asked for a second and last time (MB-498).
 *  `end`: the same for the pause after the last song (MB-849); nobody called it, so its number is negative and nothing waits for it.
 *  `theirsTill`: until then another song in Spotify was started by the person, since ours had not ended; for good when the set stood
 *  paused (MB-857, MB-890). Later it cannot be known: App Remote does not say who started a song, and Autoplay may have. */
type Op = { kind: 'pause' } | { kind: 'resume' } | { kind: 'stop' | 'end'; again?: true; theirsTill?: number };

export type MachineState = {
  disposed: boolean;
  uris: string[];
  /** The position playing (or last asked for and settled); -1 before the first start of a play was heard. */
  index: number;
  playing: boolean;
  msToTrackEnd: number;
  /** Spotify's own clock for the current track, as last reported (finite numbers only; absent otherwise). */
  positionMs?: number;
  durationMs?: number;
  /** The URI Spotify reports for the current position (the asked one, or the one it relinked it to). */
  actual: string | null;
  /** Spotify's last report named no track at all. */
  noTrack: boolean;
  start: Start | null;
  lastStartId: number;
  /** play() waiting for its play's outcome (its latest start heard, or failed before any was heard). */
  playRef: number | null;
  /** The outside URI that made the last natural boundary: its own later reports make no second one. */
  lastOutside: string | null;
  /**
   * RA-41: the tracks of a set given up while a start of it was out (a failed play, a stop mid-start): if Spotify starts
   * one of them later with no set live, it is paused once. Any other track reported first lets it go.
   */
  abandoned: string[] | null;
  /**
   * MB-498, MB-849: the songs of a set that was stopped or ended while Spotify played (one of them, or what it went on to by itself), until it is known that Spotify paused: its answer, a
   * report of it paused or on something else, or a new start. While it is held, a stop whose pause fails is not a stop.
   */
  stopping: string[] | null;
  /** The number of the last `end`: -1, -2, … */
  lastEnd: number;
  /** MB-596: the Spotify app was closed while this set played; until a song is started again its own reports count for nothing. */
  gone: boolean;
  /** Spotify was closed while the set was paused already (a call): nothing is claimed, but what a new Spotify holds is not our song. */
  away: boolean;
  /** MB-597: the sound does not come from this phone (soundPlace.ts). */
  elsewhere: boolean;
  ops: Record<number, Op>;
  /** The playlist that holds this set, in this order; null: song by song, also for the rest of a set whose songs were changed. */
  context: string | null;
  /** The current song's clock at its last report, and when that was. */
  clock: { positionMs: number; durationMs: number; at: number; playing: boolean } | null;
  /** The last track of any report, and whether it played. */
  seen: string | null;
  seenOn: boolean;
  /** The song this adapter's last start left, and when. */
  left: { uri: string; at: number } | null;
  /** The unknown URI Spotify played when the first try was by index: if the song asked by URI gives it again, it is that song. */
  saw: string | null;
  /** Songs taken out of the set while it plays (replaceTail): Spotify's own copy of the playlist may still hold them. */
  dropped: string[];
  /** The current song stands at its end, and the phone is being asked whether a call or headphones stopped it there (RA-B23). */
  ending: number | null;
  lastEnding: number;
  /** What Spotify plays now is the person's own: the end of the set, a stop and a dispose leave it alone (RA-B21, MB-785). */
  theirs: boolean;
  /** The current song stands because it was paused by the person here, or by a call or the headphones: it did not end. */
  held: boolean;
  /**
   * Songs were replaced since this set was started. The playlist may have the old order from then on, and after a health withdrawal
   * the server never writes it again, so the set has no `context` any more: every start is by the song's own URI (MB-661). The song
   * that plays now may still be one of the playlist's (not `alone`): Spotify then goes on to the old next song by itself, and a song
   * that is not the one in the next place is the old order, not a jump (MB-815, MB-819).
   */
  replaced: boolean;
  /** The current song was started by its own URI, not by a place in a playlist: Spotify will not go on from it to the next one. */
  alone: boolean;
};

/** `at`: when it happened (spotifyPlayer.ts stamps every event). */
export type MachineEvent = { at?: number } & (
  | { type: 'play'; uris: string[]; ref: number; context?: string | null }
  /** The songs from `from` on are replaced; the current song, or the one being started, never is. */
  | { type: 'tail'; from: number; uris: string[]; ref: number }
  | { type: 'next'; ref: number }
  | { type: 'previous'; ref: number }
  | { type: 'pause'; ref: number }
  | { type: 'resume'; ref: number }
  /** `sounds`: the link is lost and the phone sounds, so a song of ours may play although the set stands (MB-857). */
  | { type: 'stop'; ref: number; sounds?: boolean }
  | { type: 'dispose' }
  /** `first`: Spotify's first word after its link was lost. It may have been closed and opened since: paused, it is no song's end (MB-857). */
  | { type: 'report'; st: Report; first?: boolean }
  /** The link opened (or not) for a start, for a resume, or for a stop's second pause. `unheard`: Spotify said nothing over it yet, so
   *  what was last reported is from an older link. */
  | { type: 'linked'; startId?: number; ref?: number; ok: boolean; unheard?: boolean }
  /** A command's answer: playUri for a start, pause/resume for a call. */
  | { type: 'answer'; startId?: number; ref?: number; ok: boolean; error?: unknown }
  | { type: 'timeout'; startId: number }
  /** How Spotify stands RESEND_MS after it took the play (`check`). */
  | { type: 'stands'; startId: number; st: Report | null }
  /** The Spotify app was closed: while the set played and this phone fell silent, or while the set was paused. */
  | { type: 'gone' }
  | { type: 'elsewhere'; on: boolean }
  /** The answer to `why`: a call or the headphones stopped the song, so it is a pause. */
  | { type: 'why'; id: number; held: boolean }
  | { type: 'read'; startId: number; st: Report | null }
  /** What Spotify plays now, before the second pause of a stop (MB-890) or after the last song (MB-849). `up`: the link was up and heard
   *  when the stop was pressed, and has not ended since. */
  | { type: 'seen'; ref: number; st: Report | null; up?: boolean });

export type Effect =
  | { kind: 'link'; startId?: number; ref?: number }
  | { kind: 'playUri'; uri: string; startId: number }
  | { kind: 'playAt'; context: string; index: number; startId: number }
  | { kind: 'pause'; ref?: number }
  | { kind: 'resume'; ref: number }
  | { kind: 'timer'; startId: number; ms: number }
  | { kind: 'clearTimer'; startId: number }
  | { kind: 'read'; startId: number }
  /** One look at the player after `ms`, told as `stands`. */
  | { kind: 'check'; startId: number; ms: number }
  | { kind: 'see'; ref: number }
  /** MB-849: the set ended and Spotify was not paused: it may play on. */
  | { kind: 'playsOn' }
  /** Did a call or the headphones stop the music just now? */
  | { kind: 'why'; id: number }
  | { kind: 'emit'; state: PlayerState; cause: BoundaryCauseOrNull }
  | { kind: 'settle'; ref: number; value?: boolean | number | null; error?: unknown };

export const initialState = (): MachineState => ({
  disposed: false, uris: [], index: -1, playing: false, msToTrackEnd: 0, actual: null, noTrack: false, start: null, lastStartId: 0,
  playRef: null, lastOutside: null, abandoned: null, stopping: null, lastEnd: 0, gone: false, away: false, elsewhere: false, ops: {},
  context: null, clock: null, seen: null, seenOn: false, left: null, saw: null, dropped: [], replaced: false, alone: true,
  ending: null, lastEnding: 0, theirs: false, held: false,
});

/** The queue is live: a position of the set is the current one. */
export const live = (s: MachineState) => s.index >= 0 && s.index < s.uris.length;

/** The current song could not be started (nothing of the set is Spotify's current track), or Spotify has no track. */
const silent = (s: MachineState) => live(s) && !s.start && !s.playing && (s.actual === null || s.noTrack);
export const soundOf = (s: MachineState): PlayerSound =>
  (s.disposed ? 'ok' : s.start ? 'loading' : !live(s) ? 'ok' : s.gone ? 'closed' : silent(s) ? 'stopped' : s.elsewhere && s.playing ? 'elsewhere' : 'ok');

/** The song's clock is kept with every report that carries it whole. */
const keepClock = (s: MachineState, r: Report, at: number): void => {
  s.clock = !s.start && Number.isFinite(r.positionMs) && Number.isFinite(r.durationMs) && r.durationMs! > 0
    ? { positionMs: r.positionMs!, durationMs: r.durationMs!, at, playing: !r.isPaused } : null;
};

/** How long ago the current song was due to end by its last report (negative: how long it still had); null: not known. */
const pastEnd = (c: MachineState['clock'], at: number): number | null =>
  (c ? (c.playing ? c.positionMs + (at - c.at) : c.positionMs) - c.durationMs : null);

/** A paused report that is the song's end: it stands at its end, or back at its start when it was due to end. */
const endedHere = (r: Report, past: number | null, last: boolean): boolean => {
  const { positionMs: p, durationMs: d } = r;
  if (!Number.isFinite(p) || !Number.isFinite(d) || d! < 5 * END_MS) return false;
  if (!last && past !== null && past > SLEPT_MS) return false; // told long after: no song starts by itself in somebody's hand
  return p! >= d! - END_MS || (p! <= 250 && past !== null && past >= -END_MS);
};

export function step(prev: MachineState, e: MachineEvent, heardMs: number): [MachineState, Effect[]] {
  const s: MachineState = { ...prev, ops: { ...prev.ops }, start: prev.start ? { ...prev.start, waiters: [...prev.start.waiters] } : null };
  const fx: Effect[] = [];
  const emit = (cause: BoundaryCauseOrNull) =>
    fx.push({
      kind: 'emit',
      state: {
        index: s.index, playing: s.playing, msToTrackEnd: s.msToTrackEnd, count: s.uris.length,
        ...(s.positionMs !== undefined ? { positionMs: s.positionMs } : {}),
        ...(s.durationMs !== undefined ? { durationMs: s.durationMs } : {}),
      },
      cause,
    });
  /**
   * MB-818: whoever hears an emit takes its position as the one now, and Spotify's last report is as old as the song's start.
   * An emit that no report of this song brought says first where the song is by now. `clock` is not cut at the song's end:
   * pastEnd reads from it how long ago that was.
   */
  const toNow = () => {
    const c = s.clock;
    if (!c || e.at === undefined || !s.actual || (c.playing && !s.playing)) return;
    s.positionMs = Math.min(c.durationMs, c.playing ? c.positionMs + Math.max(0, e.at - c.at) : c.positionMs);
    s.durationMs = c.durationMs;
    s.msToTrackEnd = Math.max(0, c.durationMs - s.positionMs);
  };
  /** The song stands or goes on by an answer alone: its clock does the same until the next report (MB-831). */
  const runClock = (playing: boolean) => {
    const c = s.clock;
    if (!c || e.at === undefined || c.playing === playing) return;
    s.clock = { ...c, positionMs: c.playing ? c.positionMs + Math.max(0, e.at - c.at) : c.positionMs, at: e.at, playing };
  };
  /** Spotify's own numbers, taken only from a report of our song (MB-831): only finite ones are carried, a value that is not is left out. */
  const takeClock = (r: Report) => {
    if (typeof r.positionMs === 'number' && typeof r.durationMs === 'number') s.msToTrackEnd = Math.max(0, r.durationMs - r.positionMs);
    s.positionMs = Number.isFinite(r.positionMs) ? r.positionMs : undefined;
    s.durationMs = Number.isFinite(r.durationMs) ? r.durationMs : undefined;
  };
  const settle = (ref: number, value?: boolean | number | null, error?: unknown) => fx.push({ kind: 'settle', ref, value, error });

  /** The pending start ends without an outcome of its own (a newer start, a stop, a dispose). */
  const supersede = () => {
    const st = s.start;
    if (!st) return;
    if (st.phase !== 'linking') fx.push({ kind: 'clearTimer', startId: st.id });
    st.waiters.forEach((r) => settle(r));
    s.start = null;
  };

  const begin = (i: number, cause: BoundaryCauseOrNull, ref?: number) => {
    // MB-849: is there something to pause if the set is over now? Not when Spotify is closed or stands still.
    const sounding = !s.gone && !s.away && (e.type === 'report' ? !e.st.isPaused : s.playing || (!!s.start && s.start.phase !== 'linking'));
    Object.keys(s.ops).forEach((k) => { if (s.ops[Number(k)].kind === 'end') delete s.ops[Number(k)]; }); // an older set's end: this one owns the player
    supersede();
    s.gone = false; s.away = false; s.ending = null;
    if (i >= s.uris.length) {
      // Past the last track: the set is over; Spotify is paused so its autoplay does not run on.
      if (sounding && !s.theirs) {
        // What Spotify went on to by itself is paused too. It is known by its place, right after our last song: nothing in a report
        // says who started a song, so any other one that comes on later is taken as the person's.
        s.stopping = [...s.uris, ...s.dropped, ...(s.actual ? [s.actual] : []), ...(e.type === 'report' && e.st.trackUri ? [e.st.trackUri] : [])];
      } else if (e.type === 'report' || s.theirs) s.stopping = null;
      s.index = s.uris.length; s.playing = false; s.actual = null;
      if (!s.theirs) {
        s.lastEnd -= 1;
        s.ops[s.lastEnd] = { kind: 'end' };
        fx.push({ kind: 'pause', ref: s.lastEnd });
      }
      emit(cause);
      // A play whose own track was never heard before its set ran out did not play: play() answers false.
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      if (ref !== undefined) settle(ref);
      return;
    }
    s.theirs = false;
    s.lastStartId += 1;
    s.start = {
      id: s.lastStartId, i, uri: s.uris[i], from: s.actual, cause, phase: 'linking', byIndex: s.context !== null, before: s.seen,
      waiters: ref !== undefined ? [ref] : [], taken: false, idle: false, resent: 0, touched: false, stood: null,
    };
    fx.push({ kind: 'link', startId: s.lastStartId });
  };

  const sendPlay = (st: Start) =>
    fx.push(st.byIndex ? { kind: 'playAt', context: s.context!, index: st.i, startId: st.id } : { kind: 'playUri', uri: st.uri, startId: st.id });

  const lookAgain = (st: Start) => {
    if (st.phase === 'sent' && st.idle && !st.touched && st.resent < RESENDS) fx.push({ kind: 'check', startId: st.id, ms: RESEND_MS });
  };

  const heard = (st: Report | null, start: Start) =>
    !!st && !!st.trackUri && !st.isPaused
    && (st.trackUri === start.uri
      || (!start.byIndex && ((s.uris.includes(st.trackUri) && st.trackUri !== start.from && st.trackUri !== start.before) || st.trackUri === s.saw)));

  const succeed = (uri: string, at: number) => {
    const st = s.start!;
    fx.push({ kind: 'clearTimer', startId: st.id });
    s.start = null;
    s.left = st.from && st.from !== uri ? { uri: st.from, at } : null;
    s.clock = null; s.saw = null;
    s.alone = !st.byIndex;
    s.index = st.i; s.playing = true; s.actual = uri; s.noTrack = false; s.lastOutside = null; s.abandoned = null;
    emit(st.cause);
    st.waiters.forEach((r) => settle(r));
    if (s.playRef !== null) { settle(s.playRef, true); s.playRef = null; }
  };

  const fail = () => {
    const st = s.start!;
    if (st.phase !== 'linking') fx.push({ kind: 'clearTimer', startId: st.id });
    if (st.byIndex && st.phase !== 'linking') {
      // The playlist did not give this song (not attached, an old copy, a refusal): the same song by its URI, and song by song on.
      s.context = null;
      s.lastStartId += 1;
      s.start = { ...st, id: s.lastStartId, phase: 'sent', byIndex: false, taken: false, idle: false };
      fx.push({ kind: 'playUri', uri: st.uri, startId: s.lastStartId }, { kind: 'timer', startId: s.lastStartId, ms: heardMs });
      return;
    }
    if (st.phase !== 'linking') s.alone = true;
    s.start = null;
    s.playing = false; s.actual = null;
    if (s.playRef !== null) {
      // The play's first track was never heard: the play failed; its queue is let go, and a late start of that track
      // is paused once (RA-41).
      settle(s.playRef, false); s.playRef = null;
      s.abandoned = s.uris; s.uris = []; s.index = -1;
      emit(null); // RA-40: what was said before (an older set playing) is not true any more
    } else {
      // A start mid-set failed: the set stands at the position asked for, with nothing playing; the next outside
      // track (or the person's next) moves it on, and a late start of this track is taken as its own.
      s.index = st.i;
      s.positionMs = undefined; s.durationMs = undefined; // they are the last song's, not this one's
      emit(st.cause);
    }
    st.waiters.forEach((r) => settle(r));
  };

  /** Spotify is at another song of the playlist by itself: the set is there, and nothing is asked of it. */
  const move = (to: number, r: Report, cause: BoundaryCauseOrNull) => {
    takeClock(r);
    s.index = to; s.actual = r.trackUri; s.playing = !r.isPaused; s.noTrack = false; s.lastOutside = null; s.clock = null; s.left = null; s.ending = null;
    emit(cause);
  };

  /** A stop or an end that Spotify did not carry out, and no newer set owns the player: a second pause would only stop that one. */
  const unpaused = () => s.stopping !== null && !s.start && !live(s);

  if (s.disposed) {
    // Nothing acts after dispose (RA-44): a call answers at once and does nothing.
    if ('ref' in e && typeof e.ref === 'number' && ['play', 'tail', 'next', 'previous', 'pause', 'resume', 'stop'].includes(e.type)) {
      settle(e.ref, e.type === 'play' ? false : e.type === 'tail' ? null : undefined);
    }
    return [s, fx];
  }

  switch (e.type) {
    case 'play': {
      supersede();
      if (s.playRef !== null) settle(s.playRef, false);
      s.uris = e.uris.slice(); s.index = -1; s.playing = false; s.actual = null; s.lastOutside = null; s.abandoned = null;
      s.context = e.context ?? null; s.alone = true; s.clock = null; s.left = null; s.saw = null; s.dropped = []; s.replaced = false;
      s.playRef = e.ref;
      begin(0, null);
      break;
    }
    case 'tail': {
      const here = s.start ? s.start.i : s.index;
      const on = (live(s) || !!s.start) && here >= 0;
      if (!on || !Number.isInteger(e.from) || e.from < 0 || e.from > s.uris.length) { settle(e.ref, null); break; }
      // The set may have moved on since this tail was made: what it says of songs already reached is left out.
      const first = Math.max(e.from, here + 1);
      const next = s.uris.slice(0, first).concat(e.uris.slice(first - e.from));
      s.dropped = s.dropped.concat(s.uris.slice(first)).filter((u) => !next.includes(u));
      s.uris = next; s.replaced = true; s.context = null;
      if (live(s)) { toNow(); emit(null); }
      settle(e.ref, first);
      break;
    }
    case 'next':
    case 'previous': {
      const base = s.start ? s.start.i : s.index;
      const ok = s.uris.length > 0 && base >= 0 && base < s.uris.length && (e.type === 'next' || base > 0);
      if (!ok) { settle(e.ref); break; }
      begin(e.type === 'next' ? base + 1 : base - 1, e.type === 'next' ? 'skip' : 'previous', e.ref);
      break;
    }
    case 'pause':
      if (s.start) s.start.touched = true;
      s.ops[e.ref] = { kind: 'pause' };
      fx.push({ kind: 'pause', ref: e.ref });
      break;
    case 'resume':
      // With no set live nor starting there is nothing of ours to resume: after a stop no command makes a sound.
      if (!live(s) && !s.start) { settle(e.ref); break; }
      // Nothing of ours is Spotify's current track: a bare resume would play whatever it had before. The song is started again.
      if (silent(s) || s.away) { begin(s.index, null, e.ref); break; }
      s.ops[e.ref] = { kind: 'resume' };
      fx.push({ kind: 'link', ref: e.ref });
      break;
    case 'stop': {
      // MB-498: a song of ours may be on in Spotify, unless Spotify is closed or nothing was ever asked of it. A stop before this one
      // that is still not carried out stays so.
      const c = s.clock;
      const theirsTill = s.away ? Infinity : s.start || !c ? undefined : c.playing ? c.at + c.durationMs - c.positionMs - NEAR_MS : Infinity;
      if ((s.gone || s.away) && !e.sounds) s.stopping = null;
      else if (live(s) || (s.start && s.start.phase !== 'linking')) s.stopping = [...s.uris, ...s.dropped, ...(s.actual ? [s.actual] : [])];
      if (s.start) s.abandoned = s.uris; // its track may still start after this (RA-41)
      supersede();
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      s.uris = []; s.index = -1; s.playing = false; s.actual = null; s.lastOutside = null; s.gone = false; s.away = false;
      s.context = null; s.clock = null; s.left = null; s.saw = null; s.dropped = []; s.replaced = false; s.ending = null;
      emit(null); // at once: a play that comes while the pause is out owns the player from then on (RA-36)
      // A pause or resume still out ends here: its late answer (a resume after the stop) changes nothing.
      Object.keys(s.ops).forEach((k) => settle(Number(k)));
      s.ops = {};
      if (s.theirs) { s.stopping = null; settle(e.ref); break; }
      s.ops[e.ref] = { kind: 'stop', theirsTill };
      fx.push({ kind: 'pause', ref: e.ref });
      break;
    }
    case 'dispose': {
      // RA-26: a track this adapter started (or is starting) is still Spotify's current one: it is paused once, so an
      // old account's set does not play on under the next one. Then nothing more (RA-44).
      const ours = !!s.start || (live(s) && !s.theirs) || s.stopping !== null;
      supersede();
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      Object.keys(s.ops).forEach((k) => settle(Number(k)));
      s.ops = {};
      if (ours) fx.push({ kind: 'pause' });
      s.disposed = true;
      s.uris = []; s.index = -1; s.playing = false; s.actual = null; s.abandoned = null; s.stopping = null;
      break;
    }
    case 'linked': {
      if (e.ref !== undefined) {
        const op = s.ops[e.ref];
        if (op?.kind === 'resume') fx.push({ kind: 'resume', ref: e.ref }); // as before: resumed whatever the link said
        if (op?.kind === 'stop') {
          if (!unpaused()) { delete s.ops[e.ref]; settle(e.ref); }
          else if (!e.ok) { delete s.ops[e.ref]; settle(e.ref, undefined, new Error('Spotify could not be reached to pause')); }
          else fx.push({ kind: 'see', ref: e.ref });
        }
        if (op?.kind === 'end') {
          if (!unpaused()) delete s.ops[e.ref];
          else if (!e.ok) { delete s.ops[e.ref]; fx.push({ kind: 'playsOn' }); }
          else fx.push({ kind: 'see', ref: e.ref }); // while the link was down the person may have started something: look first
        }
        break;
      }
      const st = s.start;
      if (!st || st.id !== e.startId || st.phase !== 'linking') break;
      if (!e.ok) { fail(); break; }
      st.phase = 'sent';
      s.stopping = null; // only now: a start whose link never opened left the old song as it was
      st.before = s.seen;
      if (!e.unheard) { st.touched = st.touched || s.seenOn; st.stood = s.seen; }
      if (s.context === null) st.byIndex = false; // the songs were changed while the link was opening
      sendPlay(st);
      fx.push({ kind: 'timer', startId: st.id, ms: st.byIndex ? Math.min(heardMs, CONTEXT_HEARD_MS) : heardMs });
      break;
    }
    case 'answer': {
      if (e.ref !== undefined) {
        const op = s.ops[e.ref];
        if (!op) break;
        delete s.ops[e.ref];
        if (op.kind === 'pause' && (e.ok || !s.playing)) s.held = true;
        if (op.kind === 'end') {
          if (e.ok) s.stopping = null;
          else if (!unpaused()) break;
          else if (!op.again) { s.ops[e.ref] = { kind: 'end', again: true }; fx.push({ kind: 'link', ref: e.ref }); }
          else fx.push({ kind: 'playsOn' });
        } else if (op.kind === 'stop') {
          // Its state was emitted when it was asked for. Whether the music stopped is told by the promise alone (MB-498).
          if (e.ok) s.stopping = null;
          if (!unpaused()) settle(e.ref);
          else if (!op.again) { s.ops[e.ref] = { ...op, again: true }; fx.push({ kind: 'link', ref: e.ref }); }
          else settle(e.ref, undefined, e.error ?? new Error('player command failed'));
        } else if (!e.ok) {
          settle(e.ref, undefined, e.error ?? new Error('player command failed'));
        } else if (op.kind === 'resume' && s.away) {
          // Spotify resumed the person's own music, not our song: "continue" starts ours (MB-785).
          begin(s.index, null, e.ref);
        } else {
          toNow();
          s.playing = op.kind === 'resume';
          runClock(s.playing);
          emit(null);
          settle(e.ref);
        }
        break;
      }
      // playUri's answer. RA-43: only the pending start's own; RA-42: an answer is never waited for, the wait decides.
      const st = s.start;
      if (!st || st.id !== e.startId) break;
      if (!e.ok) { if (!st.taken) fail(); break; } // a resend alone refused: the first play was taken, and the wait decides
      st.taken = true;
      lookAgain(st);
      break;
    }
    case 'stands': {
      const st = s.start;
      const r = e.st;
      if (!st || st.id !== e.startId || st.phase !== 'sent' || !r) break;
      if (!r.isPaused || st.touched || st.resent >= RESENDS) break; // another song that plays is the person's
      if (r.trackUri && (r.trackUri === st.uri || (st.stood && r.trackUri !== st.stood))) break;
      if (st.byIndex && s.context === null) break; // the songs were changed meanwhile: that place may hold another one
      st.resent += 1;
      sendPlay(st);
      break;
    }
    case 'timeout': {
      const st = s.start;
      if (!st || st.id !== e.startId || st.phase !== 'sent') break;
      st.phase = 'reading'; // no report of it: one read of the player decides (a lost state stream is not silence)
      fx.push({ kind: 'read', startId: st.id });
      break;
    }
    case 'read': {
      const st = s.start;
      if (!st || st.id !== e.startId || st.phase !== 'reading') break;
      if (heard(e.st, st)) {
        takeClock(e.st!);
        succeed(e.st!.trackUri!, e.at ?? 0);
        if (e.at !== undefined) keepClock(s, e.st!, e.at);
        break;
      }
      if (st.byIndex && e.st?.trackUri && !e.st.isPaused && !s.uris.includes(e.st.trackUri) && e.st.trackUri !== st.before) s.saw = e.st.trackUri;
      fail();
      break;
    }
    case 'seen': {
      const op = s.ops[e.ref];
      if (op?.kind !== 'end' && op?.kind !== 'stop') break;
      if (!unpaused()) { delete s.ops[e.ref]; if (op.kind === 'stop') settle(e.ref); break; }
      const wentOn = op.kind === 'stop' && (e.at ?? 0) >= (op.theirsTill ?? 0);
      if (e.st && s.stopping && (e.st.isPaused || !e.st.trackUri || (!wentOn && !s.stopping.includes(e.st.trackUri)))) s.stopping = null;
      // MB-892: no answer at all over a link that never ended: what was last heard is still what plays, and that was our song.
      if (s.stopping && (e.st || (op.kind === 'stop' && e.up))) { fx.push({ kind: 'pause', ref: e.ref }); break; }
      delete s.ops[e.ref];
      if (op.kind === 'stop') settle(e.ref, undefined, s.stopping ? new Error('Spotify did not say what it plays') : undefined);
      else if (s.stopping) fx.push({ kind: 'playsOn' }); // it could not be read: nothing is stopped blindly, and the person is told
      break;
    }
    case 'gone':
      if (!live(s) || s.start) break;
      if (!s.playing) { s.away = true; s.theirs = false; break; } // the pause has its own cause; "continue" starts the song again
      // Music that went on from another device did not stop with this phone's Spotify.
      if (s.elsewhere) break;
      toNow();
      s.gone = true; s.playing = false; s.actual = null;
      emit(null);
      break;
    case 'why':
      if (s.ending !== e.id) break;
      s.ending = null;
      if (!live(s) || s.start || !s.playing) break; // paused by the person meanwhile
      if (e.held || Object.values(s.ops).some((o) => o.kind === 'pause')) { s.playing = false; s.held = true; runClock(false); emit(null); break; }
      begin(s.index + 1, 'natural');
      break;
    case 'elsewhere':
      s.elsewhere = e.on;
      break;
    case 'report': {
      const r = e.st;
      const at = e.at ?? 0;
      s.seen = r.trackUri; s.seenOn = !r.isPaused;
      /** Spotify is in the playlist, and goes on in it by itself. */
      const inList = !s.alone;
      const st = s.start;
      if (st && st.phase !== 'linking') {
        // A start is pending: its track (or a relinked URI of this set, MB-499) unpaused is the start heard; anything
        // else is Spotify's state from before the start, never a boundary.
        if (heard(r, st)) { takeClock(r); succeed(r.trackUri!, at); keepClock(s, r, at); break; }
        if (!r.isPaused) st.touched = true;
        else {
          if (!st.stood && r.trackUri !== st.uri) st.stood = r.trackUri;
          if (st.taken && !st.idle) { st.idle = true; lookAgain(st); }
        }
        // Another song of this set, of its old order or its old songs, plays in that place: Spotify's copy is not this set's.
        if (st.byIndex && r.trackUri && !r.isPaused && r.trackUri !== st.before && r.trackUri !== st.from
          && (s.uris.includes(r.trackUri) || s.dropped.includes(r.trackUri))) fail();
        break;
      }
      if (st) break; // still opening the link: nothing of this start can be reported yet
      if (!live(s)) {
        // Another song while a stop is still being carried out is what Spotify went on to unseen, and it is stopped as our song would
        // have been; after that, and after a set that ended by itself, it may be the person's.
        const stopOut = Object.values(s.ops).some((o) => o.kind === 'stop' && at >= (o.theirsTill ?? 0));
        if (s.stopping && (r.isPaused || !r.trackUri || (!stopOut && !s.stopping.includes(r.trackUri)))) s.stopping = null;
        // RA-41: a start that was given up began after all, with no set live: paused once.
        if (s.abandoned && r.trackUri) {
          if (!s.abandoned.includes(r.trackUri)) s.abandoned = null;
          else if (!r.isPaused) { s.abandoned = null; fx.push({ kind: 'pause' }); }
        }
        break;
      }
      if (s.gone) {
        // Spotify, started again by its own service, tells whatever it held before: only our song playing is the set again.
        if (r.isPaused || r.trackUri !== s.uris[s.index]) break;
        s.gone = false;
      }
      if (s.away) {
        // Back with our own song: it goes on from where it was. Anything else is not this set's, and no boundary.
        if (r.trackUri !== (s.actual ?? s.uris[s.index]) && !(inList && r.trackUri && s.uris.includes(r.trackUri))) { s.theirs = !!r.trackUri && !r.isPaused; break; }
        s.away = false; s.theirs = false;
      }
      s.noTrack = !r.trackUri;
      if (!r.trackUri) {
        // RA-27: no track while the queue is live: nothing plays, whatever was said before.
        takeClock(r);
        if (s.playing) { s.playing = false; emit(null); }
        break;
      }
      const asked = s.uris[s.index];
      const past = pastEnd(s.clock, at);
      const unsure = !!e.first && r.isPaused;
      if (r.trackUri === s.actual || (!s.actual && r.trackUri === asked)) {
        // The current track (or, after a failed start, the asked one starting late): its play state stays fresh.
        s.actual = r.trackUri;
        takeClock(r);
        if (s.playing && r.isPaused && !Object.values(s.ops).some((o) => o.kind !== 'resume') && endedHere(r, past, s.index === s.uris.length - 1)) {
          // MB-662: with Autoplay off Spotify stands still at the end of a song: that is its end, not somebody's pause.
          if (s.index === s.uris.length - 1) { begin(s.uris.length, 'natural'); break; }
          if (!unsure) {
            // RA-B23: a call or pulled headphones in that last second is a pause, and no song may start into it.
            if (s.ending === null) { s.lastEnding += 1; s.ending = s.lastEnding; fx.push({ kind: 'why', id: s.lastEnding }); }
            break;
          }
        }
        s.ending = null;
        s.playing = !r.isPaused;
        if (unsure) s.held = true;
        keepClock(s, r, at);
        emit(null);
        break;
      }
      if (inList && s.uris.includes(r.trackUri)) {
        if (!unsure && s.left?.uri === r.trackUri && at - s.left.at < LEFT_MS) break; // a late report of the song just left
        // Spotify moved through the playlist by itself, by one song or (while this app slept) by several.
        const ahead = s.uris.indexOf(r.trackUri, s.index + 1);
        const to = ahead >= 0 ? ahead : s.uris.indexOf(r.trackUri);
        // After a replacement the next song is only the one now in the next place; any other is the old order.
        if (s.replaced && to > s.index + 1 && !r.isPaused && (past === null || past <= SLEPT_MS)) { begin(s.index + 1, 'natural'); break; }
        // The same when it stands earlier in the new order (MB-832). In the middle of a song a step back is the person's own.
        if (s.replaced && to < s.index && !r.isPaused && past !== null && past >= -NEAR_MS && past <= SLEPT_MS) { begin(s.index + 1, 'natural'); break; }
        move(to, r, to > s.index ? 'natural' : 'previous');
        keepClock(s, r, at);
        if (unsure) s.held = true;
        // Come back to the last song standing at its end: the set is over.
        if (r.isPaused && to === s.uris.length - 1 && endedHere(r, null, true)) begin(s.uris.length, 'natural');
        break;
      }
      if (unsure) {
        // Whatever song a Spotify that was closed holds: nothing of ours starts over it, "continue" starts our song.
        s.away = true;
        if (s.playing) { toNow(); s.playing = false; emit(null); }
        break;
      }
      if (s.uris.includes(r.trackUri)) break; // a late report of another track of the set: no boundary
      // MB-785: our song was paused, not over, and something else is on in Spotify: the person chose it. Nothing of ours starts
      // over it and nothing stops it; "continue" starts our song. A pause from outside at a song's very end can be that end.
      const standing = !s.playing && s.actual !== null && (s.held || past === null || past < -NEAR_MS || past > SLEPT_MS);
      if (standing || Object.values(s.ops).some((o) => o.kind === 'pause')) {
        s.away = true; s.theirs = !r.isPaused;
        if (s.playing) { toNow(); s.playing = false; emit(null); } // our song's place, not the other one's
        break;
      }
      if (r.trackUri === s.lastOutside) break; // the outside track that already made a boundary
      if (r.isPaused && (inList || past === null || past > SLEPT_MS)) {
        // Something else, and paused: nothing of ours plays, and nothing is started over it; "continue" starts our song. Song by
        // song, a report from right after our song is still Spotify moving on (RA-B20: later, it is the person's pause).
        s.away = true;
        if (s.playing) { toNow(); s.playing = false; emit(null); }
        break;
      }
      if (!s.dropped.includes(r.trackUri)) {
        const more = s.index < s.uris.length - 1;
        // Right after our song, an unknown URI is the next one under another URI (relinking). Twice in a row it is not.
        // After a change it may as well be the old next song under another URI, so the new one is started.
        if (inList && more && !s.replaced && s.uris.includes(s.actual ?? '') && (past === null || (past >= -NEAR_MS && past <= SLEPT_MS))) {
          move(s.index + 1, r, 'natural');
          keepClock(s, r, at);
          break;
        }
        // This app slept: the songs left are counted at this song's length; when they are over, so is the set. What plays by
        // now may be the person's own choice, and cannot be told from Spotify's radio: it is left alone (RA-B21).
        if (past !== null && past > SLEPT_MS && s.index + 1 + Math.floor(past / s.clock!.durationMs) >= s.uris.length) {
          s.lastOutside = r.trackUri; s.theirs = true;
          begin(s.uris.length, 'natural');
          break;
        }
      }
      // Spotify moved past our track by itself, to a track outside the set: a natural boundary (RA-39).
      s.lastOutside = r.trackUri;
      begin(s.index + 1, 'natural');
      break;
    }
  }
  if (s.playing || s.start) s.held = false;
  return [s, fx];
}
