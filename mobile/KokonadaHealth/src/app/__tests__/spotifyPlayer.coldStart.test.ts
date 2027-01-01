// MB-1011: a Spotify whose process was not running takes the first play, answers ok, drops it and stands paused at no track. The
// script is the phone's own trace of 2026-12-29 (12:15:11 to 12:15:22); "try again" by hand then played at once.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const SET = ['spotify:track:aaaa1', 'spotify:track:bbbb1'];
const LAST = 'spotify:track:last1';
const LIST = 'spotify:playlist:pppp1';

/** Spotify, cold: it opens its link in 3 s, shows the song it had last, and plays nothing until `wakes` plays were asked of it. */
class Cold implements RemoteLike {
  uri: string | null = LAST;
  paused = true;
  linked = false;
  plays: { at: number; what: string }[] = [];
  /** The play (1, 2, …) it carries out; the ones before it are dropped. */
  wakes = 2;
  /** What it stands at after a dropped play. */
  after: string | null = null;
  refuses = false;
  refusesAgain = false;
  answers = true;
  private t0 = Date.now();
  private states = new Set<(s: RemoteState) => void>();
  private wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
  tell() { this.states.forEach((cb) => cb({ trackUri: this.uri, isPaused: this.paused })); }
  async isConnected() { return this.linked; }
  async connect() { await this.wait(2_947); this.linked = true; }
  private async take(what: string, uri: string) {
    this.plays.push({ at: Date.now() - this.t0, what });
    const n = this.plays.length;
    if (n === 1) { await this.wait(57); this.tell(); await this.wait(469); }
    else await this.wait(100);
    if (!this.answers) return new Promise<never>(() => undefined);
    if (this.refuses || (this.refusesAgain && n > 1)) throw Object.assign(new Error('refused'), { code: 'PLAY_FAILED' });
    setTimeout(() => {
      if (this.wakes <= n) { this.uri = uri; this.paused = false; } else if (n === 1) this.uri = this.after;
      this.tell();
    }, 205);
    return undefined;
  }
  playUri(uri: string) { return this.take(uri, uri); }
  playAt(context: string, index: number) { return this.take(`${context}#${index}`, SET[index]); }
  async pause() { this.paused = true; this.tell(); }
  async resume() { /* not here */ }
  async getPlayerState() { return { trackUri: this.uri, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  /** The person, in Spotify. */
  person(uri: string, paused: boolean) { this.uri = uri; this.paused = paused; this.tell(); }
}

const start = (setup: (w: Cold) => void = () => undefined, context?: string) => {
  const w = new Cold(); setup(w);
  const lines: string[] = [];
  const p = spotifyPlayer(w, { trace: (l) => { if (l.startsWith('start')) lines.push(l.replace(/ms=\d+/, 'ms=N')); }, asPlaylist: () => !!context });
  let heard: boolean | null = null;
  void p.play(SET, { contextUri: context ?? null }).then((ok) => { heard = ok; });
  return { w, p, lines, heard: () => heard };
};

it('the phone\'s own sequence: the dropped play is sent once more, and the first set plays without a second press', async () => {
  const { w, lines, heard } = start();
  await pass(6_000);
  expect(heard()).toBe(true);
  expect(w.plays.map((x) => x.what)).toEqual([SET[0], SET[0]]);
  const gap = w.plays[1].at - w.plays[0].at;
  expect([gap >= 1_500, gap <= 2_600]).toEqual([true, true]);
  expect(lines).toEqual([
    'start sent index=0 by=uri track:aaaa',
    'start first index=0 ms=N track=other paused=true',
    'start answer index=0 ms=N ok=true code=',
    'start resend index=0 n=1 ms=N',
    'start answer index=0 ms=N ok=true code=',
    'start heard index=0',
  ]);
});

it('the song it had last still stands there, paused: the same', async () => {
  const { w, heard } = start((x) => { x.after = LAST; });
  await pass(6_000);
  expect([heard(), w.plays.length]).toEqual([true, 2]);
});

it('two resends at the most, inside the wait of today; then the set failed as today', async () => {
  const { w, lines, heard } = start((x) => { x.wakes = 99; });
  await pass(2_947 + 7_900);
  expect([heard(), w.plays.length]).toEqual([null, 3]);
  await pass(200);
  expect([heard(), w.plays.length]).toEqual([false, 3]);
  expect(lines.filter((l) => l.includes('resend'))).toEqual(['start resend index=0 n=1 ms=N', 'start resend index=0 n=2 ms=N']);
  await pass(60_000);
  expect(w.plays.length).toBe(3);
});

it('the third play is the one that is heard', async () => {
  const { w, heard } = start((x) => { x.wakes = 3; });
  await pass(9_000);
  expect([heard(), w.plays.length]).toEqual([true, 3]);
});

it('a play that worked is not sent again', async () => {
  const { w, heard } = start((x) => { x.wakes = 1; });
  await pass(20_000);
  expect([heard(), w.plays.length]).toEqual([true, 1]);
});

it.each([['still playing', false], ['paused again by the person', true]] as const)('another song was put on in Spotify meanwhile (%s): nothing is sent over it', async (_, paused) => {
  const { w } = start();
  await pass(2_947 + 1_200);
  w.person('spotify:track:mine1', false);
  if (paused) w.person('spotify:track:mine1', true);
  await pass(20_000);
  expect(w.plays.length).toBe(1);
});

it('our song stands there paused: it was taken, and is not sent again', async () => {
  const { w } = start((x) => { x.after = SET[0]; });
  await pass(20_000);
  expect(w.plays.length).toBe(1);
});

it('a song was on when the play was sent, and stands paused now: whose pause it was is not known, so nothing is sent', async () => {
  const w = new Cold(); w.linked = true; w.paused = false; w.after = LAST;
  const p = spotifyPlayer(w);
  w.tell();
  void p.play(SET);
  await pass(100);
  w.paused = true;
  await pass(20_000);
  expect(w.plays.length).toBe(1);
});

it('"pause" was pressed here while the song was on its way: nothing is sent again', async () => {
  const { w, p } = start();
  await pass(2_947 + 1_000);
  void p.pause();
  await pass(20_000);
  expect(w.plays.length).toBe(1);
});

it.each(['stop', 'dispose'] as const)('the set was ended (%s): nothing is sent again', async (how) => {
  const { w, p } = start();
  await pass(2_947 + 1_000);
  void p[how]!();
  await pass(20_000);
  expect(w.plays.length).toBe(1);
});

it('a newer set was started: only its own song is asked for', async () => {
  const { w, p } = start((x) => { x.wakes = 2; });
  await pass(2_947 + 1_000);
  void p.play([SET[1]]);
  await pass(20_000);
  expect(w.plays.map((x) => x.what)).toEqual([SET[0], SET[1]]);
});

it('Spotify took the play and told nothing since: it may only be slow, and a second play would make it start over', async () => {
  const { w, heard } = start((x) => { x.tell = () => undefined; });
  await pass(7_000);
  expect([heard(), w.plays.length]).toEqual([null, 1]);
});

it('Spotify refused the play, or never answered it: as today, nothing is sent again', async () => {
  const no = start((x) => { x.refuses = true; });
  await pass(20_000);
  expect([no.heard(), no.w.plays.length]).toEqual([false, 1]);
  const deaf = start((x) => { x.answers = false; });
  await pass(20_000);
  expect([deaf.heard(), deaf.w.plays.length]).toEqual([false, 1]);
});

it('the resend alone is refused: the wait still decides', async () => {
  const { w, heard } = start((x) => { x.refusesAgain = true; });
  await pass(2_947 + 4_000);
  expect([heard(), w.plays.length]).toEqual([null, 2]);
  w.person(SET[0], false);
  await pass(0);
  expect(heard()).toBe(true);
});

it('a set asked for by its place in the playlist is asked for again by its place', async () => {
  const { w, heard } = start(undefined, LIST);
  await pass(6_000);
  expect(heard()).toBe(true);
  expect(w.plays.map((x) => x.what)).toEqual([`${LIST}#0`, `${LIST}#0`]);
});

it('by its place and then by its URI: two resends in all', async () => {
  const { w, heard } = start((x) => { x.wakes = 99; }, LIST);
  await pass(30_000);
  expect(heard()).toBe(false);
  expect(w.plays.map((x) => x.what)).toEqual([`${LIST}#0`, `${LIST}#0`, `${LIST}#0`, SET[0]]);
});

it('Spotify was closed after a set and opened cold for the next one: what it played before does not count', async () => {
  const { w, p } = start((x) => { x.wakes = 1; });
  await pass(5_000);
  w.linked = false; w.uri = LAST; w.paused = true; w.plays = []; w.wakes = 2;
  let heard: boolean | null = null;
  void p.play(SET).then((ok) => { heard = ok; });
  await pass(6_000);
  expect([heard, w.plays.length]).toEqual([true, 2]);
});
