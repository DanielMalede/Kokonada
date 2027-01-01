// MB-661, MB-662: a set in a pocket. The Spotify here is a world of its own: it plays its own copy of the playlist, goes on
// from song to song by its own clock whether anybody listens or not, plays a radio song after the last one (or stands still
// with Autoplay off), and drops its link. The app can be deaf (frozen): nothing is told to it then. A test passes when the
// set and Spotify agree about the song, and when Spotify was not asked for songs it went on to by itself.
import { spotifyPlayer, START_HEARD_MS, type RemoteLike, type RemoteState } from '../spotifyPlayer';
import { CONTEXT_HEARD_MS } from '../spotifyPlayerMachine';

const LONG = 180_000;
/** The phone listens this long after a link ended before it says whether music sounds. */
const SETTLE_MS = 2_000;
const track = (n: string) => `spotify:track:${n}`;
const SET = ['a', 'b', 'c', 'd'].map(track);
const RADIO = track('radio');
const LIST = 'spotify:playlist:kokonadaSession';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

class World implements RemoteLike {
  /** What the server wrote into the playlist, and the copy of it Spotify plays from. */
  written: string[] = SET;
  copy: string[] | null = null;
  stale: string[] | null = null;
  autoplay = true;
  /** Spotify reports this URI for that one. */
  relinked: Record<string, string> = {};
  phone: RemoteLike['phone'] = {
    watch: (on) => { this.heard = null; this.watching = on; this.hear(); }, pauseCause: async () => null,
    onSound: (cb) => { this.ears.add(cb); return () => { this.ears.delete(cb); }; },
    sounding: async () => (this.mute ? null : !this.paused),
    soundAfter: () => new Promise((r) => setTimeout(() => r(this.mute ? null : !this.paused), SETTLE_MS)),
  };
  /** The phone cannot tell its sound. */
  mute = false;
  private watching = false;
  private heard: boolean | null = null;
  private ears = new Set<(on: boolean) => void>();
  private hear() { if (this.watching && !this.mute && this.heard !== !this.paused) { this.heard = !this.paused; this.ears.forEach((e) => e(!this.paused)); } }
  refusesPlaylist = false;
  ignoresPlaylist = false;
  linked = false;
  deaf = false;
  alive = true;
  shuffle = true;
  repeat = 2;
  asked: string[] = [];
  connects = 0;
  uri: string | null = null;
  paused = true;
  private pos = 0;
  private since = 0;
  private place = -1;
  private end: ReturnType<typeof setTimeout> | null = null;
  private states = new Set<(s: RemoteState) => void>();
  private drops = new Set<() => void>();

  private at() { return this.paused ? this.pos : this.pos + Date.now() - this.since; }
  private snap(): RemoteState { return { trackUri: this.uri && (this.relinked[this.uri] ?? this.uri), isPaused: this.paused, positionMs: this.at(), durationMs: LONG }; }
  tell() { if (!this.deaf && this.linked) { const s = this.snap(); this.states.forEach((cb) => cb(s)); } }
  private set(uri: string | null, pos: number, paused: boolean) {
    if (this.end) clearTimeout(this.end);
    this.uri = uri; this.pos = pos; this.since = Date.now(); this.paused = paused;
    this.end = paused ? null : setTimeout(() => this.over(), LONG - pos);
    this.hear();
    this.tell();
  }
  /** The song ran out: Spotify's own next step, asked by nobody. */
  private over() {
    const next = this.copy ? this.copy[this.place + 1] : undefined;
    if (next) { this.place += 1; this.set(next, 0, false); return; }
    this.copy = null;
    if (this.autoplay) this.set(RADIO, 0, false); else this.set(this.uri, LONG, true);
  }
  /** The person, in Spotify itself. */
  choose(uri: string, paused = false) { this.copy = null; this.set(uri, 0, paused); }
  goTo(place: number) { this.place = place; this.set(this.copy![place], 0, false); }
  hold() { this.set(this.uri, this.at(), true); }
  drop() { this.linked = false; if (!this.deaf) this.drops.forEach((cb) => cb()); }

  async isConnected() { return this.linked; }
  async connect() { this.connects += 1; if (!this.alive) throw new Error('no answer'); this.linked = true; }
  private need() { if (!this.linked) throw new Error('not connected'); }
  async playUri(uri: string) { this.asked.push(uri); this.need(); this.copy = null; this.set(uri, 0, false); }
  async playAt(context: string, index: number) {
    this.asked.push(`${context}#${index}`);
    this.need();
    if (this.refusesPlaylist) throw new Error('refused');
    if (this.ignoresPlaylist) return;
    this.shuffle = false; this.repeat = 0;
    this.copy = (this.stale ?? this.written).slice();
    this.goTo(index);
  }
  async pause() { this.need(); this.hold(); }
  async resume() { this.need(); this.set(this.uri, this.at(), false); }
  async getPlayerState() { if (!this.linked) throw new Error('not connected'); return this.snap(); }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  onDropped(cb: () => void) { this.drops.add(cb); return () => { this.drops.delete(cb); }; }
  listeners() { return this.states.size + this.drops.size; }
}

