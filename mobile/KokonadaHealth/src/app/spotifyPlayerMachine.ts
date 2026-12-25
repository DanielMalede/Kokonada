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
import type { BoundaryCauseOrNull, PlayerSound, PlayerState } from './ports/player';

export type Report = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

type Start = {
  id: number;
  /** The queue position that was asked for. */
  i: number;
  uri: string;
  /** The URI that was current when this start began: a late report of it is never this start heard. */
  from: string | null;
  cause: BoundaryCauseOrNull;
  phase: 'linking' | 'sent' | 'reading';
  /** next()/previous() calls that end when this start ends (heard, failed or superseded). */
  waiters: number[];
};

type Op = { kind: 'pause' } | { kind: 'resume' } | { kind: 'stop' };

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
  /** MB-596: the Spotify app was closed while this set played; until a song is started again its own reports count for nothing. */
  gone: boolean;
  /** Spotify was closed while the set was paused already (a call): nothing is claimed, but what a new Spotify holds is not our song. */
  away: boolean;
  /** MB-597: the sound does not come from this phone (soundPlace.ts). */
  elsewhere: boolean;
  ops: Record<number, Op>;
};

export type MachineEvent =
  | { type: 'play'; uris: string[]; ref: number }
  | { type: 'next'; ref: number }
  | { type: 'previous'; ref: number }
  | { type: 'pause'; ref: number }
  | { type: 'resume'; ref: number }
  | { type: 'stop'; ref: number }
  | { type: 'dispose' }
  | { type: 'report'; st: Report }
  /** The link opened (or not) for a start, or for a resume. */
  | { type: 'linked'; startId?: number; ref?: number; ok: boolean }
  /** A command's answer: playUri for a start, pause/resume for a call. */
  | { type: 'answer'; startId?: number; ref?: number; ok: boolean; error?: unknown }
  | { type: 'timeout'; startId: number }
  /** The Spotify app was closed: while the set played and this phone fell silent, or while the set was paused. */
  | { type: 'gone' }
  | { type: 'elsewhere'; on: boolean }
  | { type: 'read'; startId: number; st: Report | null };

export type Effect =
  | { kind: 'link'; startId?: number; ref?: number }
  | { kind: 'playUri'; uri: string; startId: number }
  | { kind: 'pause'; ref?: number }
  | { kind: 'resume'; ref: number }
  | { kind: 'timer'; startId: number; ms: number }
  | { kind: 'clearTimer'; startId: number }
  | { kind: 'read'; startId: number }
  | { kind: 'emit'; state: PlayerState; cause: BoundaryCauseOrNull }
  | { kind: 'settle'; ref: number; value?: boolean; error?: unknown };

export const initialState = (): MachineState => ({
  disposed: false, uris: [], index: -1, playing: false, msToTrackEnd: 0, actual: null, noTrack: false, start: null, lastStartId: 0,
  playRef: null, lastOutside: null, abandoned: null, gone: false, away: false, elsewhere: false, ops: {},
});

/** The queue is live: a position of the set is the current one. */
export const live = (s: MachineState) => s.index >= 0 && s.index < s.uris.length;

