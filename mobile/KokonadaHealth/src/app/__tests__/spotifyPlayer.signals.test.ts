// MB-596, MB-597, Premium: what the player adapter may claim about where the music went, over a phone and a Spotify that
// each hold their own state. A claim needs both: Spotify's word alone, or a quiet phone alone, proves nothing.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';
import { ELSEWHERE_QUIET_MS, ELSEWHERE_READ_MS } from '../soundPlace';
import type { PlayerSound } from '../ports/player';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
/** How long the phone listens after a link ended before it answers (SignalsModule.SETTLE_MS). */
const SETTLE_MS = 2_000;
/** The phone's own clock. JS timers can be stopped without it, as they are with the screen off. */
let phoneTimer: typeof setTimeout;
beforeEach(() => { phoneTimer = setTimeout; });
afterEach(() => { jest.restoreAllMocks(); });

/** Spotify and the phone's speaker: Spotify plays on this phone or on another device, may stall, and may be closed. */
class World implements RemoteLike {
  uri: string | null = null;
  paused = true;
  device: 'here' | 'other' = 'here';
  stalled = false;
  alive = true;
  premium: boolean | null = true;
  /** Another app's sound on this phone. */
  otherApp = false;
  /** What the phone knows of a pause just now. */
  cause: 'call' | 'ear' | null = null;
  watching = false;
  canMove = true;
  played: string[] = [];
  private pos = 0;
  private at = Date.now();
  private last: boolean | null = null;
  private states = new Set<(s: RemoteState) => void>();
  /** Spotify's process is gone and the phone does not know it yet: its player still counts. */
  private ghost = false;
  private known = false;
  private drops = new Set<() => void>();
  /** Whether App Remote's link is up, and how often it was asked for. */
  linked = true;
  connects = 0;
  /** Spotify runs and does not take the link. */
  refuses = false;
  private ears = new Set<(on: boolean) => void>();
  /** The phone knows nothing of its sound (no module). */
  deaf = false;

  private players() { return Number((this.alive && !this.paused && this.device === 'here' && !this.stalled) || this.ghost) + Number(this.otherApp); }
  private here() { return this.players() > 0; }
  private clock() { const t = Date.now(); if (!this.paused && !this.stalled) this.pos += t - this.at; this.at = t; return this.pos; }
  /** Every change goes through here: the clock is settled before it, the phone's sound is told after it. */
  now(change: () => void) { this.clock(); change(); const on = this.here(); if (on) this.known = true; if (this.watching && on !== this.last) { this.last = on; this.ears.forEach((e) => e(on)); } }
  private report() { if (this.linked) this.states.forEach((cb) => cb({ trackUri: this.uri, isPaused: this.paused, positionMs: this.clock(), durationMs: 180_000 })); }

