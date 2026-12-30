// The Spotify player machine under thousands of short random event orders (#378 track 2, round 7). A small world stands
// in for Spotify: it plays what playUri asks (sometimes another URI of the set, MB-499; sometimes late; sometimes not at
// all), pauses on pause, autoplays outside tracks, and answers, refuses or never answers commands, in any order. After
// every step the invariants below must hold; a failing order prints its seed and its events.
// MB-661: half of the sets are played as a playlist, which goes on by itself, may be an old copy, or may not start.
import { initialState, live, step, type Effect, type MachineEvent, type MachineState } from '../spotifyPlayerMachine';
import type { PlayerState } from '../ports/player';

const HEARD_MS = 8_000;
const SETS = [
  ['s:a1', 's:a2', 's:a3'],
  ['s:b1'],
  ['s:c1', 's:c2', 's:c3', 's:c4'],
];
const OUTSIDE = ['s:x1', 's:x2', 's:x3'];
/** A song of no set has another length, so its clock can be told from ours (MB-831). */
const LONG = 180_000;
const FOREIGN_LONG = 99_000;
const OURS = SETS.flat();
const foreign = (uri: string | null) => uri !== null && !OURS.includes(uri);
const lengthOf = (uri: string | null) => (foreign(uri) ? FOREIGN_LONG : LONG);

/** mulberry32: a small seeded generator, so a failing order replays exactly. */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Pending =
  | { k: 'event'; e: MachineEvent }
  | { k: 'read'; startId: number }
  | { k: 'check'; startId: number }
  | { k: 'late'; uri: string };

let resends = 0;

