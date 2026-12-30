// MB-889: the link to Spotify is kept for a set, not for the app: when the set is over and no other one starts, it is closed, after
// Spotify was paused and has its own shuffle and repeat back. Spotify here holds its song, its link and its order.
import { LATE_START_MS, spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';
import type { PlayerSound } from '../ports/player';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const SET = ['spotify:track:a', 'spotify:track:b'];

class World implements RemoteLike {
  uri: string | null = null;
  paused = true;
  linked = false;
  /** Whether Spotify has the person's own shuffle. */
  ownOrder = true;
  backTakes = 0;
  pauseTakes: number | null = 0;
  refusesPause = false;
  connectTakes = 0;
  closeTakes = 0;
  silent = false;
  premium = false;
  /** App Remote tells the end of the link also when we close it. */
  tellsClose = false;
  did: string[] = [];
  private states = new Set<(s: RemoteState) => void>();
  private drops = new Set<() => void>();
  private wait = (ms: number) => (ms ? new Promise<void>((r) => { setTimeout(r, ms); }) : Promise.resolve());
  private need() { if (!this.linked) throw Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' }); }
  tell() { if (this.linked) this.states.forEach((cb) => cb({ trackUri: this.uri, isPaused: this.paused, positionMs: 1_000, durationMs: 180_000 })); }
  async isConnected() { return this.linked; }
  async connect() { this.did.push('connect'); await this.wait(this.connectTakes); this.linked = true; this.tell(); }
  async playUri(uri: string) { this.need(); this.did.push('play'); this.ownOrder = false; if (this.silent) return; this.uri = uri; this.paused = false; this.tell(); }
  async pause() {
    this.need(); this.did.push('pause');
    if (this.pauseTakes === null) return new Promise<never>(() => undefined);
    if (!this.refusesPause) this.paused = true; // at once, as commands are taken in order; only the answer takes its time
    await this.wait(this.pauseTakes);
    if (this.refusesPause) throw new Error('refused');
    this.did.push('paused'); this.tell();
  }
  async resume() { this.need(); this.paused = false; this.tell(); }
  async getPlayerState() { this.need(); return { trackUri: this.uri, isPaused: this.paused, positionMs: 1_000, durationMs: 180_000 }; }
  async canPlayOnDemand() { this.need(); return this.premium; }
  async setOver() { if (this.ownOrder || !this.linked) return; await this.wait(this.backTakes); if (this.linked) { this.ownOrder = true; this.did.push('order back'); } }
  async unlink() { await this.wait(this.closeTakes); this.linked = false; this.did.push('close'); if (this.tellsClose) this.drops.forEach((cb) => cb()); }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  onDropped(cb: () => void) { this.drops.add(cb); return () => { this.drops.delete(cb); }; }
  /** Spotify ended the link itself. */
  lose() { this.linked = false; this.drops.forEach((cb) => cb()); }
  /** Another app's sound: the phone is never silent. */
  phone = {
    watch: () => undefined, sounding: async () => true, soundAfter: async () => { await this.wait(2_000); return true; },
    onSound: (cb: (on: boolean) => void) => { void Promise.resolve().then(() => cb(true)); return () => undefined; }, pauseCause: async () => null,
  };
}
async function playing(setup: (w: World) => void = () => undefined) {
  const w = new World(); setup(w);
  const p = spotifyPlayer(w);
  const heard: PlayerSound[] = [];
  const unpaused = jest.fn();
  p.watchSound!((s) => heard.push(s)); p.watchPlaysOn!(unpaused);
  expect(await p.play(SET)).toBe(true);
  heard.length = 0; w.did.length = 0;
  return { w, p, heard, unpaused };
}

it('"end set": Spotify is paused, then has its order back, then the link is closed', async () => {
  const { w, p } = await playing((x) => { x.pauseTakes = 300; x.backTakes = 1_000; });
  await Promise.all([p.stop(), pass(5_000)]);
  expect(w.did).toEqual(['pause', 'paused', 'order back', 'close']);
});

it('the last song ended by itself: the same', async () => {
  const { w, p } = await playing();
  await p.next();
  w.did.length = 0;
  w.uri = 'spotify:track:radio'; w.tell();
  await pass(5_000);
  expect([w.did.includes('paused'), w.ownOrder, w.did[w.did.length - 1], w.linked]).toEqual([true, true, 'close', false]);
});

it.each(['refused', 'never answered'])('a pause that is %s does not keep the link', async (how) => {
  const { w, p } = await playing((x) => { if (how === 'refused') x.refusesPause = true; else x.pauseTakes = null; });
  const stopped = p.stop().then(() => 'done', () => 'not done');
  await pass(60_000);
  expect([await stopped, w.did[w.did.length - 1], w.linked]).toEqual(['not done', 'close', false]);
});

it('a pause keeps the link: the set is not over', async () => {
  const { w, p } = await playing();
  await p.pause();
  await pass(600_000);
  expect(w.linked).toBe(true);
});

it.each([0, 400])('a new set %i ms after the end keeps the link, and its own end closes it, once', async (ms) => {
  const { w, p } = await playing((x) => { x.pauseTakes = 300; x.backTakes = 1_000; });
  void p.stop();
  if (ms) await pass(ms);
  const next = p.play(SET);
  await pass(10_000);
  expect([await next, w.linked, w.paused, w.did.includes('close')]).toEqual([true, true, false, false]);
  void p.stop();
  await pass(10_000);
  expect([w.did.filter((d) => d === 'close').length, w.linked]).toEqual([1, false]);
});

it('a set started later opens the link again and plays', async () => {
  const { w, p, heard } = await playing();
  await p.stop(); await pass(1_000);
  w.did.length = 0;
  expect(await p.play(SET)).toBe(true);
  expect([w.did, w.paused, heard]).toEqual([['connect', 'play'], false, ['loading', 'ok']]);
});

it('closing the link is no lost link: nothing is said, and nothing opens it again, whatever the phone hears', async () => {
  const { w, p, heard, unpaused } = await playing((x) => { x.tellsClose = true; });
  await p.stop();
  await pass(600_000);
  await p.look!(); await p.stop();
  expect([w.did.filter((d) => d === 'connect' || d === 'close'), heard, unpaused.mock.calls.length]).toEqual([['close'], [], 0]);
});

it('asked for with the link closed, Premium is not known; it is read again with the next set (MB-894)', async () => {
  const { w, p } = await playing();
  const seen: Array<boolean | null> = [];
  p.watchOnDemand!((v) => seen.push(v));
  await p.stop(); await pass(1_000);
  p.askOnDemand!(); await pass(0);
  expect([seen, w.linked]).toEqual([[null], false]);
  w.premium = true;
  await p.play(SET);
  expect(seen).toEqual([null, true]);
});

it('a song asked for in vain that starts late is still paused, and then the link is closed', async () => {
  const w = new World(); w.silent = true;
  const p = spotifyPlayer(w);
  const play = p.play(SET);
  await pass(9_000);
  expect([await play, w.linked]).toEqual([false, true]);
  w.uri = SET[0]; w.paused = false; w.tell();
  await pass(0);
  expect(w.paused).toBe(true);
  await pass(LATE_START_MS);
  expect(w.linked).toBe(false);
});

it('the link was lost before the end: opened for the pause, it also brings the order back, and is closed', async () => {
  const { w, p } = await playing();
  w.lose();
  await p.stop();
  await pass(5_000);
  expect([w.paused, w.ownOrder, w.linked, w.did]).toEqual([true, true, false, ['connect', 'pause', 'paused', 'order back', 'close']]);
});

it('a link that opens only after the stop gave up on it is closed too', async () => {
  const { w, p } = await playing((x) => { x.connectTakes = 15_000; void pass(15_000); });
  w.lose();
  const stopped = p.stop().then(() => 'done', () => 'not done');
  await pass(9_000);
  expect(await stopped).toBe('not done');
  await pass(60_000);
  expect([w.linked, w.did.filter((d) => d === 'close').length]).toEqual([false, 1]);
});

it('an account that is left closes the link, unless the next one\'s player has begun a set', async () => {
  const left = await playing();
  left.p.dispose!();
  await pass(5_000);
  expect(left.w.did).toEqual(expect.arrayContaining(['paused', 'close']));
  const { w, p } = await playing((x) => { x.backTakes = 2_000; });
  p.dispose!();
  const next = spotifyPlayer(w).play(SET);
  await pass(20_000);
  expect([await next, w.linked, w.did.includes('close')]).toEqual([true, true, false]);
});

it('a set started while the link is being closed waits for that, and opens it again', async () => {
  const { w, p } = await playing((x) => { x.closeTakes = 500; });
  await p.stop(); await pass(100);
  w.did.length = 0;
  const next = p.play(SET);
  await pass(5_000);
  expect([await next, w.did, w.linked, w.paused]).toEqual([true, ['close', 'connect', 'play'], true, false]);
});

it('an account that is left: the link is closed only after Spotify answered the pause', async () => {
  const { w, p } = await playing((x) => { x.pauseTakes = 3_000; });
  p.dispose!();
  await pass(10_000);
  expect(w.did.filter((d) => d !== 'order back')).toEqual(['pause', 'paused', 'close']);
});

it('a stop that was refused is not forgotten when we close the link: the next stop still pauses', async () => {
  const { w, p } = await playing((x) => { x.refusesPause = true; x.tellsClose = true; });
  await expect(Promise.all([p.stop().then(() => 'done', () => 'not done'), pass(30_000)])).resolves.toEqual(['not done', undefined]);
  expect([w.linked, w.paused]).toEqual([false, false]);
  w.refusesPause = false;
  const again = p.stop();
  await pass(5_000); await again;
  expect([w.paused, w.linked]).toEqual([true, false]);
});

it('a link that cannot be closed breaks nothing', async () => {
  const { w, p } = await playing();
  w.unlink = async () => { throw new Error('gone'); };
  await expect(p.stop()).resolves.toBeUndefined();
  await pass(5_000);
  expect(await p.play(SET)).toBe(true);
});

it('two songs asked for in vain: the link waits for the later one, which is still paused when it starts late (MB-895)', async () => {
  const w = new World(); w.silent = true;
  const p = spotifyPlayer(w);
  const first = p.play(SET);
  await pass(9_000);
  expect(await first).toBe(false);
  const second = p.play(['spotify:track:c']);
  await pass(8_500);
  expect(await second).toBe(false);
  await pass(LATE_START_MS - 1_000); // the first one's wait is over by now
  expect(w.linked).toBe(true);
  w.uri = 'spotify:track:c'; w.paused = false; w.tell();
  await pass(0);
  expect(w.paused).toBe(true);
  await pass(2_000);
  expect([w.linked, w.did.filter((d) => d === 'close').length]).toEqual([false, 1]);
});

it('the closing has its line in the log of a development build', async () => {
  const w = new World();
  const lines: string[] = [];
  const p = spotifyPlayer(w, { trace: (l) => lines.push(l) });
  await p.play(SET);
  expect(lines).not.toContain('link closed');
  await p.stop(); await pass(1_000);
  expect(lines.filter((l) => l === 'link closed')).toHaveLength(1);
});

describe('release: a link that was opened for no set (MB-896)', () => {
  it('is closed, by a player that never played too', async () => {
    const w = new World();
    const p = spotifyPlayer(w);
    expect(await p.connect!({ interactive: true })).toBe('connected');
    p.release!();
    await pass(1_000);
    expect([w.linked, w.did]).toEqual([false, ['connect', 'close']]);
  });

  it('while it is still opening: it is closed once it is open', async () => {
    const w = new World(); w.connectTakes = 15_000;
    const p = spotifyPlayer(w);
    void p.connect!({ interactive: true });
    p.release!();
    await pass(20_000);
    expect([w.linked, w.did]).toEqual([false, ['connect', 'close']]);
  });

  it('a set that is on, or starts meanwhile, keeps it until its own end', async () => {
    const { w, p } = await playing();
    p.release!();
    await pass(5_000);
    expect([w.linked, w.paused]).toEqual([true, false]);
    await p.stop(); await pass(1_000);
    expect(w.linked).toBe(false);
    p.release!();
    const next = p.play(SET);
    await pass(5_000);
    expect([await next, w.linked, w.paused]).toEqual([true, true, false]);
  });

  it('a player that was left does not close it under the next one', async () => {
    const { w, p } = await playing();
    p.dispose!();
    const next = spotifyPlayer(w).play(SET);
    await pass(5_000);
    p.release!();
    await pass(5_000);
    expect([await next, w.linked]).toEqual([true, true]);
  });
});

describe('an account that is left with no set on (MB-1001)', () => {
  /** The connect button was pressed, and the sign-in or the link takes its time. */
  const connecting = async () => {
    const w = new World(); w.connectTakes = 15_000;
    const p = spotifyPlayer(w);
    void p.connect!({ interactive: true });
    await pass(1_000);
    p.dispose!();
    return w;
  };
  const closes = (w: World) => w.did.filter((d) => d === 'close').length;

  it('while the link is opening: it is closed once it is open', async () => {
    const w = await connecting();
    await pass(20_000);
    expect([w.linked, closes(w)]).toEqual([false, 1]);
  });

  it('while it is opening, and the next account\'s set has begun: the link is that set\'s', async () => {
    const w = await connecting();
    const next = spotifyPlayer(w).play(SET);
    await pass(30_000);
    expect([await next, w.linked, w.paused, closes(w)]).toEqual([true, true, false, 0]);
  });

  it('after it was opened: it is closed', async () => {
    const w = new World();
    const p = spotifyPlayer(w);
    await p.connect!({ interactive: true });
    p.dispose!();
    await pass(1_000);
    expect([w.linked, closes(w)]).toEqual([false, 1]);
  });

  it('a player that never opened a link closes none', async () => {
    const w = new World(); w.linked = true;
    spotifyPlayer(w).dispose!();
    await pass(1_000);
    expect([w.linked, w.did]).toEqual([true, []]);
  });

  it('let go of only after that (shuffle was given back meanwhile): closed, also when an earlier account had a set', async () => {
    const { w, p } = await playing();
    await p.stop(); p.dispose!(); await pass(1_000);
    const second = spotifyPlayer(w);
    w.linked = true; w.did.length = 0; // opened to give shuffle back
    second.dispose!();
    second.release!();
    await pass(1_000);
    expect([w.linked, closes(w)]).toEqual([false, 1]);
  });
});

describe('release at once: the app went behind another one (MB-1012)', () => {
  it('a song asked for in vain does not keep the link: a sleeping app\'s timers stand still', async () => {
    const w = new World(); w.silent = true;
    const p = spotifyPlayer(w);
    const play = p.play(SET);
    await pass(9_000);
    expect([await play, w.linked]).toEqual([false, true]);
    p.release!({ now: true });
    await pass(0);
    expect(w.linked).toBe(false);
    w.silent = false;
    const next = p.play(SET);
    await pass(LATE_START_MS + 5_000); // the older closing wakes up meanwhile, and leaves the new set's link alone
    expect([await next, w.linked, w.paused]).toEqual([true, true, false]);
  });

  it('the person stopped it while its song was on its way: the late start is still waited for, and paused (RA-3)', async () => {
    const w = new World(); w.silent = true;
    const p = spotifyPlayer(w);
    void p.play(SET);
    await pass(1_000);
    await p.stop();
    p.release!({ now: true });
    await pass(3_000);
    w.uri = SET[0]; w.paused = false; w.tell();
    await pass(0);
    expect([w.linked, w.paused]).toEqual([true, true]);
    await pass(LATE_START_MS);
    expect(w.linked).toBe(false);
  });

  it('with no link of ours it asks Spotify for nothing', async () => {
    const w = new World();
    spotifyPlayer(w).release!({ now: true });
    await pass(1_000);
    expect(w.did).toEqual([]);
  });
});
