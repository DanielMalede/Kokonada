// A stateful fake of the player port (Spotify App Remote behind src/app/ports/player.ts): it holds the queue,
// the index and play/pause, and reports each change with its cause the way subscribeToPlayerState does — the
// phone owns the track boundary (socket.md rule 3). Not a test file (under __fixtures__).
import type { PlayerPort, PlayerState, BoundaryCauseOrNull } from '../../../../app/ports/player';

export class FakePlayer implements PlayerPort {
  uris: string[] = [];
  index = -1;
  playing = false;
  refuse = false;
  private subs = new Set<(s: PlayerState, cause: BoundaryCauseOrNull) => void>();

  private emit(cause: BoundaryCauseOrNull) {
    const s: PlayerState = { index: this.index, playing: this.playing, msToTrackEnd: 120_000, count: this.uris.length };
    this.subs.forEach((cb) => cb(s, cause));
  }

  async play(uris: string[]) {
    if (this.refuse) return false;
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
  async stop() { this.playing = false; this.uris = []; this.index = -1; this.emit(null); }
  /** The current track ends on its own. */
  finishTrack() { this.index += 1; this.emit('natural'); }

  /** How many listeners are subscribed (RA-7: a disposed store leaves none). */
  listeners() { return this.subs.size; }

  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void) {
    this.subs.add(cb);
    return () => { this.subs.delete(cb); };
  }
}
