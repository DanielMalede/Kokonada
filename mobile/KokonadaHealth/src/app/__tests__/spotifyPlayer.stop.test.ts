// MB-498: ending a set when Spotify does not pause. App Remote drops about every ten minutes, so the first pause can be refused
// while the music plays on: the link is opened again and the pause is asked for once more. MB-497: the lines of one start.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

const URIS = ['spotify:track:aaaa1111', 'spotify:track:bbbb2222'];
const tick = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

/** Spotify and its link: the music goes on without the link, a command without it is refused, a connect starts nothing. */
class Remote implements RemoteLike {
  current: string | null = null;
  paused = true;
  up = false;
  /** Spotify cannot be reached any more. */
  away = false;
  /** Pauses Spotify still refuses although the link is up. */
  refusals = 0;
  silent = false;
  gate: Promise<void> | null = null;
  asked: string[] = [];
  private cbs = new Set<(s: RemoteState) => void>();
  private closed = new Set<() => void>();
  tell() { if (this.up) this.cbs.forEach((c) => c({ trackUri: this.current, isPaused: this.paused, positionMs: 1_000, durationMs: 180_000 })); }
  private need() { if (!this.up) throw Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' }); }
  async isConnected() { return this.up; }
  async connect() {
    this.asked.push('connect');
    if (this.gate) await this.gate;
    if (this.away) throw new Error('no Spotify');
    this.up = true;
  }
  async playUri(uri: string) { this.asked.push('play'); this.need(); this.current = this.silent ? null : uri; this.paused = this.silent; this.tell(); }
  async pause() {
    this.asked.push('pause');
    this.need();
    if (this.refusals > 0) { this.refusals -= 1; throw Object.assign(new Error('refused'), { code: 'CONNECTION_FAILED' }); }
    this.paused = true;
    this.tell();
  }
  async resume() { this.asked.push('resume'); this.need(); this.paused = false; this.tell(); }
  async getPlayerState() { this.need(); return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
  onClosed(cb: () => void) { this.closed.add(cb); return () => { this.closed.delete(cb); }; }
  close() { this.up = false; this.paused = true; this.current = null; this.closed.forEach((cb) => cb()); }
}

async function playing(trace?: (l: string) => void) {
  const remote = new Remote();
  const player = spotifyPlayer(remote, { trace });
  expect(await player.play(URIS)).toBe(true);
  remote.asked = [];
  return { remote, player };
}

describe('ending a set', () => {
  it('Spotify pauses: asked once, no link is opened', async () => {
    const { remote, player } = await playing();
    await player.stop();
    expect([remote.paused, remote.asked]).toEqual([true, ['pause']]);
  });

  it('the link had dropped: it is opened again and the music is paused, with nothing started', async () => {
    const { remote, player } = await playing();
    remote.up = false;
    await expect(player.stop()).resolves.toBeUndefined();
    expect([remote.paused, remote.asked]).toEqual([true, ['pause', 'connect', 'pause']]);
  });

  it('refused twice: the stop says it was not done, and does not try for ever', async () => {
    const { remote, player } = await playing();
    remote.refusals = 5;
    await expect(player.stop()).rejects.toMatchObject({ code: 'CONNECTION_FAILED' });
    expect([remote.paused, remote.asked]).toEqual([false, ['pause', 'pause']]);
  });

  it('Spotify cannot be reached: the stop says it was not done', async () => {
    const { remote, player } = await playing();
    remote.up = false;
    remote.away = true;
    await expect(player.stop()).rejects.toThrow();
    expect(remote.asked).toEqual(['pause', 'connect']);
  });

  it('a stop after one that was not done still tries, and pauses it when Spotify is back', async () => {
    const { remote, player } = await playing();
    remote.up = false;
    remote.away = true;
    await expect(player.stop()).rejects.toThrow();
    remote.away = false;
    await expect(player.stop()).resolves.toBeUndefined();
    expect(remote.paused).toBe(true);
  });

  it('a second stop while the first tries again: both end, and the music is paused', async () => {
    const { remote, player } = await playing();
    let open: () => void = () => undefined;
    remote.gate = new Promise((r) => { open = r; });
    remote.up = false;
    const first = player.stop();
    await tick();
    const second = player.stop();
    open();
    await first;
    await second;
    expect(remote.paused).toBe(true);
  });

  it('a new set started while the link was opening is not paused by the old stop', async () => {
    const { remote, player } = await playing();
    let open: () => void = () => undefined;
    remote.gate = new Promise((r) => { open = r; });
    remote.up = false;
    const old = player.stop();
    await tick();
    const next = player.play([URIS[1]]);
    open();
    await old;
    expect(await next).toBe(true);
    await tick();
    expect([remote.current, remote.paused, remote.asked.filter((a) => a === 'pause')]).toEqual([URIS[1], false, ['pause']]);
  });

  it('nothing of ours was on (no set, or Spotify was closed): a refused pause is no failure and opens no Spotify', async () => {
    const none = new Remote();
    await expect(spotifyPlayer(none).stop()).resolves.toBeUndefined();
    const { remote, player } = await playing();
    await player.pause();
    remote.close();
    await tick();
    remote.asked = [];
    await expect(player.stop()).resolves.toBeUndefined();
    expect([none.asked, remote.asked]).toEqual([['pause'], ['pause']]);
  });
});

describe('the lines of a start and a stop (development builds)', () => {
  it('a start that is heard, and a stop that had to try twice', async () => {
    const lines: string[] = [];
    const { remote, player } = await playing((l) => lines.push(l.replace(/ms=\d+/, 'ms=N')));
    remote.up = false;
    await player.stop();
    expect(lines.filter((l) => /^(start|stop)/.test(l))).toEqual([
      'start sent index=0 by=uri track:aaaa',
      'start first index=0 ms=N track=asked paused=false',
      'start heard index=0',
      'stop pause ok=false code=CONNECTION_FAILED',
      'stop link ok=true code=',
      'stop pause again ok=true code=',
    ]);
    expect(lines.join(' ')).not.toContain('aaaa1');
  });

  it('a start Spotify took and stayed silent on: its first state, the end of the wait, the read and the verdict', async () => {
    jest.useFakeTimers();
    try {
      const remote = new Remote();
      remote.silent = true;
      const lines: string[] = [];
      const p = spotifyPlayer(remote, { trace: (l) => lines.push(l.replace(/ms=\d+/, 'ms=N')) }).play(URIS);
      await jest.advanceTimersByTimeAsync(9_000);
      expect(await p).toBe(false);
      expect(lines.filter((l) => l.startsWith('start'))).toEqual([
        'start sent index=0 by=uri track:aaaa',
        'start first index=0 ms=N track=none paused=true',
        'start answer index=0 ms=N ok=true code=',
        'start wait over index=0 ms=N',
        'start read index=0 ms=N track=none paused=true',
        'start failed index=0',
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});
