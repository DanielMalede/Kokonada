// A stateful fake of the player port (Spotify App Remote behind src/app/ports/player.ts): it holds the queue,
// the index and play/pause, and reports each change with its cause the way subscribeToPlayerState does — the
// phone owns the track boundary (socket.md rule 3). Not a test file (under __fixtures__).
import type { PlayerPort, PlayerState, BoundaryCauseOrNull, PlayerLink } from '../../../../app/ports/player';

export class FakePlayer implements PlayerPort {
  uris: string[] = [];
  index = -1;
  playing = false;
  refuse = false;
  /** RA-27: Spotify accepts the play and stays silent (the owner's phone): no start is heard, play is false. */
  silent = false;
  private subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();

  /** Spotify's own position and length of the track; null: this report did not carry them. */
  clock: { positionMs: number; durationMs: number } | null = null;
  private emit(cause: BoundaryCauseOrNull) {
    const s: PlayerState = { index: this.index, playing: this.playing, msToTrackEnd: 120_000, count: this.uris.length, ...(this.clock ?? {}) };
    this.subs.forEach((cb) => cb(s, cause));
  }

  /** MB-478: the link to Spotify; a silent connect cannot sign in, a pressed one can. Not 'connected': play refuses. */
  link: PlayerLink = 'connected';
  connects: boolean[] = [];
  /** The person leaves Spotify's sign-in screen without signing in: the pressed connect stays needs_sign_in. */
  signInCompletes = true;
  /** A connect waits for this (Spotify waking takes time on a phone). */
  connectGate: Promise<void> | null = null;
  async connect(o: { interactive: boolean }): Promise<PlayerLink> {
    this.connects.push(o.interactive);
    if (this.connectGate) await this.connectGate;
    if (this.link === 'needs_sign_in' && o.interactive && this.signInCompletes) this.link = 'connected';
    return this.link;
  }

  /** RA-37: how long Spotify takes to be heard playing a started track (the adapter's wait, START_HEARD_MS at most). */
  heardDelayMs = 0;
  /** RA-37: each play (and stop) takes a number; a play a newer one superseded while it waited answers false. */
  private seq = 0;
  async play(uris: string[]) {
    const mine = ++this.seq;
    if (this.refuse || this.silent || this.link !== 'connected') return false;
    if (this.heardDelayMs) await new Promise((r) => setTimeout(r, this.heardDelayMs));
    if (mine !== this.seq) return false;
    this.uris = uris.slice();
    this.index = 0;
    this.playing = true;
    this.emit(null);
    return true;
  }
  /** App Remote lost its link to Spotify: pause and resume reject, and nothing changes. */
  controlsFail = false;
  async pause() { if (this.controlsFail) throw new Error('remote disconnected'); this.playing = false; this.emit(null); }
  async resume() { if (this.controlsFail) throw new Error('remote disconnected'); this.playing = true; this.emit(null); }
  async next() { if (this.index < this.uris.length) { this.index += 1; this.emit('skip'); } }
  async previous() { if (this.index > 0) { this.index -= 1; this.emit('previous'); } }
  async stop() { this.seq += 1; this.playing = false; this.uris = []; this.index = -1; this.emit(null); }
  /** The current track ends on its own. */
  finishTrack() { this.index += 1; this.emit('natural'); }

  /** How many listeners are subscribed (RA-7: a disposed store leaves none). */
  listeners() { return this.subs.size; }

  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void) {
    this.subs.add(cb);
    return () => { this.subs.delete(cb); };
  }
}