type Step = [index: number, playing: boolean, cause: string | null];
async function start(o: { w?: World; context?: string | null; on?: boolean; uris?: string[] } = {}) {
  const w = o.w ?? new World();
  const lines: string[] = [];
  const p = spotifyPlayer(w, { asPlaylist: () => o.on ?? true, trace: (l) => lines.push(l) });
  const seen: Step[] = [];
  p.subscribe((s, cause) => { const last = seen[seen.length - 1]; if (cause || !last || last[0] !== s.index || last[1] !== s.playing) seen.push([s.index, s.playing, cause]); });
  const answer = p.play(o.uris ?? SET, { contextUri: o.context === undefined ? LIST : o.context });
  await pass(0);
  return { w, p, seen, lines, answer, moves: () => seen.filter(([, , c]) => c !== null) };
}
const last = (seen: Step[]) => seen[seen.length - 1];

describe('a set played as its playlist (MB-661)', () => {
  it('is started once by its place, and three songs end and go on with nothing more asked of Spotify', async () => {
    const { w, answer, moves } = await start();
    expect(await answer).toBe(true);
    for (let i = 0; i < 3; i++) await pass(LONG);
    expect(moves()).toEqual([[1, true, 'natural'], [2, true, 'natural'], [3, true, 'natural']]);
    expect(w.uri).toBe(SET[3]);
    expect(w.asked).toEqual([`${LIST}#0`]);
  });

  it('after the last song, the radio song Spotify adds is paused and the set is over', async () => {
    const { w, seen } = await start();
    await pass(4 * LONG);
    expect(last(seen)).toEqual([4, false, 'natural']);
    expect([w.uri, w.paused]).toEqual([RADIO, true]);
    expect(w.asked).toHaveLength(1);
  });

  it('with Autoplay off, the last song standing at its end is the end of the set', async () => {
    const w = new World();
    w.autoplay = false;
    const { seen } = await start({ w });
    await pass(4 * LONG);
    expect(last(seen)).toEqual([4, false, 'natural']);
  });

  it('the app sleeps through three songs: Spotify went on, and one look tells the real place once', async () => {
    const { w, p, moves } = await start();
    w.deaf = true;
    await pass(3 * LONG + 5_000);
    expect(moves()).toEqual([]);
    w.deaf = false;
    await p.look!();
    await p.look!();
    expect(moves()).toEqual([[3, true, 'natural']]);
    expect(w.asked).toEqual([`${LIST}#0`]);
  });

  it('back when the set has been over for long: no song of the set starts again, and what plays by now is left alone', async () => {
    const { w, p, seen } = await start();
    w.deaf = true;
    await pass(4 * LONG + 20 * 60_000);
    w.deaf = false;
    await p.look!();
    await pass(0);
    expect(last(seen)).toEqual([4, false, 'natural']);
    // RA-B21: so late, Spotify's radio cannot be told from the person's own choice, so the app does not stop it.
    expect([w.uri, w.paused]).toEqual([RADIO, false]);
    expect(w.asked).toHaveLength(1);
  });

  it('back to the last song standing at its end (Autoplay off): the set is over', async () => {
    const w = new World();
    w.autoplay = false;
    const { p, seen } = await start({ w });
    w.deaf = true;
    await pass(4 * LONG + 20 * 60_000);
    w.deaf = false;
    await p.look!();
    expect(last(seen)).toEqual([4, false, 'natural']);
  });

  it('the link dropped while the app slept: the look opens it again and reads the place', async () => {
    const { w, p, moves } = await start();
    w.deaf = true;
    w.drop();
    await pass(LONG + 1_000);
    w.deaf = false;
    const before = w.connects;
    await p.look!();
    expect(w.connects).toBe(before + 1);
    expect(moves()).toEqual([[1, true, 'natural']]);
  });

  it('the link drops with the app awake: it is opened again by itself; when two tries fail, opening the app looks again', async () => {
    const { w, p, moves } = await start();
    w.drop();
    await pass(SETTLE_MS);
    expect(w.linked).toBe(true);
    w.alive = false;
    w.drop();
    await pass(60_000);
    expect([w.linked, w.connects]).toEqual([false, 4]);
    w.alive = true;
    await p.look!();
    expect(w.linked).toBe(true);
    await pass(LONG);
    expect(moves()[0]).toEqual([1, true, 'natural']);
    expect(w.asked).toHaveLength(1);
  });

  it('a dropped link opens nothing once the set was stopped', async () => {
    const { w, p } = await start();
    w.drop();
    await p.stop();
    const before = w.connects;
    await pass(10 * SETTLE_MS);
    expect(w.connects).toBe(before);
  });

  it('next and previous ask for the place in the playlist, and the playlist goes on from there', async () => {
    const { w, p, moves } = await start();
    await p.next(); await p.next(); await p.previous();
    expect(w.asked).toEqual([0, 1, 2, 1].map((i) => `${LIST}#${i}`));
    await pass(LONG);
    expect(moves()).toEqual([[1, true, 'skip'], [2, true, 'skip'], [1, true, 'previous'], [2, true, 'natural']]);
  });

  it('a late report of the song just skipped does not take the set back', async () => {
    const { w, p, seen } = await start();
    await p.next();
    const now = w.uri;
    w.uri = SET[0]; w.tell(); w.uri = now; w.tell();
    expect(last(seen)).toEqual([1, true, 'skip']);
  });

  it('the person goes back a song in Spotify itself: the set follows', async () => {
    const { w, seen } = await start();
    await pass(LONG + 10_000);
    w.goTo(0);
    expect(last(seen)).toEqual([0, true, 'previous']);
    expect(w.asked).toHaveLength(1);
  });

  it('an unknown URI right after our song is the next song relinked: nothing is started over it', async () => {
    const w = new World();
    w.relinked = { [SET[1]]: track('other') };
    const { moves } = await start({ w });
    await pass(2 * LONG);
    expect(moves()).toEqual([[1, true, 'natural'], [2, true, 'natural']]);
    expect(w.asked).toHaveLength(1);
  });

  it('something else the person paused in Spotify is not started over; "continue" starts our song again', async () => {
    const { w, p, seen } = await start();
    await pass(30_000);
    w.choose(track('podcast'), true);
    await pass(1_000);
    expect(last(seen)).toEqual([0, false, null]);
    expect(w.asked).toHaveLength(1);
    await p.resume();
    expect([w.uri, w.paused, w.asked[1]]).toEqual([SET[0], false, `${LIST}#0`]);
  });

  it('a new set takes the place of the old one: no song of the old one is heard again', async () => {
    const { w, p, moves } = await start();
    const next = ['x', 'y'].map(track);
    w.written = next;
    expect(await p.play(next, { contextUri: LIST })).toBe(true);
    expect(w.uri).toBe(next[0]);
    await pass(LONG);
    expect(w.uri).toBe(next[1]);
    expect(moves()).toEqual([[1, true, 'natural']]);
  });

  it('shuffle and repeat are off once it plays', async () => {
    const { w } = await start();
    expect([w.shuffle, w.repeat]).toEqual([false, 0]);
  });

  it('the lines for the lab name the mode and the place, and no song', async () => {
    const { lines } = await start();
    await pass(LONG);
    expect(lines[lines.length - 1]).toBe('player mode=playlist index=1 count=4 playing=true');
    expect(lines.join()).not.toMatch(/spotify:/);
  });

  it('a disposed player leaves no listener and opens no link', async () => {
    const { w, p } = await start();
    w.drop();
    p.dispose!();
    const before = w.connects;
    await pass(10 * SETTLE_MS);
    expect([w.listeners(), w.connects]).toEqual([0, before]);
  });
});

