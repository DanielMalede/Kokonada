// MB-596, MB-597, Premium: what the player adapter may claim about where the music went, over a phone and a Spotify that
// each hold their own state. A claim needs both: Spotify's word alone, or a quiet phone alone, proves nothing.
import { spotifyPlayer, CLOSED_CHECKS_MS, type RemoteLike, type RemoteState } from '../spotifyPlayer';
import { ELSEWHERE_QUIET_MS, ELSEWHERE_READ_MS } from '../soundPlace';
import type { PlayerSound } from '../ports/player';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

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
  watching = false;
  canMove = true;
  played: string[] = [];
  private pos = 0;
  private at = Date.now();
  private last: boolean | null = null;
  private states = new Set<(s: RemoteState) => void>();
  private closed = new Set<() => void>();
  private ears = new Set<(on: boolean) => void>();
  /** The phone knows nothing of its sound (no module). */
  deaf = false;

  private here() { return (this.alive && !this.paused && this.device === 'here' && !this.stalled) || this.otherApp; }
  private clock() { const t = Date.now(); if (!this.paused && !this.stalled) this.pos += t - this.at; this.at = t; return this.pos; }
  /** Every change goes through here: the clock is settled before it, the phone's sound is told after it. */
  now(change: () => void) { this.clock(); change(); const on = this.here(); if (this.watching && on !== this.last) { this.last = on; this.ears.forEach((e) => e(on)); } }
  private report() { this.states.forEach((cb) => cb({ trackUri: this.uri, isPaused: this.paused, positionMs: this.clock(), durationMs: 180_000 })); }

  async isConnected() { return this.alive; }
  async connect() { this.alive = true; }
  async playUri(uri: string) { this.played.push(uri); this.now(() => { this.uri = uri; this.paused = false; this.pos = 0; }); this.report(); }
  async pause() { this.now(() => { this.paused = true; }); this.report(); }
  async resume() { this.now(() => { this.paused = false; }); this.report(); }
  async getPlayerState() { if (!this.alive) throw new Error('not connected'); return { trackUri: this.uri, isPaused: this.paused, positionMs: this.clock() }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  onClosed(cb: () => void) { this.closed.add(cb); return () => { this.closed.delete(cb); }; }
  async canPlayOnDemand() { if (!this.alive || this.premium === null) throw new Error('no answer'); return this.premium; }
  async switchToLocalDevice() { if (!this.canMove) throw new Error('refused'); this.now(() => { this.device = 'here'; }); this.report(); }
  /** The Spotify app is closed: its sound ends and its service goes. */
  close() { this.now(() => { this.alive = false; this.paused = true; }); this.closed.forEach((cb) => cb()); }
  /** Spotify is started again in the background and tells what it holds: some song, paused. */
  back(uri: string) { this.now(() => { this.alive = true; this.uri = uri; this.paused = true; }); this.report(); }
  listeners() { return this.states.size + this.closed.size + this.ears.size; }

  phone = {
    watch: (on: boolean) => { this.watching = on; this.last = null; if (on && !this.deaf) this.now(() => undefined); },
    sounding: async () => (this.deaf ? null : this.here()),
    onSound: (cb: (on: boolean) => void) => { this.ears.add(cb); return () => { this.ears.delete(cb); }; },
    pauseCause: async (_ago: number) => 'call' as const,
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
    await pass(CLOSED_CHECKS_MS[0]);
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
    expect(heard).toEqual(['elsewhere']);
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
    w.otherApp = true; // the phone still sounds at the first look
    w.close();
    await pass(CLOSED_CHECKS_MS[0]);
    w.back('spotify:track:a');
    w.now(() => { w.otherApp = false; });
    await pass(CLOSED_CHECKS_MS[2] + CLOSED_CHECKS_MS[1]);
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