  async isConnected() { return this.linked; }
  /** Opening the link starts a closed Spotify, which then holds its last song, paused, and tells it. */
  async connect() {
    this.connects += 1;
    if (this.refuses) throw new Error('refused');
    this.alive = true; this.linked = true;
    this.report();
  }
  /** Every command needs the link, as in the real module. */
  need() { if (!this.linked) throw Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' }); }
  async playUri(uri: string) { this.need(); this.played.push(uri); this.now(() => { this.uri = uri; this.paused = false; this.pos = 0; }); this.report(); }
  async pause() { this.need(); this.own(false); }
  async resume() { this.need(); this.own(true); }
  /** Spotify pauses or goes on by itself, or by a hand in Spotify: no link is needed for that. */
  own(on: boolean, uri = this.uri) { this.now(() => { if (uri !== this.uri) { this.uri = uri; this.pos = 0; } this.paused = !on; }); this.report(); }
  async getPlayerState() { if (!this.linked) throw new Error('not connected'); return { trackUri: this.uri, isPaused: this.paused, positionMs: this.clock(), durationMs: 180_000 }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  onDropped(cb: () => void) { this.drops.add(cb); return () => { this.drops.delete(cb); }; }
  async canPlayOnDemand() { if (!this.alive || this.premium === null) throw new Error('no answer'); return this.premium; }
  async switchToLocalDevice() { if (!this.canMove) throw new Error('refused'); this.now(() => { this.device = 'here'; }); this.report(); }
  /** The link ended. App Remote says no more than that. */
  private ended() { this.linked = false; this.drops.forEach((cb) => cb()); }
  /** The Spotify app is closed. The phone goes on counting its player for `lag` ms. */
  close(lag = 0) {
    this.now(() => { this.alive = false; this.paused = true; this.ghost = lag > 0; });
    if (lag) phoneTimer(() => this.now(() => { this.ghost = false; }), lag);
    this.ended();
  }
  /** Spotify ended the link and plays on. */
  lose() { this.ended(); }
  /** Spotify stands at the start of its song again. */
  rewind() { this.now(() => { this.pos = 0; }); }
  /** The song ran out unheard and Spotify went on to a song of its own. */
  radio() { this.now(() => { this.uri = 'spotify:track:radio'; this.pos = 0; }); this.report(); }
  /** Spotify is started again in the background and tells what it holds: some song, paused. */
  back(uri: string | null) { this.now(() => { this.alive = true; this.linked = true; this.uri = uri; this.paused = true; }); this.report(); }
  listeners() { return this.states.size + this.drops.size + this.ears.size; }

  phone = {
    watch: (on: boolean) => { this.watching = on; this.last = null; if (on && !this.deaf) this.now(() => undefined); },
    sounding: async () => (this.deaf ? null : this.here()),
    soundAfter: () => new Promise<boolean | null>((answer) => {
      const before = this.players();
      phoneTimer(() => {
        const now = this.players();
        answer(this.deaf || (now > 0 ? now < before : !this.known) ? null : now > 0);
      }, SETTLE_MS);
    }),
    onSound: (cb: (on: boolean) => void) => { this.ears.add(cb); return () => { this.ears.delete(cb); }; },
    pauseCause: async (_ago: number) => this.cause,
  };
}

const SET = ['spotify:track:a', 'spotify:track:b', 'spotify:track:c'];
async function playing(setup: (w: World) => void = () => undefined) {
  const w = new World();
  setup(w);
  const p = spotifyPlayer(w);
  const heard: PlayerSound[] = [];
  p.watchSound!((s) => heard.push(s));
  const states: boolean[] = [];
  p.subscribe((s) => states.push(s.playing));
  expect(await p.play(SET)).toBe(true);
  heard.length = 0;
  return { w, p, heard, states };
}

describe('Spotify closed during the set (MB-596)', () => {
  it('its service went and the phone is silent: closed, not playing; opening again starts the song that was on', async () => {
    const { w, p, heard, states } = await playing();
    w.close();
    await pass(SETTLE_MS);
    expect([heard, states[states.length - 1]]).toEqual([['closed'], false]);
    // Spotify comes back by itself with another song, paused: still closed for this set, and no song starts by itself.
    w.back('spotify:track:radio');
    await pass(1_000);
    expect([heard, w.played]).toEqual([['closed'], ['spotify:track:a']]);
    await p.resume();
    expect([heard, w.played]).toEqual([['closed', 'loading', 'ok'], ['spotify:track:a', 'spotify:track:a']]);
  });

  it('sound still comes from the phone, or the phone cannot tell, or the music was paused already: nothing is claimed', async () => {
    const noisy = await playing();
    noisy.w.otherApp = true;
    noisy.w.close();
    const deaf = await playing((w) => { w.deaf = true; });
    deaf.w.close();
    const paused = await playing();
    await paused.p.pause();
    paused.w.close();
    await pass(10_000);
    expect([noisy.heard, deaf.heard, paused.heard]).toEqual([[], [], []]);
  });

  it('music that went on from another device did not stop when Spotify closed here', async () => {
    const { w, heard } = await playing();
    w.now(() => { w.device = 'other'; });
    await pass(ELSEWHERE_QUIET_MS + ELSEWHERE_READ_MS);
    w.close();
    await pass(10_000);
    expect([heard, w.connects]).toEqual([['elsewhere'], 0]); // and Spotify is not started again here to be asked
  });
});

describe('App Remote\'s link ends and says no more than that (MB-857)', () => {
  const closed = (heard: PlayerSound[]) => heard.filter((s) => s === 'closed').length;

  it('Spotify plays on: the link is opened again, and the next song starts when this one ends', async () => {
    const { w, heard, states } = await playing();
    await pass(60_000);
    w.lose();
    await pass(SETTLE_MS);
    expect([w.connects, w.linked, heard, states[states.length - 1]]).toEqual([1, true, [], true]);
    await pass(118_000);
    w.radio();
    await pass(0);
    expect(w.played).toEqual(SET.slice(0, 2));
  });

  it.each([0, 300, 1_000])('point 1, the lag: Spotify was closed and the phone counts its player for %i ms more: no connect, one "closed"', async (lag) => {
    const { w, heard } = await playing();
    w.close(lag);
    await pass(600_000);
    expect([w.connects, closed(heard)]).toEqual([0, 1]);
  });

  it('points 1 and 2, the gap: the link ends between two songs: one connect, no "closed", and the set goes on', async () => {
    const { w, heard } = await playing();
    w.now(() => { w.stalled = true; });
    w.lose();
    await pass(500);
    expect(heard).toEqual([]);
    w.now(() => { w.stalled = false; });
    await pass(SETTLE_MS);
    expect([w.connects, w.linked, closed(heard)]).toEqual([1, true, 0]);
  });

  it('point 2: a silence taken for a closed Spotify is taken back when the sound is there a moment later', async () => {
    const { w, heard, states } = await playing();
    await pass(10_000);
    w.now(() => { w.stalled = true; });
    w.lose();
    await pass(SETTLE_MS + 500);
    expect(closed(heard)).toBe(1);
    w.now(() => { w.stalled = false; });
    await pass(SETTLE_MS);
    expect([w.connects, heard[heard.length - 1], states[states.length - 1]]).toEqual([1, 'ok', true]);
  });

  it('point 3, the pocket: no timer of ours runs, and the link is opened again all the same', async () => {
    const { w } = await playing();
    jest.spyOn(globalThis, 'setTimeout').mockImplementation((() => 0) as never);
    w.lose();
    await pass(SETTLE_MS);
    expect([w.connects, w.linked]).toEqual([1, true]);
  });

  it('point 4: paused and silent it stays unlinked; one try when the sound comes back; none after a stop', async () => {
    const { w, p, states } = await playing();
    await p.pause();
    w.lose();
    await pass(600_000);
    expect(w.connects).toBe(0);
    w.own(true);
    await pass(SETTLE_MS);
    expect([w.connects, states[states.length - 1]]).toEqual([1, true]);
    await p.stop();
    w.lose();
    w.now(() => { w.otherApp = true; });
    await pass(600_000);
    expect(w.connects).toBe(1);
  });

  it('point 4: paused and unlinked, "continue" goes on in the song where it was', async () => {
    const { w, p, states } = await playing();
    await p.pause();
    w.lose();
    await pass(10_000);
    await p.resume();
    expect([w.linked, w.played, w.paused, states[states.length - 1]]).toEqual([true, SET.slice(0, 1), false, true]);
  });

  it('the link goes during a call and Spotify goes on by itself after it: the next song still starts', async () => {
    const { w } = await playing();
    await pass(60_000);
    await w.pause();
    w.lose();
    await pass(180_000);
    w.own(true);
    await pass(120_000);
    w.radio();
    await pass(0);
    expect(w.played).toEqual(SET.slice(0, 2));
  });

  it('point 5: the link goes after a start was sent and before it was heard: the song is heard once the link is back', async () => {
    const { w, p, states } = await playing();
    w.playUri = async (uri: string) => { w.played.push(uri); w.now(() => { w.uri = uri; w.paused = false; }); w.lose(); };
    void p.next();
    await pass(20_000);
    expect([w.linked, w.connects, w.played, states[states.length - 1]]).toEqual([true, 1, SET.slice(0, 2), true]);
  });

  it('point 5: a start that is silent yet claims nothing, and is taken up when it sounds', async () => {
    const { w, p, heard, states } = await playing();
    w.playUri = async (uri: string) => { w.played.push(uri); w.now(() => { w.uri = uri; w.paused = false; w.stalled = true; }); w.lose(); };
    void p.next();
    await pass(4_000);
    expect([w.connects, heard]).toEqual([0, ['loading']]);
    w.now(() => { w.stalled = false; });
    await pass(SETTLE_MS);
    expect([w.connects, heard, states[states.length - 1]]).toEqual([1, ['loading', 'ok'], true]);
  });

  it('point 6: another app sounds beside a Spotify that was closed: nothing is claimed, and the link is not opened when its player went', async () => {
    const { w, heard } = await playing();
    w.now(() => { w.otherApp = true; });
    w.close(300);
    await pass(600_000);
    expect([w.connects, heard, w.played]).toEqual([0, [], SET.slice(0, 1)]);
  });

  it.each([false, true])('point 6: the phone counted Spotify out before the link ended: one try, a second one only when it was refused and the phone still sounds, and no song is asked for (Spotify refuses: %s)', async (refuses) => {
    const { w, heard } = await playing();
    w.now(() => { w.otherApp = true; });
    w.refuses = refuses;
    w.close();
    await pass(3_600_000);
    expect([w.connects, closed(heard), w.played]).toEqual([refuses ? 2 : 1, 0, SET.slice(0, 1)]);
  });

  it('point 7: the phone is read again before every try: it sounded at one loss and is silent at the next', async () => {
    const { w, heard } = await playing();
    w.lose();
    await pass(SETTLE_MS);
    expect(w.connects).toBe(1);
    w.close(1_000);
    await pass(600_000);
    expect([w.connects, closed(heard)]).toEqual([1, 1]);
  });

  it('point 7: what happens while the phone listens counts: a pause Spotify did not take, a stop, another set', async () => {
    const during = async (act: (x: Awaited<ReturnType<typeof playing>>) => unknown) => {
      const x = await playing();
      x.w.lose();
      await pass(500);
      await act(x);
      const connects = x.w.connects;
      await pass(600_000);
      return [x.w.connects - connects, closed(x.heard)];
    };
    expect(await during(({ p }) => p.pause().catch(() => undefined))).toEqual([1, 0]); // the music plays on
    expect(await during(({ w }) => { w.cause = 'ear'; w.own(false); })).toEqual([0, 0]);
    expect(await during(({ p }) => p.stop())).toEqual([0, 0]); // the stop opened it itself, to pause
    expect(await during(({ p }) => p.play(SET))).toEqual([0, 0]); // the new set opened it itself
  });

  it.each(['call', 'ear'] as const)('the link ends and a moment later the music is paused by the phone itself (%s): not taken for a closed Spotify, and it goes on after it', async (cause) => {
    const { w, heard, states } = await playing();
    w.lose();
    await pass(500);
    w.cause = cause;
    w.own(false);
    await pass(60_000);
    expect([w.connects, heard]).toEqual([0, []]);
    w.own(true);
    await pass(SETTLE_MS);
    expect([w.connects, heard, states[states.length - 1]]).toEqual([1, [], true]);
  });

  it('point 9: a phone that cannot tell, or never heard this set, is no silence: no connect and no "closed"', async () => {
    const deaf = await playing((w) => { w.deaf = true; });
    deaf.w.lose();
    const never = await playing((w) => { w.device = 'other'; });
    never.w.lose();
    await pass(600_000);
    expect([deaf.w.connects, deaf.heard, never.w.connects, never.heard]).toEqual([0, [], 0, []]);
  });

  it('a link that is taken and lost again and again is opened at most six times for one song', async () => {
    const { w } = await playing();
    for (let i = 0; i < 40; i += 1) { w.lose(); await pass(SETTLE_MS); }
    expect(w.connects).toBe(6);
  });

  it('point 10: music on another device: the phone is silent, so the link stays down, and the note stays "elsewhere"', async () => {
    const { w, heard } = await playing();
    w.now(() => { w.device = 'other'; });
    await pass(ELSEWHERE_QUIET_MS + ELSEWHERE_READ_MS);
    w.lose();
    await pass(10_000);
    expect([heard, w.connects]).toEqual([['elsewhere'], 0]);
  });
});

describe('after a loss Spotify\'s first word starts no song (MB-857 round 3)', () => {
  const RADIO = 'spotify:track:radio';
  const OLD = 'spotify:track:old';
  const last = <T>(xs: T[]) => xs[xs.length - 1];
  const closed = (heard: PlayerSound[]) => heard.filter((s) => s === 'closed').length;

  it.each([
    ['in its last second', 179_500, null], ['in the middle, back with another song', 60_000, OLD], ['in the middle, back with another song of the set', 60_000, SET[2]],
  ] as const)('D-24: closed %s while another app sounds', async (_n, at, back) => {
    const { w, p, states } = await playing();
    await pass(at);
    w.now(() => { w.otherApp = true; });
    w.close();
    if (back) w.uri = back;
    await pass(60_000);
    expect([w.connects, w.played, last(states)]).toEqual([1, SET.slice(0, 1), false]);
    await p.resume(); // "continue" is what goes on with it
    expect([w.uri, w.paused, last(states)]).toEqual([SET[0], false, true]);
  });

  it('D-24: back at its start when the song was due to end', async () => {
    const { w, states } = await playing();
    await pass(179_000);
    w.now(() => { w.otherApp = true; });
    w.close();
    w.rewind();
    await pass(60_000);
    expect([w.connects, w.played, last(states)]).toEqual([1, SET.slice(0, 1), false]);
  });

  it.each([['our song at its end', 179_500, null], ['another song', 60_000, OLD]] as const)('D-24: the app is opened after the close, and Spotify holds %s: look() starts nothing', async (_n, at, back) => {
    const { w, p, states } = await playing((x) => { x.deaf = true; }); // the phone cannot tell, so only opening the app asks Spotify
    await pass(at);
    w.close();
    if (back) w.uri = back;
    await pass(20_000);
    expect(w.connects).toBe(0);
    await p.look!();
    await pass(20_000);
    expect([w.connects, w.played, last(states)]).toEqual([1, SET.slice(0, 1), false]);
  });

  it.each([['our song at its end', 179_500, SET[0]], ['another song', 60_000, OLD]] as const)('D-24: Spotify is linked again by itself, with %s, paused: nothing starts', async (_n, at, uri) => {
    const { w, states } = await playing();
    await pass(at);
    w.now(() => { w.otherApp = true; });
    w.close();
    await pass(700);
    w.back(uri);
    await pass(20_000);
    expect([w.connects, w.played, last(states)]).toEqual([0, SET.slice(0, 1), false]);
  });

  it('D-24: Spotify that names no song first is not trusted yet: the paused song it names then starts nothing either', async () => {
    const { w, states } = await playing();
    await pass(179_500);
    w.now(() => { w.otherApp = true; });
    w.close();
    w.back(null);
    w.back(OLD);
    await pass(20_000);
    expect([w.played, last(states)]).toEqual([SET.slice(0, 1), false]);
  });

  it('D-24: the person\'s own music near the end of our standing song is no boundary', async () => {
    const { w, states } = await playing();
    await pass(178_500);
    w.now(() => { w.otherApp = true; });
    w.close();
    await pass(10_000);
    w.own(true, OLD);
    await pass(20_000);
    expect([w.played, w.uri, w.paused, last(states)]).toEqual([SET.slice(0, 1), OLD, false, false]);
  });

  it('D-24: a true end while the link was down, with Autoplay on: the next song still starts', async () => {
    const { w, states } = await playing();
    await pass(179_000);
    w.lose();
    await pass(1_000);
    w.radio();
    await pass(SETTLE_MS);
    expect([w.connects, w.played, last(states)]).toEqual([1, SET.slice(0, 2), true]);
  });

  it('D-24: the last song paused at its end still ends the set', async () => {
    const { w, p, states } = await playing();
    await p.next(); await p.next();
    await pass(179_500);
    w.now(() => { w.otherApp = true; });
    w.close();
    await pass(20_000);
    expect([w.played, last(states)]).toEqual([SET, false]);
    await p.resume(); // nothing of the set is left to go on with
    expect([w.played, w.paused]).toEqual([SET, true]);
  });

  it.each([500, 2_500])('D-25: sound back %i ms after the note takes it back', async (ms) => {
    const { w, heard } = await playing();
    await pass(10_000);
    w.now(() => { w.stalled = true; });
    w.lose();
    await pass(SETTLE_MS + ms);
    expect(heard).toEqual(['closed']);
    w.now(() => { w.stalled = false; });
    await pass(SETTLE_MS);
    expect(last(heard)).toBe('ok');
  });

  it('D-25: sound that starts 3.5 s after the note is somebody else\'s: nothing is opened, by "end set" either', async () => {
    const { w, p, heard } = await playing();
    w.close();
    await pass(SETTLE_MS + 3_500);
    w.now(() => { w.otherApp = true; });
    await pass(60_000);
    await p.stop();
    expect([w.connects, closed(heard)]).toEqual([0, 1]);
  });

  it.each([0, 500, 10_000])('D-26: the link went in a pause and Spotify went on by itself %i ms before the set is ended: the music stops', async (ms) => {
    const { w, p } = await playing();
    await p.pause();
    w.refuses = true;
    w.lose();
    await pass(10_000);
    w.own(true);
    await pass(ms);
    w.refuses = false;
    await p.stop();
    expect(w.paused).toBe(true);
  });

  it('D-26: what the person plays in Spotify by then is left alone', async () => {
    const { w, p } = await playing();
    await p.pause();
    w.lose();
    await pass(10_000);
    w.own(true, OLD);
    await p.stop();
    expect([w.uri, w.paused]).toEqual([OLD, false]);
  });

  it('D-26: a "closed" that was wrong and is being taken back: ending the set stops the music', async () => {
    const { w, p } = await playing();
    await pass(10_000);
    w.now(() => { w.stalled = true; });
    w.lose();
    await pass(SETTLE_MS + 500);
    w.now(() => { w.stalled = false; });
    await p.stop();
    expect(w.paused).toBe(true);
  });

  it('D-27: a first try that fails, a second that succeeds: the next song still starts', async () => {
    const { w } = await playing();
    await pass(60_000);
    w.refuses = true;
    w.lose();
    await pass(SETTLE_MS);
    expect(w.connects).toBe(1);
    w.refuses = false;
    await pass(SETTLE_MS);
    expect([w.connects, w.linked]).toEqual([2, true]);
    w.radio();
    await pass(0);
    expect(w.played).toEqual(SET.slice(0, 2));
  });

  it('D-27: after a failed try the phone is asked again: silent by then, nothing is opened and the close is told', async () => {
    const { w, heard } = await playing();
    await pass(60_000);
    w.refuses = true;
    w.lose();
    await pass(SETTLE_MS + 100);
    w.close();
    await pass(600_000);
    expect([w.connects, closed(heard)]).toEqual([1, 1]);
  });

  it('D-28: a second loss while the phone listens has its own two seconds', async () => {
    const { w, heard } = await playing();
    w.lose();
    await pass(1_500);
    w.back(SET[0]); w.own(true);
    w.close(1_000);
    await pass(600_000);
    expect([w.connects, closed(heard)]).toEqual([0, 1]);
  });

  it('D-28: "continue" shows the loading sign while the link opens', async () => {
    const { w, p, heard } = await playing();
    await p.pause();
    w.lose();
    let open!: () => void;
    const gate = new Promise<void>((r) => { open = r; });
    const connect = w.connect.bind(w);
    w.connect = async () => { await gate; await connect(); };
    const done = p.resume();
    await pass(10_000);
    expect(heard).toEqual(['loading']);
    open();
    await done;
    expect([heard, w.played, w.paused]).toEqual([['loading', 'ok'], SET.slice(0, 1), false]);
  });

  it('D-28: opening the app after a loss in a pause opens the link when the phone sounds, and not when it is silent', async () => {
    const { w, p, states } = await playing();
    await p.pause();
    w.lose();
    await pass(10_000);
    await p.look!();
    expect(w.connects).toBe(0);
    w.refuses = true;
    w.own(true);
    await pass(60_000);
    expect(w.connects).toBe(2);
    w.refuses = false;
    await p.look!();
    expect([w.linked, last(states)]).toEqual([true, true]);
  });

  it('D-28: the music had moved to another device just before the link went: no "closed"', async () => {
    const { w, heard } = await playing();
    await pass(10_000);
    w.now(() => { w.device = 'other'; });
    await pass(4_000);
    w.lose();
    await pass(600_000);
    expect([w.connects, heard]).toEqual([0, []]);
  });

  it.each([true, false])('the count of players after a loss is written only where the trace is on, and nobody listens for it without one (trace: %s)', async (on) => {
    const w = new World();
    const lines: string[] = [];
    const told = new Set<(ms: number, n: number) => void>();
    Object.assign(w.phone, { onPlayers: (cb: (ms: number, n: number) => void) => { told.add(cb); return () => { told.delete(cb); }; } });
    const p = spotifyPlayer(w, on ? { trace: (l) => lines.push(l) } : {});
    told.forEach((cb) => cb(100, 1));
    expect([told.size, lines]).toEqual(on ? [1, ['after the link ended ms=100 players=1']] : [0, []]);
    p.dispose!();
    expect(told.size).toBe(0);
  });

  it('MB-871: song by song, a stream that ended is opened again and the set goes on', async () => {
    const { w } = await playing();
    for (const uri of SET.slice(1)) {
      await pass(60_000);
      w.lose();
      await pass(120_000);
      w.radio();
      await pass(0);
      expect(w.uri).toBe(uri);
    }
  });
});

describe('Spotify closed while the music was paused already (a call)', () => {
  /** The call: Spotify pauses its own music. */
  const call = async () => { const x = await playing(); await x.w.pause(); x.w.close(); await pass(5_000); return x; };

  it('nothing is claimed: the pause has its own cause. "Continue" starts this set\'s song, not what the new Spotify holds', async () => {
    const { w, p, heard } = await call();
    w.back('spotify:track:radio');
    await pass(1_000);
    expect([heard, w.played]).toEqual([[], ['spotify:track:a']]); // another track in Spotify is no end of our song
    await p.resume();
    expect([heard, w.played, w.uri]).toEqual([['loading', 'ok'], ['spotify:track:a', 'spotify:track:a'], 'spotify:track:a']);
  });

  it('a Spotify that came back with this very song goes on from where it was', async () => {
    const { w, p } = await call();
    w.back('spotify:track:a');
    await p.resume();
    expect([w.played, w.paused]).toEqual([['spotify:track:a'], false]);
  });

  it('a pause heard between Spotify\'s going and the phone\'s answer: the pause keeps its cause', async () => {
    const { w, heard } = await playing();
    w.close();
    await pass(0);
    w.back('spotify:track:a');
    await pass(SETTLE_MS);
    expect(heard).toEqual([]);
  });
});

describe('Spotify plays on another device (MB-597)', () => {
  const move = (w: World) => w.now(() => { w.device = 'other'; });

  it('this phone went quiet while Spotify\'s own clock runs on: elsewhere, until the phone is heard again', async () => {
    const { w, p, heard } = await playing();
    move(w);
    await pass(ELSEWHERE_QUIET_MS + ELSEWHERE_READ_MS - 1);
    expect(heard).toEqual([]);
    await pass(1);
    expect(heard).toEqual(['elsewhere']);
    expect(await p.playHere!()).toBe(true);
    expect([heard, w.device]).toEqual([['elsewhere', 'ok'], 'here']);
  });

  it('a song that stalls is quiet too, but its clock stands: nothing is claimed, and the asking ends', async () => {
    const { w, heard } = await playing();
    w.now(() => { w.stalled = true; });
    const read = jest.spyOn(w, 'getPlayerState');
    await pass(120_000);
    expect(heard).toEqual([]);
    expect(read.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it('a phone never heard in this set (its sound may be invisible to us), a pause, a short silence: nothing', async () => {
    const start = await playing((w) => { w.device = 'other'; });
    const paused = await playing();
    await paused.p.pause();
    const short = await playing();
    move(short.w); await pass(ELSEWHERE_QUIET_MS - 1); short.w.now(() => { short.w.device = 'here'; });
    await pass(60_000);
    expect([start.heard, paused.heard, short.heard]).toEqual([[], [], []]);
  });

  it('a move Spotify refuses is told to the caller', async () => {
    const { w, p } = await playing();
    w.canMove = false;
    expect(await p.playHere!()).toBe(false);
  });
});

describe('Premium, from Spotify\'s own word', () => {
  it('read once the link is open, asked again on request, unknown when Spotify does not say', async () => {
    const w = new World();
    w.premium = false;
    const p = spotifyPlayer(w);
    const seen: Array<boolean | null> = [];
    p.watchOnDemand!((v) => seen.push(v));
    expect(seen).toEqual([]);
    await p.play(SET);
    expect(seen).toEqual([false]);
    w.premium = true;
    p.askOnDemand!(); await pass(0);
    w.premium = null;
    p.askOnDemand!(); await pass(0);
    expect(seen).toEqual([false, true, null]);
  });
});

it('the phone is watched only while a set is on, and nothing is left behind', async () => {
  const w = new World();
  w.cause = 'call';
  const p = spotifyPlayer(w);
  expect(w.watching).toBe(false);
  await p.play(SET);
  expect([w.watching, await p.pauseCause!(1_500)]).toEqual([true, 'call']);
  await p.stop();
  expect(w.watching).toBe(false);
  await p.play(SET);
  p.dispose!();
  expect([w.watching, w.listeners()]).toEqual([false, 0]);
  await pass(60_000);
});