describe('song by song, when the playlist cannot be used', () => {
  const single = async (r: Awaited<ReturnType<typeof start>>, asked: string[]) => {
    expect(await r.answer).toBe(true);
    await pass(LONG);
    expect(r.w.asked).toEqual([...asked, SET[0], SET[1]]);
    expect(r.moves()).toEqual([[1, true, 'natural']]);
    expect(r.lines[r.lines.length - 1]).toMatch(/mode=single index=1/);
  };
  it('no playlist was attached', async () => { await single(await start({ context: null }), []); });
  it('the switch is off', async () => { await single(await start({ on: false }), []); });
  it('the attached address is not a playlist', async () => { await single(await start({ context: 'spotify:album:x' }), []); });
  it('Spotify refuses the playlist', async () => {
    const w = new World(); w.refusesPlaylist = true;
    await single(await start({ w }), [`${LIST}#0`]);
  });
  it('Spotify takes it and stays silent: our first song starts within the wait', async () => {
    const w = new World(); w.ignoresPlaylist = true;
    const r = await start({ w });
    await pass(CONTEXT_HEARD_MS);
    expect([w.uri, w.paused]).toEqual([SET[0], false]);
    await single(r, [`${LIST}#0`]);
  });
  it('Spotify plays its old copy: the old song is replaced by ours', async () => {
    const w = new World(); w.stale = [track('old1'), track('old2')];
    const r = await start({ w });
    await pass(CONTEXT_HEARD_MS);
    expect(w.uri).toBe(SET[0]);
    await single(r, [`${LIST}#0`]);
  });
  it('a first song Spotify always gives another URI for is accepted, not failed', async () => {
    const w = new World(); w.relinked = { [SET[0]]: track('other') };
    const r = await start({ w });
    await pass(CONTEXT_HEARD_MS);
    expect(await r.answer).toBe(true);
    expect(last(r.seen)).toEqual([0, true, null]);
  });
  it('a set with a track the playlist cannot hold keeps its own order', async () => {
    const r = await start({ uris: [SET[0], 'spotify:local:mine', SET[2]] });
    expect(r.w.asked).toEqual([SET[0]]);
  });
  it('nothing starts at all: the play answers false', async () => {
    const w = new World(); w.ignoresPlaylist = true;
    w.playUri = async () => undefined;
    const r = await start({ w });
    await pass(CONTEXT_HEARD_MS + START_HEARD_MS);
    expect(await r.answer).toBe(false);
  });
});

