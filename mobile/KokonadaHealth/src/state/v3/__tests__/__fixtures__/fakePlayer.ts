// A stateful fake of the player port (Spotify App Remote behind src/app/ports/player.ts): it holds the queue,
// the index and play/pause, and reports each change with its cause the way subscribeToPlayerState does — the
// phone owns the track boundary (socket.md rule 3). Not a test file (under __fixtures__).
import type { PlayerPort, PlayerState, BoundaryCauseOrNull, PlayerLink, PlayerSound } from '../../../../app/ports/player';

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
  /** MB-891: why the last start's own link was refused; null after a start that had its link, and as a new start begins. */
  private refusal: Exclude<PlayerLink, 'connected'> | null = null;
  startRefusal(): Exclude<PlayerLink, 'connected'> | null { return this.refusal; }
  /** A connect waits for this (Spotify waking takes time on a phone). */
  connectGate: Promise<void> | null = null;
  async connect(o: { interactive: boolean }): Promise<PlayerLink> {
    this.connects.push(o.interactive);
    if (this.connectGate) await this.connectGate;
    if (this.link === 'needs_sign_in' && o.interactive && this.signInCompletes) this.link = 'connected';
    if (this.link === 'connected') this.up = true;
    return this.link;
  }
  /** MB-896: whether a connect left the link open; let go of, it is closed unless a set plays. */
  up = false;
  release() { if (!this.playing) this.up = false; }

  /** RA-37: how long Spotify takes to be heard playing a started track (the adapter's wait, START_HEARD_MS at most). */
  heardDelayMs = 0;
  /** RA-37: each play (and stop) takes a number; a play a newer one superseded while it waited answers false. */
  private seq = 0;
  /** What each play was given as the set's playlist. */
  contexts: Array<string | null | undefined> = [];
  async play(uris: string[], opts: { contextUri?: string | null } = {}) {
    this.contexts.push(opts.contextUri);
    const mine = ++this.seq;
    this.refusal = this.link === 'connected' ? null : this.link;
    if (this.refuse || this.silent || this.link !== 'connected') return false;
    if (this.heardDelayMs) await new Promise((r) => setTimeout(r, this.heardDelayMs));
    if (mine !== this.seq) return false;
    this.uris = uris.slice();
    this.index = 0;
    this.playing = true;
    this.other = null;
    this.emit(null);
    return true;
  }
  /** App Remote lost its link to Spotify: pause and resume reject, and nothing changes. */
  controlsFail = false;
  /** What Spotify went over to while the app slept (nothing was told), until it is asked; 'no answer': it cannot be. */
  unheard: 'plays' | 'no answer' | null = null;
  asksPlays = 0;
  async playsNow() {
    this.asksPlays += 1;
    if (this.unheard === 'no answer') return null;
    if (this.unheard === 'plays') { this.unheard = null; this.playing = true; this.emit(null); }
    return this.playing;
  }
  /** The song Spotify plays for nobody here: an old run's, or the person's own. A start of ours replaces it. */
  other: string | null = null;
  /** Opening the link for it takes this long. */
  quietGate: Promise<void> | null = null;
  async quiet(uris: string[], still: () => boolean) {
    if (this.quietGate) await this.quietGate;
    if (!still()) return false;
    if (!this.playing && this.other && uris.includes(this.other)) this.other = null;
    return true;
  }
  async pause() { if (this.controlsFail) throw new Error('remote disconnected'); this.playing = false; this.emit(null); }
  async resume() {
    if (this.controlsFail) throw new Error('remote disconnected');
    this.resumes += 1;
    if (this.sound === 'stopped' && this.songFails) return; // the song is asked for again and still does not start
    this.playing = true; this.emit(null); this.hear('ok');
  }
  /** Like the adapter: "next" plays the next song, out of a pause too; past the last one nothing plays. */
  async next() {
    if (this.index >= this.uris.length) return;
    this.index += 1;
    const more = this.index < this.uris.length;
    this.playing = more && !this.songFails;
    this.emit('skip');
    this.hear(more && this.songFails ? 'stopped' : 'ok');
  }
  /** The next songs cannot be started (the adapter's START_HEARD_MS ran out). */
  songFails = false;
  private sound: PlayerSound = 'ok';
  private sounds = new Set<(s: PlayerSound) => void>();
  hear(s: PlayerSound) { if (s !== this.sound) { this.sound = s; this.sounds.forEach((cb) => cb(s)); } }
  private unpaused = new Set<() => void>();
  /** MB-849: the last song ended and Spotify did not pause. */
  playOnAfterEnd() { this.playsOn = true; this.unpaused.forEach((cb) => cb()); }
  watchPlaysOn(cb: () => void) { this.unpaused.add(cb); return () => { this.unpaused.delete(cb); }; }
  watchSound(cb: (s: PlayerSound) => void) { this.sounds.add(cb); return () => { this.sounds.delete(cb); }; }
  /** How many times the music was asked to go on where it is. */
  resumes = 0;
  /** What the phone knows of an outside pause (null: nothing), and how long ago it was told the pause came. */
  cause: 'call' | 'ear' | 'app' | null = null;
  causeAsked: number[] = [];
  async pauseCause(agoMs: number) { this.causeAsked.push(agoMs); return this.cause; }
  /** Spotify plays on another device and can be moved here, or refuses. */
  movable = true;
  async playHere() { if (!this.movable) return false; this.playing = true; this.emit(null); this.hear('ok'); return true; }
  /** Spotify's word on playing a whole song on demand (Premium); null: it did not say. */
  onDemand: boolean | null = null;
  private demands = new Set<(v: boolean | null) => void>();
  watchOnDemand(cb: (v: boolean | null) => void) { this.demands.add(cb); return () => { this.demands.delete(cb); }; }
  askOnDemand() { this.demands.forEach((cb) => cb(this.onDemand)); }
  async previous() { if (this.index > 0) { this.index -= 1; this.emit('previous'); } }
  /** MB-498: Spotify never pauses, so a stop ends the queue here, rejects, and the music goes on. */
  stopFails = false;
  /** Whether Spotify plays on after a stop it did not carry out. */
  playsOn = false;
  async stop() {
    this.seq += 1;
    this.playsOn = this.stopFails && (this.playing || this.playsOn);
    this.playing = false; this.uris = []; this.index = -1; this.emit(null);
    if (this.playsOn) throw new Error('Spotify did not pause');
  }
  /** Like the adapter: the song that plays, and those before it, are never replaced. */
  async replaceTail(fromIndex: number, uris: string[]): Promise<number | null> {
    if (this.index < 0 || this.index >= this.uris.length || fromIndex > this.uris.length) return null;
    const first = Math.max(fromIndex, this.index + 1);
    this.uris = this.uris.slice(0, first).concat(uris.slice(first - fromIndex));
    this.emit(null);
    return first;
  }
  /** Spotify went on to this place while the app slept: nothing was told until the app looks. */
  asleepAt: number | null = null;
  looks = 0;
  async look() {
    this.looks += 1;
    if (this.asleepAt === null || this.asleepAt === this.index) return;
    this.index = this.asleepAt;
    this.asleepAt = null;
    this.playing = this.index < this.uris.length;
    this.emit('natural');
  }
  /** The current track ends on its own. */
  finishTrack() { this.index += 1; this.emit('natural'); }

  /** How many listeners are subscribed (RA-7: a disposed store leaves none). */
  listeners() { return this.subs.size; }

  subscribe(cb: (s: PlayerState, cause: BoundaryCauseOrNull) => void) {
    this.subs.add(cb);
    return () => { this.subs.delete(cb); };
  }
}