/** The current song could not be started (nothing of the set is Spotify's current track), or Spotify has no track. */
const silent = (s: MachineState) => live(s) && !s.start && !s.playing && (s.actual === null || s.noTrack);
export const soundOf = (s: MachineState): PlayerSound =>
  (s.disposed ? 'ok' : s.start ? 'loading' : !live(s) ? 'ok' : s.gone ? 'closed' : silent(s) ? 'stopped' : s.elsewhere && s.playing ? 'elsewhere' : 'ok');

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
  const settle = (ref: number, value?: boolean, error?: unknown) => fx.push({ kind: 'settle', ref, value, error });

  /** The pending start ends without an outcome of its own (a newer start, a stop, a dispose). */
  const supersede = () => {
    const st = s.start;
    if (!st) return;
    if (st.phase !== 'linking') fx.push({ kind: 'clearTimer', startId: st.id });
    st.waiters.forEach((r) => settle(r));
    s.start = null;
  };

  const begin = (i: number, cause: BoundaryCauseOrNull, ref?: number) => {
    supersede();
    s.gone = false; s.away = false;
    if (i >= s.uris.length) {
      // Past the last track: the set is over; Spotify is paused so its autoplay does not run on.
      s.index = s.uris.length; s.playing = false; s.actual = null;
      fx.push({ kind: 'pause' });
      emit(cause);
      // A play whose own track was never heard before its set ran out did not play: play() answers false.
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      if (ref !== undefined) settle(ref);
      return;
    }
    s.lastStartId += 1;
    s.start = { id: s.lastStartId, i, uri: s.uris[i], from: s.actual, cause, phase: 'linking', waiters: ref !== undefined ? [ref] : [] };
    fx.push({ kind: 'link', startId: s.lastStartId });
  };

  const heard = (st: Report | null, start: Start) =>
    !!st && !!st.trackUri && !st.isPaused
    && (st.trackUri === start.uri || (s.uris.includes(st.trackUri) && st.trackUri !== start.from));

  const succeed = (uri: string) => {
    const st = s.start!;
    fx.push({ kind: 'clearTimer', startId: st.id });
    s.start = null;
    s.index = st.i; s.playing = true; s.actual = uri; s.noTrack = false; s.lastOutside = null; s.abandoned = null;
    emit(st.cause);
    st.waiters.forEach((r) => settle(r));
    if (s.playRef !== null) { settle(s.playRef, true); s.playRef = null; }
  };

  const fail = () => {
    const st = s.start!;
    if (st.phase !== 'linking') fx.push({ kind: 'clearTimer', startId: st.id });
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
      emit(st.cause);
    }
    st.waiters.forEach((r) => settle(r));
  };

  if (s.disposed) {
    // Nothing acts after dispose (RA-44): a call answers at once and does nothing.
    if ('ref' in e && typeof e.ref === 'number' && ['play', 'next', 'previous', 'pause', 'resume', 'stop'].includes(e.type)) {
      settle(e.ref, e.type === 'play' ? false : undefined);
    }
    return [s, fx];
  }

  switch (e.type) {
    case 'play': {
      supersede();
      if (s.playRef !== null) settle(s.playRef, false);
      s.uris = e.uris.slice(); s.index = -1; s.playing = false; s.actual = null; s.lastOutside = null; s.abandoned = null;
      s.playRef = e.ref;
      begin(0, null);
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
      if (s.start) s.abandoned = s.uris; // its track may still start after this (RA-41)
      supersede();
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      s.uris = []; s.index = -1; s.playing = false; s.actual = null; s.lastOutside = null; s.gone = false; s.away = false;
      emit(null); // at once: a play that comes while the pause is out owns the player from then on (RA-36)
      // A pause or resume still out ends here: its late answer (a resume after the stop) changes nothing.
      Object.keys(s.ops).forEach((k) => settle(Number(k)));
      s.ops = {};
      s.ops[e.ref] = { kind: 'stop' };
      fx.push({ kind: 'pause', ref: e.ref });
      break;
    }
    case 'dispose': {
      // RA-26: a track this adapter started (or is starting) is still Spotify's current one: it is paused once, so an
      // old account's set does not play on under the next one. Then nothing more (RA-44).
      const ours = !!s.start || live(s);
      supersede();
      if (s.playRef !== null) { settle(s.playRef, false); s.playRef = null; }
      Object.keys(s.ops).forEach((k) => settle(Number(k)));
      s.ops = {};
      if (ours) fx.push({ kind: 'pause' });
      s.disposed = true;
      s.uris = []; s.index = -1; s.playing = false; s.actual = null; s.abandoned = null;
      break;
    }
    case 'linked': {
      if (e.ref !== undefined) {
        const op = s.ops[e.ref];
        if (op?.kind === 'resume') fx.push({ kind: 'resume', ref: e.ref }); // as before: resumed whatever the link said
        break;
      }
      const st = s.start;
      if (!st || st.id !== e.startId || st.phase !== 'linking') break;
      if (!e.ok) { fail(); break; }
      st.phase = 'sent';
      fx.push({ kind: 'playUri', uri: st.uri, startId: st.id }, { kind: 'timer', startId: st.id, ms: heardMs });
      break;
    }
    case 'answer': {
      if (e.ref !== undefined) {
        const op = s.ops[e.ref];
        if (!op) break;
        delete s.ops[e.ref];
        if (op.kind === 'stop') {
          settle(e.ref); // its state was emitted when it was asked for
        } else if (!e.ok) {
          settle(e.ref, undefined, e.error ?? new Error('player command failed'));
        } else {
          s.playing = op.kind === 'resume';
          emit(null);
          settle(e.ref);
        }
        break;
      }
      // playUri's answer. RA-43: only the pending start's own; RA-42: an answer is never waited for, the wait decides.
      const st = s.start;
      if (!st || st.id !== e.startId) break;
      if (!e.ok) fail();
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
      if (heard(e.st, st)) succeed(e.st!.trackUri!); else fail();
      break;
    }
    case 'gone':
      if (!live(s) || s.start) break;
      if (!s.playing) { s.away = true; break; } // the pause has its own cause; "continue" starts the song again
      // Music that went on from another device did not stop with this phone's Spotify.
      if (s.elsewhere) break;
      s.gone = true; s.playing = false; s.actual = null;
      emit(null);
      break;
    case 'elsewhere':
      s.elsewhere = e.on;
      break;
    case 'report': {
      const r = e.st;
      if (typeof r.positionMs === 'number' && typeof r.durationMs === 'number') s.msToTrackEnd = Math.max(0, r.durationMs - r.positionMs);
      // The track's own clock is carried only as Spotify reports it: a value that is not a finite number is left out.
      s.positionMs = Number.isFinite(r.positionMs) ? r.positionMs : undefined;
      s.durationMs = Number.isFinite(r.durationMs) ? r.durationMs : undefined;
      const st = s.start;
      if (st && st.phase !== 'linking') {
        // A start is pending: its track (or a relinked URI of this set, MB-499) unpaused is the start heard; anything
        // else is Spotify's state from before the start, never a boundary.
        if (heard(r, st)) succeed(r.trackUri!);
        break;
      }
      if (st) break; // still opening the link: nothing of this start can be reported yet
      if (!live(s)) {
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
        if (r.trackUri !== (s.actual ?? s.uris[s.index])) break;
        s.away = false;
      }
      s.noTrack = !r.trackUri;
      if (!r.trackUri) {
        // RA-27: no track while the queue is live: nothing plays, whatever was said before.
        if (s.playing) { s.playing = false; emit(null); }
        break;
      }
      const asked = s.uris[s.index];
      if (r.trackUri === s.actual || (!s.actual && r.trackUri === asked)) {
        // The current track (or, after a failed start, the asked one starting late): its play state stays fresh.
        s.actual = r.trackUri;
        s.playing = !r.isPaused;
        emit(null);
        break;
      }
      if (s.uris.includes(r.trackUri)) break; // a late report of another track of the set: no boundary
      if (r.trackUri === s.lastOutside) break; // the outside track that already made a boundary
      // Spotify moved past our track by itself, to a track outside the set: a natural boundary (RA-39).
      s.lastOutside = r.trackUri;
      begin(s.index + 1, 'natural');
      break;
    }
  }
  return [s, fx];
}