describe('a song that stands at its end is over, and a pause is a pause (MB-662)', () => {
  const quiet = () => { const w = new World(); w.autoplay = false; return w; };
  it('Autoplay off, song by song: the next songs come, to the end of the set', async () => {
    const { w, moves } = await start({ w: quiet(), context: null });
    await pass(4 * LONG);
    expect(moves().map(([i, , c]) => [i, c])).toEqual([[1, 'natural'], [2, 'natural'], [3, 'natural'], [4, 'natural']]);
    expect(w.asked).toEqual(SET);
  });
  it('a player that goes back to the start when a song ends tells the same', async () => {
    const { w, moves } = await start({ w: quiet(), context: null });
    await pass(LONG - 1);
    w.paused = true; (w as unknown as { pos: number }).pos = 0; w.tell();
    await pass(0);
    expect(moves()).toEqual([[1, true, 'natural']]);
  });
  it.each([null, LIST])('a pause from outside in the middle of a song stays one (playlist: %s)', async (context) => {
    const { w, seen, moves } = await start({ w: quiet(), context });
    await pass(LONG / 2);
    w.hold();
    await pass(1_000);
    expect(last(seen)).toEqual([0, false, null]);
    expect(moves()).toEqual([]);
    expect(w.asked).toHaveLength(1);
  });
  it('the person\'s own pause in the last second is a pause', async () => {
    const { w, p, seen, moves } = await start({ w: quiet(), context: null });
    await pass(LONG - 500);
    await p.pause();
    expect(last(seen)).toEqual([0, false, null]);
    expect(moves()).toEqual([]);
    expect(w.asked).toHaveLength(1);
  });
  it('an end told long after, when the app comes back, starts no music by itself', async () => {
    const { w, p, seen } = await start({ w: quiet(), context: null });
    w.deaf = true;
    await pass(LONG + 10 * 60_000);
    w.deaf = false;
    await p.look!();
    expect(last(seen)).toEqual([0, false, null]);
    expect(w.asked).toHaveLength(1);
  });
});

describe('opening the app hours later (MB-757)', () => {
  // The proposed test of the resilience review, RA-B20.
  it.each([null, LIST])('another song the person paused while the app slept: opening the app starts nothing (playlist: %s)', async (context) => {
    const { w, p, seen } = await start({ context });
    w.deaf = true;
    await pass(LONG + 5_000);
    w.choose(RADIO, true); // paused from the headphones
    await pass(10 * 60_000);
    w.deaf = false;
    await p.look!();
    await pass(0);
    expect(last(seen)).toEqual([0, false, null]);
    expect([w.uri, w.paused]).toEqual([RADIO, true]);
    expect(w.asked).toHaveLength(1);
    await p.resume(); // "continue" is the person's word: our song starts again
    expect([w.uri, w.paused]).toEqual([SET[0], false]);
  });
  it.each([null, LIST])('RA-B21: a podcast chosen after the set was over plays on, also when the set is closed (playlist: %s)', async (context) => {
    const { w, p, seen } = await start({ context });
    w.deaf = true;
    await pass(4 * LONG + 60_000);
    w.choose(track('podcast'));
    await pass(1_000);
    w.deaf = false;
    await p.look!();
    await pass(0);
    expect(last(seen)).toEqual([4, false, 'natural']);
    await p.stop();
    expect([w.uri, w.paused]).toEqual([track('podcast'), false]);
    expect(w.asked).toHaveLength(1);
  });
  it('the next set is stopped as ever', async () => {
    const { w, p } = await start({ context: null });
    w.deaf = true;
    await pass(4 * LONG + 60_000);
    w.deaf = false;
    await p.look!();
    await p.play(SET);
    await p.stop();
    expect([w.uri, w.paused]).toEqual([SET[0], true]);
  });
  it('song by song, back while the set would still play: it goes on with its next song', async () => {
    const { w, p } = await start({ context: null });
    w.deaf = true;
    await pass(LONG + 70_000);
    w.deaf = false;
    await p.look!();
    await pass(0);
    expect(w.uri).toBe(SET[1]);
  });
});