function runOrder(seed: number, length: number): void {
  const r = rng(seed);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const log: string[] = [];
  const fail = (why: string) => {
    throw new Error(`seed ${seed}: ${why}\n  ${log.slice(-25).join('\n  ')}`);
  };

  let s: MachineState = initialState();
  const world = { current: null as string | null, paused: true, list: null as string[] | null, at: 0 };
  let clock = 0;
  let pending: Pending[] = [];
  const timers = new Set<number>();
  let lastEmit: PlayerState | null = null;
  let ref = 0;
  const plays = new Set<number>();
  const settled = new Map<number, unknown>();
  const blind = new Set<number>();
  let stopped = false; // a stop came and no play since
  let failedSet: string[] | null = null; // the set of the last play that answered false, until the next play
  let currentSet: string[] = [];

  /** MB-1011: the resends of the start that is out (a set's start goes on under a new id by its URI), and whether something played since. */
  const again = new Map<number, number>();
  let playedSince = false;

  const apply = (told: MachineEvent) => {
    const e: MachineEvent = { at: clock, ...told }; // as spotifyPlayer.ts stamps them
    log.push(JSON.stringify(e));
    const wasDisposed = s.disposed;
    const [next, fx] = step(s, e, HEARD_MS);
    s = next;
    let paused = false;
    if (e.type === 'report' && !e.st.isPaused) playedSince = true;
    fx.forEach((f: Effect) => {
      if (wasDisposed && f.kind !== 'settle') fail(`an effect after dispose: ${f.kind}`);
      if (stopped && (f.kind === 'playUri' || f.kind === 'resume' || (f.kind === 'link' && f.startId !== undefined))) fail(`a ${f.kind} after a stop`);
      // MB-498: a stop's second pause never falls on a set that was started since.
      if ((e.type === 'linked' || e.type === 'seen') && e.ref !== undefined && f.kind === 'pause' && (live(s) || s.start)) fail('the second pause of a stop over a new set');
      // MB-890: after the link was opened for a stop or an end, only what was seen to play is paused; or, once for a stop, a link that
      // was up all along and gave no answer (MB-892).
      const deaf = e.type === 'seen' && e.st === null && e.up === true && !blind.has(e.ref);
      if (f.kind === 'pause' && f.ref !== undefined && (e.type === 'linked' || (e.type === 'seen' && !deaf && (!e.st?.trackUri || e.st.isPaused)))) fail('a pause of nothing that was seen to play');
      if (f.kind === 'pause' && deaf && e.type === 'seen') { if (e.ref < 0) fail('a blind pause after the last song'); blind.add(e.ref); }
      if (stopped && f.kind === 'playAt') fail('a playAt after a stop');
      // MB-857: a paused first word after a lost link may come from a Spotify that was closed: it starts no song.
      if (e.type === 'report' && e.first && e.st.isPaused && (f.kind === 'playUri' || f.kind === 'playAt' || f.kind === 'why' || (f.kind === 'link' && f.startId !== undefined))) fail(`a ${f.kind} for a paused first word`);
      if (f.kind === 'playUri' || f.kind === 'playAt') {
        if (e.type !== 'stands') playedSince = false;
        else {
          const n = (again.get(f.startId) ?? 0) + 1;
          again.set(f.startId, n);
          resends += 1;
          if (n > 2) fail('a third resend');
          if (playedSince || !e.st || !e.st.isPaused || e.st.trackUri === s.start?.uri) fail(`a resend over ${JSON.stringify(e.st)}, played since: ${playedSince}`);
        }
      }
      switch (f.kind) {
        case 'link':
          pending.push({ k: 'event', e: { type: 'linked', startId: f.startId, ref: f.ref, ok: r() < 0.9 } });
          break;
        case 'playUri': {
          const roll = r();
          const set = currentSet;
          const relinked = r() < 0.2 ? pick(set) : f.uri;
          world.list = null;
          if (roll < 0.6) { world.current = relinked; world.paused = false; }
          else if (roll < 0.8) pending.push({ k: 'late', uri: relinked });
          const answer = r();
          if (answer < 0.8) pending.push({ k: 'event', e: { type: 'answer', startId: f.startId, ok: true } });
          else if (answer < 0.92) pending.push({ k: 'event', e: { type: 'answer', startId: f.startId, ok: false } });
          // else: the command never answers
          break;
        }
        case 'playAt': {
          if (f.index < 0 || f.index >= s.uris.length) fail(`a place outside the set: ${f.index}`);
          const roll = r();
          if (roll < 0.7) {
            world.list = roll < 0.1 ? ['s:old1', 's:old2', 's:old3', 's:old4', 's:old5'] : s.uris.slice(); // an old copy, sometimes
            world.at = f.index; world.current = world.list[f.index] ?? null; world.paused = false;
          }
          const answer = r();
          if (answer < 0.9) pending.push({ k: 'event', e: { type: 'answer', startId: f.startId, ok: answer < 0.8 } });
          break;
        }
        case 'pause':
          world.paused = true;
          paused = true;
          if (f.ref !== undefined) pending.push({ k: 'event', e: { type: 'answer', ref: f.ref, ok: r() < 0.9 } });
          break;
        case 'resume':
          if (world.current) world.paused = false;
          pending.push({ k: 'event', e: { type: 'answer', ref: f.ref, ok: r() < 0.9 } });
          break;
        case 'timer':
          timers.add(f.startId);
          pending.push({ k: 'event', e: { type: 'timeout', startId: f.startId } });
          break;
        case 'clearTimer':
          timers.delete(f.startId);
          pending = pending.filter((p) => !(p.k === 'event' && p.e.type === 'timeout' && p.e.startId === f.startId));
          break;
        case 'read':
          pending.push({ k: 'read', startId: f.startId });
          break;
        case 'check':
          pending.push({ k: 'check', startId: f.startId });
          break;
        case 'see':
          pending.push({ k: 'event', e: { type: 'seen', ref: f.ref, st: r() < 0.9 ? { trackUri: world.current, isPaused: world.paused } : null, up: r() < 0.5 } });
          break;
        case 'playsOn':
          if (live(s) || s.start) fail('a set plays, and the end of the one before is said not to have paused');
          break;
        case 'why':
          pending.push({ k: 'event', e: { type: 'why', id: f.id, held: r() < 0.3 } });
          break;
        case 'emit':
          lastEmit = f.state;
          if ((f.state.positionMs ?? 0) > (f.state.durationMs ?? Infinity)) fail(`a place past the song's end: ${JSON.stringify(f.state)}`);
          // The clock on the screen is our song's: another song's only when that song is taken for ours (relinking).
          if (f.state.index >= 0 && f.state.index < f.state.count && f.state.durationMs === FOREIGN_LONG && s.actual && !foreign(s.actual)) {
            fail(`the clock of a song that is not the set's: ${JSON.stringify(f.state)}`);
          }
          break;
        case 'settle':
          if (settled.has(f.ref)) fail(`ref ${f.ref} settled twice`);
          settled.set(f.ref, f.value);
          if (plays.has(f.ref)) {
            if (f.value === true && !lastEmit?.playing) fail(`play() true while the last state said ${JSON.stringify(lastEmit)}`);
            if (f.value === false && f.ref === ref && !wasDisposed) { failedSet = currentSet; movedOn = false; pausedOnce = false; }
          }
          break;
      }
    });
    if (e.type === 'timeout') timers.delete(e.startId);

    // Invariants after every step.
    if (timers.size > 1) fail(`${timers.size} start waits at once`);
    if (s.start?.phase === 'sent' && !timers.has(s.start.id)) fail('a sent start with no wait');
    if (s.start?.phase === 'reading' && !pending.some((p) => p.k === 'read' && p.startId === s.start!.id)) fail('a start waiting on no read');
    if (!s.disposed && lastEmit?.playing && !s.playing && !s.start) {
      fail(`the screen says playing, nothing plays, no start is out: ${JSON.stringify(lastEmit)}`);
    }
    // A set never plays under a failed set: the first report after a failed play of one of its tracks playing (with no
    // other track reported in between and no set live) is paused at once.
    if (e.type === 'report' && failedSet && !s.disposed && !live(s) && !s.start && e.st.trackUri) {
      if (!failedSet.includes(e.st.trackUri)) movedOn = true;
      else if (!e.st.isPaused && !movedOn && !pausedOnce) {
        if (!paused) fail(`a track of the failed set plays with no set live: ${e.st.trackUri}`);
        pausedOnce = true;
      }
    }
  };
  let movedOn = false;
  let pausedOnce = false;

  const user = () => {
    const roll = r();
    ref += 1;
    if (roll < 0.25) {
      currentSet = pick(SETS);
      plays.add(ref);
      stopped = false;
      failedSet = null;
      apply({ type: 'play', uris: currentSet, ref, context: r() < 0.5 ? 'ctx' : null });
    } else if (roll < 0.45) apply({ type: 'next', ref });
    else if (roll < 0.55) apply({ type: 'previous', ref });
    else if (roll < 0.68) apply({ type: 'pause', ref });
    else if (roll < 0.8) apply({ type: 'resume', ref });
    else if (roll < 0.83) {
      const here = s.start ? s.start.i : s.index;
      const kept = s.uris.slice(0, here + 1);
      apply({ type: 'tail', from: Math.floor(r() * 5), uris: pick(SETS), ref });
      if (here >= 0 && JSON.stringify(s.uris.slice(0, here + 1)) !== JSON.stringify(kept)) fail('a tail replaced a song already reached');
      if (s.uris.length) currentSet = s.uris;
    } else if (roll < 0.95) { stopped = true; apply({ type: 'stop', ref }); }
    else apply({ type: 'dispose' });
  };
  const deliver = () => {
    if (!pending.length) return;
    const i = Math.floor(r() * pending.length);
    const [p] = pending.splice(i, 1);
    if (p.k === 'event') apply(p.e);
    else if (p.k === 'check') apply({ type: 'stands', startId: p.startId, st: r() < 0.9 ? { trackUri: world.current, isPaused: world.paused } : null });
    else if (p.k === 'read') apply({ type: 'read', startId: p.startId, st: r() < 0.9 ? { trackUri: world.current, isPaused: world.paused, positionMs: 0, durationMs: lengthOf(world.current) } : null });
    else { world.current = p.uri; world.paused = false; }
  };
  const report = () => {
    clock += Math.floor(r() * 40_000);
    const first = clock % 5 === 0;
    if (first && clock % 2 === 0) { world.paused = true; if (clock % 3 === 0) world.current = pick([...OUTSIDE, ...OURS]); } // it was closed, and opened again with some song
    apply({ type: 'report', at: clock, first, st: { trackUri: world.current, isPaused: world.paused, positionMs: r() < 0.2 ? lengthOf(world.current) : 0, durationMs: lengthOf(world.current) } });
  };

  for (let n = 0; n < length; n++) {
    const roll = r();
    if (roll < 0.3) user();
    else if (roll < 0.65) deliver();
    else if (roll < 0.9) report();
    else if (world.list && world.at < world.list.length - 1 && r() < 0.7) { world.at += 1; world.current = world.list[world.at]; world.paused = false; }
    else { world.list = null; world.current = pick(OUTSIDE); world.paused = false; }
  }
  // Drain: everything Spotify will ever answer is answered, every wait runs out. Every play() then has its answer.
  for (let guard = 0; pending.length && guard < 500; guard++) deliver();
  plays.forEach((p) => { if (!settled.has(p) && !s.disposed) fail(`play ref ${p} never answered`); });
}

// A fixed seed list: the same orders on every run, so a failure is reproducible from the printed seed.
const SEEDS = Array.from({ length: 60 }, (_, i) => 1_000 + i * 7_919);

describe('the Spotify player machine under random event orders', () => {
  it('resends happen in these orders', () => { // or the invariants of a resend would hold for nothing
    resends = 0;
    for (let k = 0; k < 100; k++) runOrder(SEEDS[0] * 1_000 + k, 40);
    expect(resends).toBeGreaterThan(0);
  });

  it.each(SEEDS)('seed %i: 100 orders of 40 steps keep every invariant', (seed) => {
    for (let k = 0; k < 100; k++) runOrder(seed * 1_000 + k, 40);
  });
});
