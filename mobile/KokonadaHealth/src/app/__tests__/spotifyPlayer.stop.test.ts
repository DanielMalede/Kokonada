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
  /** App Remote drops just as this pause is asked for. */
  drops = false;
  /** Pauses that are taken and never answered. */
  hangs = 0;
  position = 1_000;
  silent = false;
  gate: Promise<void> | null = null;
  asked: string[] = [];
  private cbs = new Set<(s: RemoteState) => void>();
  private closed = new Set<() => void>();
  tell() { if (this.up) this.cbs.forEach((c) => c({ trackUri: this.current, isPaused: this.paused, positionMs: this.position, durationMs: 180_000 })); }
  private need() { if (!this.up) throw Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' }); }
  async isConnected() { return this.up; }
  async connect() {
    this.asked.push('connect');
    if (this.gate) await this.gate;
    if (this.away) throw new Error('no Spotify');
    this.up = true;
    this.tell(); // as App Remote does when its state stream opens
  }
  async playUri(uri: string) { this.asked.push('play'); this.need(); this.current = this.silent ? null : uri; this.paused = this.silent; this.tell(); }
  async pause() {
    this.asked.push('pause');
    if (this.drops) { this.drops = false; this.up = false; }
    this.need();
    if (this.hangs > 0) { this.hangs -= 1; return new Promise<never>(() => undefined); }
    if (this.refusals > 0) { this.refusals -= 1; throw Object.assign(new Error('refused'), { code: 'CONNECTION_FAILED' }); }
    this.paused = true;
    this.tell();
  }
  async resume() { this.asked.push('resume'); this.need(); this.paused = false; this.tell(); }
  /** Spotify does not say what it plays. */
  mute = false;
  async getPlayerState() { this.need(); if (this.mute) throw new Error('no answer'); return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
  onDropped(cb: () => void) { this.closed.add(cb); return () => { this.closed.delete(cb); }; }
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

  it('the link dropped before the last song ended, and Spotify went on unseen: the stop opens the link and pauses it', async () => {
    const { remote, player } = await playing();
    remote.position = 178_000; remote.tell();
    remote.up = false;
    remote.current = 'spotify:track:radio';
    await expect(player.stop()).resolves.toBeUndefined();
    expect([remote.current, remote.paused, remote.asked]).toEqual(['spotify:track:radio', true, ['pause', 'connect', 'pause']]);
  });

  describe('the link was lost, and what plays is looked at before the second pause (MB-890)', () => {
    /** As the real module: a connect resolves before the first report comes. */
    const lost = async () => { const x = await playing(); x.remote.up = false; x.remote.tell = () => undefined; return x; };

    it('a song that is not of the set, in the middle of ours, was started by the person: it plays on', async () => {
      const { remote, player } = await lost();
      remote.current = 'spotify:track:mine';
      await expect(player.stop()).resolves.toBeUndefined();
      expect([remote.current, remote.paused, remote.asked]).toEqual(['spotify:track:mine', false, ['pause', 'connect']]);
    });

    it('a song of the set is paused, the one that was on or another', async () => {
      for (const uri of URIS) {
        const { remote, player } = await lost();
        remote.current = uri;
        await player.stop();
        expect([remote.paused, remote.asked]).toEqual([true, ['pause', 'connect', 'pause']]);
      }
    });

    it('Spotify stands still already: nothing more is asked of it', async () => {
      const { remote, player } = await lost();
      remote.paused = true;
      await expect(player.stop()).resolves.toBeUndefined();
      expect(remote.asked).toEqual(['pause', 'connect']);
    });

    it('Spotify does not say what plays: nothing is paused blindly, and the stop says it was not done', async () => {
      const { remote, player } = await lost();
      remote.mute = true;
      await expect(player.stop()).rejects.toThrow();
      expect([remote.paused, remote.asked]).toEqual([false, ['pause', 'connect']]);
    });

    it('our song ends while the link is opening: what Spotify went on to by itself is paused', async () => {
      jest.useFakeTimers();
      try {
        const { remote, player } = await playing();
        remote.position = 175_000; remote.tell();
        remote.up = false; remote.tell = () => undefined;
        remote.gate = new Promise((r) => { setTimeout(() => { remote.current = 'spotify:track:radio'; r(); }, 6_000); });
        const stopped = player.stop();
        await jest.advanceTimersByTimeAsync(7_000);
        await stopped;
        expect([remote.paused, remote.asked]).toEqual([true, ['pause', 'connect', 'pause']]);
      } finally { jest.useRealTimers(); }
    });
  });

  it('a stop that was not done, then a new set whose link does not open: the next stop still pauses the old song', async () => {
    const { remote, player } = await playing();
    remote.up = false;
    remote.away = true;
    await expect(player.stop()).rejects.toThrow();
    expect(await player.play([URIS[1]])).toBe(false);
    remote.asked = [];
    await expect(player.stop()).rejects.toThrow();
    remote.away = false;
    await expect(player.stop()).resolves.toBeUndefined();
    expect([remote.current, remote.paused, remote.asked]).toEqual([URIS[0], true, ['pause', 'connect', 'pause', 'connect', 'pause']]);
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

describe('the last song ends and Spotify is not paused (MB-849)', () => {
  const RADIO = 'spotify:track:radio';
  const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
  async function lastSong() {
    const remote = new Remote();
    const player = spotifyPlayer(remote);
    let told = 0;
    player.watchPlaysOn!(() => { told += 1; });
    expect(await player.play([URIS[0]])).toBe(true);
    remote.asked = [];
    /** Our song ran out and Spotify went on to a song of its own. */
    const autoplay = () => { remote.current = RADIO; remote.tell(); };
    return { remote, player, autoplay, told: () => told };
  }
  /** The first pause fails for want of a link, which opens again only when `open` is called. */
  async function linkOut() {
    const w = await lastSong();
    let open: () => void = () => undefined;
    w.remote.gate = new Promise((r) => { open = r; });
    w.remote.drops = true;
    w.autoplay();
    await settle();
    expect(w.remote.asked).toEqual(['pause', 'connect']);
    return { ...w, open };
  }

  it('the link dropped: it is opened again and the song Spotify went on to is paused', async () => {
    const { remote, autoplay, told } = await lastSong();
    remote.drops = true;
    autoplay();
    await settle();
    expect([remote.current, remote.paused, remote.asked, told()]).toEqual([RADIO, true, ['pause', 'connect', 'pause'], 0]);
  });

  it('refused twice: told once, and not asked for ever', async () => {
    const { remote, autoplay, told } = await lastSong();
    remote.refusals = 5;
    autoplay();
    await settle();
    expect([remote.paused, remote.asked, told()]).toEqual([false, ['pause', 'pause'], 1]);
  });

  it('Spotify cannot be reached: told', async () => {
    const { remote, autoplay, told } = await lastSong();
    remote.drops = true;
    remote.away = true;
    autoplay();
    await settle();
    expect([remote.asked, told()]).toEqual([['pause', 'connect'], 1]);
  });

  it('a pause that is never answered is asked for once more', async () => {
    jest.useFakeTimers();
    try {
      const { remote, autoplay, told } = await lastSong();
      remote.hangs = 1;
      autoplay();
      await jest.advanceTimersByTimeAsync(6_000);
      expect([remote.paused, remote.asked, told()]).toEqual([true, ['pause', 'pause'], 0]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('the person started another song in Spotify meanwhile: it is left alone, and nothing is said', async () => {
    const { remote, open, told } = await linkOut();
    remote.current = 'spotify:track:mine';
    open();
    await settle();
    expect([remote.current, remote.paused, remote.asked, told()]).toEqual(['spotify:track:mine', false, ['pause', 'connect'], 0]);
  });

  it('a new set started meanwhile: it plays on', async () => {
    const { remote, player, open, told } = await linkOut();
    const next = player.play([URIS[1]]);
    open();
    expect(await next).toBe(true);
    await settle();
    expect([remote.current, remote.paused, remote.asked.filter((a) => a === 'pause'), told()]).toEqual([URIS[1], false, ['pause'], 0]);
  });

  it('the last song stands still at its end (Autoplay is off): a refused pause is no failure and opens nothing', async () => {
    const { remote, told } = await lastSong();
    remote.paused = true;
    remote.position = 180_000;
    remote.refusals = 5;
    remote.tell();
    await settle();
    expect([remote.asked, told()]).toEqual([['pause'], 0]);
  });

  it('"next" past the last song with the link down: our song is paused', async () => {
    const { remote, player, told } = await lastSong();
    remote.up = false;
    await player.next();
    await settle();
    expect([remote.current, remote.paused, remote.asked, told()]).toEqual([URIS[0], true, ['pause', 'connect', 'pause'], 0]);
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