describe('the person\'s own song, started in Spotify while our song is paused (MB-785)', () => {
  const MINE = track('mine');
  /** Our set, paused here (or from outside), and then the person's own song. */
  const chosen = async (context: string | null, by: 'us' | 'outside' = 'us') => {
    const r = await start({ context });
    await pass(30_000);
    if (by === 'us') await r.p.pause(); else r.w.hold();
    await pass(60_000);
    r.w.choose(MINE);
    await pass(0);
    return r;
  };
  it.each([[null, 'us'], [LIST, 'us'], [null, 'outside'], [LIST, 'outside']] as const)('is not started over, and ending the set does not stop it (playlist: %s, paused by: %s)', async (context, by) => {
    const { w, p, seen, moves } = await chosen(context, by);
    expect([w.uri, w.paused, w.asked.length]).toEqual([MINE, false, 1]);
    expect([last(seen), moves()]).toEqual([[0, false, null], []]);
    await pass(10_000);
    expect(await p.playsNow!()).toBe(false);
    await p.stop();
    await p.stop();
    expect([w.uri, w.paused, w.asked.length]).toEqual([MINE, false, 1]);
  });
  it.each([null, LIST])('also when our song was paused in its last second (playlist: %s)', async (context) => {
    const { w, p } = await start({ context });
    await pass(LONG - 500);
    await p.pause();
    w.choose(MINE);
    await pass(0);
    await p.stop();
    expect([w.uri, w.paused, w.asked.length]).toEqual([MINE, false, 1]);
  });
  it.each([null, LIST])('chosen but not played yet: nothing starts, and once it plays it is left alone (playlist: %s)', async (context) => {
    const { w, p } = await start({ context });
    await pass(30_000);
    await p.pause();
    w.choose(MINE, true);
    w.choose(MINE);
    await pass(0);
    p.dispose!();
    expect([w.uri, w.paused, w.asked.length]).toEqual([MINE, false, 1]);
  });
  it.each([null, LIST])('"continue" starts our song again, and then a stop is a stop (playlist: %s)', async (context) => {
    const { w, p, seen } = await chosen(context);
    await p.resume();
    expect([w.uri, w.paused, last(seen)]).toEqual([SET[0], false, [0, true, null]]);
    await p.stop();
    expect([w.uri, w.paused]).toEqual([SET[0], true]);
  });
  it.each([null, LIST])('back to our own song in Spotify: the set goes on, and a stop pauses it (playlist: %s)', async (context) => {
    const { w, p, seen } = await chosen(context);
    w.choose(SET[0]);
    expect(last(seen)).toEqual([0, true, null]);
    await p.stop();
    expect([w.uri, w.paused]).toEqual([SET[0], true]);
  });
  it.each([null, LIST])('started while the app slept: "continue" starts our song, not theirs (playlist: %s)', async (context) => {
    const { w, p, seen } = await start({ context });
    await pass(30_000);
    await p.pause();
    w.deaf = true;
    w.choose(MINE);
    await pass(60_000);
    w.hold();
    w.deaf = false;
    await p.resume();
    expect([w.uri, w.paused, last(seen)]).toEqual([SET[0], false, [0, true, null]]);
  });
});

describe('new songs that come while the person\'s own song plays (MB-760, MB-785)', () => {
  it.each([null, LIST])('start nothing; "continue" starts our song, and the new ones follow it (playlist: %s)', async (context) => {
    const { w, p } = await start({ context });
    await pass(30_000);
    await p.pause();
    w.choose(track('mine'));
    expect(await p.replaceTail!(1, [track('n1'), track('n2')])).toBe(1);
    await pass(1_000);
    expect([w.uri, w.paused, w.asked.length]).toEqual([track('mine'), false, 1]);
    await p.resume();
    expect([w.uri, w.paused]).toEqual([SET[0], false]);
    await pass(LONG);
    await pass(CONTEXT_HEARD_MS);
    expect(w.uri).toBe(track('n1'));
  });
});

describe('the music stopped in the last second of a song (RA-B23, MB-759)', () => {
  const stopped = async (cause: 'call' | 'ear' | 'app' | null) => {
    const w = new World();
    w.phone = { watch: () => undefined, sounding: async () => null, soundAfter: async () => null, onSound: () => () => undefined, pauseCause: async () => cause };
    const r = await start({ w, context: null });
    await pass(LONG - 500);
    w.hold();
    await pass(0);
    return r;
  };
  it.each(['call', 'ear'] as const)('by %s: a pause, and no song starts into it', async (cause) => {
    const { w, seen } = await stopped(cause);
    expect(last(seen)).toEqual([0, false, null]);
    expect(w.asked).toEqual([SET[0]]);
  });
  it.each(['app', null] as const)('by nothing the phone can name (%s): the song\'s end, and the next one starts', async (cause) => {
    const { w } = await stopped(cause);
    expect(w.asked).toEqual([SET[0], SET[1]]);
  });
  it('a phone that cannot answer does not hold the set', async () => {
    const w = new World();
    w.autoplay = false;
    w.phone = { watch: () => undefined, sounding: async () => null, soundAfter: async () => null, onSound: () => () => undefined, pauseCause: async () => { throw new Error('no module'); } };
    await start({ w, context: null });
    await pass(LONG);
    expect(w.uri).toBe(SET[1]);
  });
});

describe('the songs after the current one are replaced while the set plays', () => {
  const NEW = ['n1', 'n2', 'n3'].map(track);
  it.each([null, LIST])('the next songs are the new ones (playlist: %s)', async (context) => {
    const { w, p } = await start({ context });
    w.written = [...SET.slice(0, 2), ...NEW];
    if (w.copy) w.copy = w.written.slice(); // Spotify took the new list
    expect(await p.replaceTail!(2, NEW)).toBe(2);
    const heard: Array<string | null> = [];
    for (let i = 0; i < 4; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual([SET[1], ...NEW]);
  });
  it('Spotify still plays its old copy: the old song is replaced by the new one at its first moment', async () => {
    const { w, p, seen } = await start();
    w.written = [SET[0], ...NEW];
    await p.replaceTail!(1, NEW);
    await pass(LONG);
    expect(w.uri).toBe(NEW[0]);
    expect(last(seen)).toEqual([1, true, 'natural']);
    expect(w.asked).toEqual([`${LIST}#0`, NEW[0]]);
  });
  it('a tail that comes after the set moved on leaves the songs already reached', async () => {
    const { w, p } = await start({ context: null });
    await p.next(); await p.next();
    expect(await p.replaceTail!(1, NEW)).toBe(3);
    expect(w.uri).toBe(SET[2]);
    await pass(LONG);
    expect(w.uri).toBe(NEW[2]);
  });
  it('the same songs in a new order: Spotify\'s old order is corrected at the boundary, never taken for a jump', async () => {
    const { w, p, moves } = await start();
    w.written = [SET[0], SET[3], SET[2], SET[1]];
    await p.replaceTail!(1, [SET[3], SET[2], SET[1]]);
    await pass(LONG);
    expect(w.uri).toBe(SET[3]);
    await pass(2 * LONG);
    expect(w.uri).toBe(SET[1]);
    expect(moves()).toEqual([[1, true, 'natural'], [2, true, 'natural'], [3, true, 'natural']]);
    expect(w.asked).toEqual([`${LIST}#0`, SET[3], SET[2], SET[1]]); // the playlist is never gone back to: it may be frozen
  });
  it('the new songs are not in the playlist (a heart-rate change): each is played from the phone\'s own list, to the end', async () => {
    const { w, p, moves } = await start();
    await p.replaceTail!(1, NEW);
    const heard: Array<string | null> = [];
    for (let i = 0; i < 3; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual(NEW);
    expect(w.asked).toEqual([`${LIST}#0`, ...NEW]);
    expect(moves().map(([i]) => i)).toEqual([1, 2, 3]);
  });
  it('"next" after a replacement plays the new song at once, with nothing of the old order before it', async () => {
    const { w, p } = await start();
    await p.replaceTail!(1, NEW);
    await p.next();
    expect(w.asked).toEqual([`${LIST}#0`, NEW[0]]);
  });
  it('a song being started is not replaced', async () => {
    const { w, p } = await start({ context: null });
    const next = p.next();
    expect(await p.replaceTail!(1, NEW)).toBe(2);
    await next;
    expect(w.uri).toBe(SET[1]);
    await pass(LONG);
    expect(w.uri).toBe(NEW[1]);
  });
  it.each(['sent', 'heard'] as const)('MB-815: replaced after "next", before the start is %s: Spotify has the old order, so the new next song is not skipped', async (before) => {
    const { w, p, moves } = await start();
    w.deaf = before === 'heard';
    const next = p.next();
    if (before === 'heard') { await pass(0); expect(w.uri).toBe(SET[1]); }
    expect(await p.replaceTail!(2, [NEW[0], SET[2], NEW[1]])).toBe(2); // the old next song is still in the set, one place later
    w.deaf = false;
    w.tell();
    await pass(0);
    await next;
    const heard = [w.uri];
    for (let i = 0; i < 3; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual([SET[1], NEW[0], SET[2], NEW[1]]);
    expect(moves()).toEqual([[1, true, 'skip'], [2, true, 'natural'], [3, true, 'natural'], [4, true, 'natural']]);
    // Not sent yet when the songs changed: the set has no playlist by then, so the song is asked for by its own URI.
    expect(w.asked).toEqual([`${LIST}#0`, before === 'heard' ? `${LIST}#1` : SET[1], NEW[0], SET[2], NEW[1]]);
  });
  /** What the screen is told last, of the song and its clock. */
  const told = (p: Awaited<ReturnType<typeof start>>['p']) => {
    const box: { s: { index: number; playing: boolean; positionMs?: number; msToTrackEnd: number } | null } = { s: null };
    p.subscribe((s) => { box.s = s; });
    return box;
  };
  it.each([null, LIST])('MB-818: new songs in the middle of a song do not turn its clock back (playlist: %s)', async (context) => {
    const { p } = await start({ context });
    const box = told(p);
    await pass(60_000);
    await p.replaceTail!(1, NEW);
    expect(box.s).toMatchObject({ index: 0, playing: true, positionMs: 60_000, msToTrackEnd: LONG - 60_000 });
    await pass(LONG - 60_000);
    expect(box.s).toMatchObject({ index: 1, playing: true, positionMs: 0 });
  });
  it.each([null, LIST])('MB-818: nor does a pause that Spotify answers and does not report; new songs during it leave the clock where it stands (playlist: %s)', async (context) => {
    const { w, p } = await start({ context });
    const box = told(p);
    await pass(60_000);
    w.deaf = true;
    await p.pause();
    expect(box.s).toMatchObject({ playing: false, positionMs: 60_000, msToTrackEnd: LONG - 60_000 });
    await pass(30_000);
    await p.replaceTail!(1, NEW);
    expect(box.s).toMatchObject({ playing: false, positionMs: 60_000 });
    await p.resume();
    expect(box.s).toMatchObject({ playing: true, positionMs: 60_000 });
  });
  it('MB-818: the place of the person\'s own song in Spotify is not told as our song\'s', async () => {
    const { w, p } = await start();
    const box = told(p);
    await pass(60_000);
    w.choose(track('mine'), true);
    expect(box.s).toMatchObject({ index: 0, playing: false, positionMs: 60_000 });
  });
  it('MB-831: new songs while the person\'s own song plays: our paused song keeps its own place', async () => {
    const { w, p } = await start();
    const box = told(p);
    await pass(60_000);
    w.choose(track('mine'), true);
    w.choose(track('mine'));
    await p.replaceTail!(1, NEW);
    expect(box.s).toMatchObject({ index: 0, playing: false, positionMs: 60_000 });
  });
  it.each([true, false])('MB-831: after a "continue" that was only answered, the clock runs on from the pause (the pause was reported: %s)', async (reported) => {
    const { w, p } = await start({ context: null });
    const box = told(p);
    await pass(60_000);
    w.deaf = !reported;
    await p.pause();
    w.deaf = true;
    await pass(30_000);
    await p.resume();
    await pass(10_000);
    await p.replaceTail!(1, NEW);
    expect(box.s).toMatchObject({ playing: true, positionMs: 70_000, msToTrackEnd: LONG - 70_000 });
  });
  it('MB-832: the old next song stands earlier in the new order: the set does not go back to it', async () => {
    const { w, p } = await start(); // the playlist is never rewritten
    await p.replaceTail!(1, [SET[3], SET[2], SET[1]]);
    const heard: Array<string | null> = [];
    for (let i = 0; i < 3; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual([SET[3], SET[2], SET[1]]);
  });
  it('MB-832: a step back in the middle of a song is the person\'s own, also after a change', async () => {
    const { w, p, moves } = await start();
    await pass(LONG + 60_000);
    await p.replaceTail!(2, NEW); // the song that plays is still the playlist's, so Spotify can step back in it
    w.goTo(0);
    await pass(0);
    expect([w.uri, moves().pop()]).toEqual([SET[0], [0, true, 'previous']]);
  });
  it('MB-819: a song that stands in its old place does not make the old order the set\'s again', async () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(track);
    const w = new World();
    w.written = six; // never rewritten: an accepted heart-rate offer
    const { p } = await start({ w, uris: six });
    const tail = ['n1', 'c', 'n3', 'd', 'n5'].map(track);
    await p.replaceTail!(1, tail);
    const heard: Array<string | null> = [];
    for (let i = 0; i < 5; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual(tail);
  });
  it('a place past the set, and a tail for no set, change nothing', async () => {
    const { w, p } = await start({ context: null });
    expect(await p.replaceTail!(9, NEW)).toBeNull();
    await pass(LONG);
    expect(w.uri).toBe(SET[1]);
    await p.stop();
    expect(await p.replaceTail!(0, NEW)).toBeNull();
  });
});

describe('after any change of its songs a set has no playlist: Spotify\'s copy may be frozen (MB-661)', () => {
  const NEW = ['n1', 'n2', 'n3'].map(track);
  /** Every song Spotify plays, from here on, with how long each was on. */
  const listen = (w: World) => {
    const on: Array<[string | null, number]> = [];
    let since = Date.now();
    w.onPlayerStateChanged((s) => {
      const before = on[on.length - 1];
      if (before?.[0] === s.trackUri) return;
      if (before) before[1] = Date.now() - since;
      since = Date.now();
      on.push([s.trackUri, 0]);
    });
    return on;
  };

  it.each([60_000, LONG - 300])('a change %i ms into a song: it plays to its end, the old next song is replaced at its first moment, and no place in the playlist is asked for again', async (at) => {
    const { w, p, moves, lines } = await start();
    const on = listen(w);
    await pass(at);
    await p.replaceTail!(1, NEW);
    expect(lines[lines.length - 1]).toBe('player mode=single index=0 count=4 playing=true');
    for (let i = 0; i < 3; i++) await pass(LONG);
    expect(on.filter(([, ms]) => ms === 0).map(([u]) => u)).toEqual([SET[1], RADIO, RADIO, w.uri]); // none had time to be heard: the old next song, then Spotify's own pick after a song asked for by itself; the last is on now
    expect(w.asked).toEqual([`${LIST}#0`, ...NEW]);
    expect(moves().map(([i]) => i)).toEqual([1, 2, 3]);
  });

  it('the change comes when the app wakes, and Spotify is a minute into the old next song: that song is left to end, under its own name', async () => {
    const { w, p, moves } = await start();
    w.deaf = true;
    await pass(LONG + 60_000);
    w.deaf = false;
    expect(await p.replaceTail!(1, NEW)).toBe(2); // the old next song keeps its place
    expect([w.uri, w.asked.length, moves()]).toEqual([SET[1], 1, [[1, true, 'natural']]]);
    await pass(LONG - 60_000);
    expect([w.uri, w.asked]).toEqual([NEW[1], [`${LIST}#0`, NEW[1]]]);
  });

  it('two changes at the wake: the later one is the set\'s', async () => {
    const { w, p } = await start();
    w.deaf = true;
    await pass(LONG + 60_000);
    w.deaf = false;
    const [first, second] = await Promise.all([p.replaceTail!(1, NEW), p.replaceTail!(1, [track('x'), track('y')])]);
    expect([first, second]).toEqual([null, 2]);
    await pass(LONG);
    expect(w.uri).toBe(track('y'));
  });

  it('the app slept after the change, and Spotify went on to the old next song: it is not on the screen\'s list, so the new one starts at the wake', async () => {
    const { w, p, seen } = await start();
    await p.replaceTail!(1, NEW);
    w.deaf = true;
    await pass(LONG + 90_000);
    w.deaf = false;
    await p.look!();
    await pass(0);
    expect([w.uri, last(seen)]).toEqual([NEW[0], [1, true, 'natural']]);
  });

  it('"next" and "previous" play the songs of the screen by their own addresses', async () => {
    const { w, p } = await start();
    await p.next();
    await p.replaceTail!(2, NEW);
    await p.next(); await p.previous(); await p.previous();
    expect(w.asked.slice(2)).toEqual([NEW[0], SET[1], SET[0]]);
    await pass(LONG);
    expect(w.uri).toBe(SET[1]);
  });

  it('a change that comes before the first song was sent: the set starts by the song\'s own address', async () => {
    const w = new World();
    const p = spotifyPlayer(w, { asPlaylist: () => true });
    const answer = p.play(SET, { contextUri: LIST });
    expect(await p.replaceTail!(1, NEW)).toBe(1);
    expect(await answer).toBe(true);
    expect(w.asked).toEqual([SET[0]]);
  });

  it('the old next song comes under another address (relinked): still not taken for the new one', async () => {
    const w = new World();
    w.relinked = { [SET[1]]: track('other') };
    const { p } = await start({ w });
    await p.replaceTail!(1, NEW);
    await pass(LONG);
    expect(w.uri).toBe(NEW[0]);
  });

  it('the same set again: it is written anew, so it is played as its playlist', async () => {
    const { w, p } = await start();
    await p.replaceTail!(1, NEW);
    await p.stop();
    expect(await p.play(SET, { contextUri: LIST })).toBe(true);
    await pass(2 * LONG);
    expect([w.uri, w.asked]).toEqual([SET[2], [`${LIST}#0`, `${LIST}#0`]]);
  });

  it('the app starts again in the middle: nothing is started or stopped by it, and the next set has its own playlist', async () => {
    const { w, p } = await start();
    await p.replaceTail!(1, NEW);
    p.dispose!();
    await w.resume(); // Android killed the app: nothing was paused
    const again = spotifyPlayer(w, { asPlaylist: () => true });
    await pass(LONG);
    expect([w.uri, w.paused, w.asked]).toEqual([SET[1], false, [`${LIST}#0`]]);
    expect(await again.play(SET, { contextUri: LIST })).toBe(true);
    expect(w.asked).toEqual([`${LIST}#0`, `${LIST}#0`]);
  });

  it.each([true, false])('MB-862: a change that still reads Spotify when another set takes over does not touch that set (stopped first: %s)', async (stopFirst) => {
    const { w, p } = await start();
    w.deaf = true;
    await pass(LONG + 60_000); // asleep: Spotify is in the old next song
    w.deaf = false;
    const read = w.getPlayerState.bind(w);
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    w.getPlayerState = async () => { await held; return read(); };
    const change = p.replaceTail!(1, NEW);
    await pass(0);
    if (stopFirst) await p.stop();
    const next = ['x', 'y', 'z', 'q'].map(track);
    w.written = next;
    expect(await p.play(next, { contextUri: LIST })).toBe(true);
    release();
    expect(await change).toBeNull();
    const heard = [w.uri];
    for (let i = 0; i < 3; i++) { await pass(LONG); heard.push(w.uri); }
    expect(heard).toEqual(next);
  });

  it.each([[true, 0], [false, 3]])('D-28: the link is lost and the app\'s tries are used up: a change of songs opens it only when the phone sounds (cannot tell: %s)', async (mute, connects) => {
    const world = new World();
    world.mute = mute;
    const { w, p } = await start({ w: world });
    const before = w.connects;
    w.alive = false;
    w.drop();
    await pass(LONG + 1_000);
    w.alive = true;
    expect(await p.replaceTail!(1, NEW)).not.toBeNull();
    expect(w.connects - before).toBe(connects);
  });

  it('the link drops while the playlist\'s song plays on after a change: it is opened again, so the old next song is not left on', async () => {
    const { w, p } = await start();
    await p.replaceTail!(1, NEW);
    w.drop();
    await pass(SETTLE_MS);
    expect(w.linked).toBe(true);
    await pass(LONG);
    expect(w.uri).toBe(NEW[0]);
  });
});
