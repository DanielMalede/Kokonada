// MB-625 (S-14, architect P5; the owner's ruling of 22 Dec wires heart-rate learning in the new design): the v3 app's
// heart-rate sender. Its readers on the server are the offer engine and the body state (setBus 'hr_sample') and the
// heart-rate learning tap (hrLearnTap); none of them shapes a generation (DEC-208). With the server's flags off they
// ignore what comes, and nothing here waits for an answer, so nothing reaches the screen.
//
// A sample goes out only while ALL of these hold at the moment it would be sent:
//   • the lane is armed: the account's opt-in on this phone, a current grant from a fresh server read, no owed
//     withdrawal (healthLane's verdict `open`); a withdrawal, a sign-out or a lost grant closes it;
//   • the session is still the account this socket was opened for;
//   • the health-read gate is open (`other`; Health Connect's read switch too for a Health Connect record);
//   • a set is playing: not before it, not after it, and not while it is paused, whatever paused it. After a pause
//     only a sample measured once the music plays again goes ("your heart rate is not kept during the pause");
//   • the socket is connected. A sample that cannot go out is dropped, never buffered: socket.io would hold an emit
//     made while disconnected and send it on the reconnect, which would replay a stale body (BE-619, BE-671).
// `sampleAt` is when the sample was measured (the strap's notification, the Health Connect record), never when it was
// sent. The rate is what the readers use: about one strap sample a second (the learning tap holds a 1 Hz window, the
// offer engine's strap freshness is 10 s); a Health Connect record once, while it is fresh for the server (P-05), read
// every HC_POLL_MS while a set plays and no strap spoke lately. Garmin Connect's records never come here: the Health
// Connect reader drops them (R-09). No heart rate is logged, thrown or reported from here.
//
// MB-629 (MB-627): between sets, the Body screen shows the body state "as a colour and a word" (the consent's why,
// consent.s.why.body), "while the app is open" (consent.s.when.body). While no set exists and the Body screen is in
// front (`bodyOpen`: the screen open and the app in the foreground), a fresh Health Connect record goes too, under
// every gate above but the playing set: read at once and every HC_POLL_MS. The strap does not: its row promises
// "live heart rate during a set" (connect.strap.sub). A paused set stops it as it stops the set's sending, and a
// record measured during a pause never goes, even once the set ended.
import type { BiometricPushPayload } from '../net/wire';
import type { PlayerPort } from './ports/player';
import type { StrapSample } from '../health/hrSampleTap';
import type { HealthReadKind } from '../health/healthReadGate';
import { strapWarming } from '../health/liveHrLimits';

export type HcSample = { bpm: number; at: number };
export type PlayingState = 'playing' | 'paused' | 'off';

/** Health Connect is read this often while a set plays (its records come every few minutes at best). */
export const HC_POLL_MS = 30_000;
/** The least time between two strap samples sent. A strap speaks about once a second, a little early or late: a limit
 *  of a full second would drop a reading that comes after 990 ms (MB-633). */
export const STRAP_MIN_GAP_MS = 800;
/** P-05 (HC_FRESH_S on the server): a Health Connect record older than this is not the body now. */
export const HC_FRESH_MS = 120_000;
/** P-04 (STRAP_FRESH_S on the server): while the strap spoke this recently, it is the live source. */
export const STRAP_FRESH_MS = 10_000;
/** The signal check: a gap longer than this between two readings of one link means the contact was lost. */
export const STRAP_SIGNAL_GAP_MS = 5_000;
/** A measuring time this far ahead of the phone's clock is not believed. */
const AHEAD_MS = 2_000;

export interface HrSendDeps {
  socket: { emit(event: 'biometric_push', payload: BiometricPushPayload): void; connected(): boolean };
  /** healthLane.verdict().state === 'open'. */
  armed(): boolean;
  subscribeArmed(cb: () => void): () => void;
  /** The session is still the account the socket belongs to. */
  account(): boolean;
  readAllowed(kind: HealthReadKind): boolean;
  playing: { current(): PlayingState; subscribe(cb: () => void): () => void };
  strap: { subscribe(cb: (s: StrapSample) => void): () => void };
  /** The newest Health Connect heart rate of any origin but Garmin Connect, behind the read gate. */
  latestHc(): Promise<HcSample | null>;
  /** MB-629: the Body screen is open with the app in the foreground. */
  bodyOpen?: { current(): boolean; subscribe(cb: () => void): () => void };
  now?: () => number;
}

export interface HrSend { stop(): void }

/** The set's playing state from the player port: a queue position in range and playing, paused, or no set. */
export function playingFrom(player: Pick<PlayerPort, 'subscribe'>): HrSendDeps['playing'] & { dispose(): void } {
  let state: PlayingState = 'off';
  const subs = new Set<() => void>();
  const un = player.subscribe((s) => {
    const live = s.count > 0 && s.index >= 0 && s.index < s.count;
    const next: PlayingState = !live ? 'off' : s.playing ? 'playing' : 'paused';
    if (next === state) return;
    state = next;
    [...subs].forEach((cb) => { try { cb(); } catch { /* one listener never stops the rest */ } });
  });
  return {
    current: () => state,
    subscribe: (cb) => { subs.add(cb); return () => { subs.delete(cb); }; },
    dispose: () => { un(); subs.clear(); },
  };
}

export function createHrSend(d: HrSendDeps): HrSend {
  const now = d.now ?? Date.now;
  let stopped = false;
  /** Samples measured before this are not sent: the end of the last pause (0 before any). */
  let cutoff = 0;
  /** The same for the strap. It moves back with a phone clock that was set back (MB-632): a strap reading is heard as
   *  it is measured. Health Connect's keeps `cutoff`: a record of the pause can be read long after it. */
  let strapCutoff = 0;
  let was: PlayingState = d.playing.current();
  let lastStrapSentAt = -Infinity;
  let lastHcAt = -Infinity;
  let link: number | null = null;
  let prevAt: number | null = null;
  let poll: ReturnType<typeof setInterval> | null = null;

  const safe = (f: () => boolean): boolean => { try { return f() === true; } catch { return false; } };
  const inSet = () => d.playing.current() === 'playing';
  const inBody = () => d.playing.current() === 'off' && !!d.bodyOpen && safe(() => d.bodyOpen!.current());
  const gates = (): boolean =>
    !stopped && safe(d.armed) && safe(d.account) && safe(() => d.readAllowed('other')) && safe(() => d.socket.connected());
  /** The set's own sending (the strap and Health Connect). */
  const open = (): boolean => gates() && inSet();
  /** Health Connect's sending: the set's, or the Body screen's between sets. */
  const openHc = (): boolean => gates() && (inSet() || inBody());

  const emit = (source: BiometricPushPayload['source'], bpm: number, at: number, settled: boolean) => {
    try {
      d.socket.emit('biometric_push', { source, raw: { bpm, sampleAt: new Date(at).toISOString(), settled } });
    } catch { /* a refused emit is a dropped sample; nothing of it is reported */ }
  };
  const measuredNow = (at: number, from = cutoff) => Number.isFinite(at) && at >= from && at <= now() + AHEAD_MS;
  /** Less than `ms` since `at`. A time that lies ahead is from before the clock was set back: it holds nothing back. */
  const within = (at: number, ms: number) => { const gap = now() - at; return gap >= 0 && gap < ms; };

  const onStrap = (s: StrapSample) => {
    // The signal check follows every reading of the link, sent or not.
    if (s.linkedAt !== link) { link = s.linkedAt; prevAt = null; }
    const steady = prevAt === null || (s.at >= prevAt && s.at - prevAt <= STRAP_SIGNAL_GAP_MS);
    prevAt = s.at;
    const t = now();
    if (t < strapCutoff) strapCutoff = t - AHEAD_MS;
    if (!open() || !measuredNow(s.at, strapCutoff)) return;
    if (within(lastStrapSentAt, STRAP_MIN_GAP_MS)) return;
    lastStrapSentAt = t;
    emit('ble_strap', s.bpm, s.at, steady && !strapWarming(s));
  };

  const readHc = async () => {
    if (!openHc() || !safe(() => d.readAllowed('healthConnect'))) return;
    if (within(lastStrapSentAt, STRAP_FRESH_MS)) return; // the strap is the live source
    let r: HcSample | null = null;
    try { r = await d.latestHc(); } catch { r = null; }
    if (!r || !openHc() || !safe(() => d.readAllowed('healthConnect'))) return;
    if (lastHcAt > now() + AHEAD_MS) lastHcAt = -Infinity; // sent before the clock was set back
    if (!(r.at > lastHcAt) || !measuredNow(r.at) || now() - r.at > HC_FRESH_MS) return;
    lastHcAt = r.at;
    // `settled` is the strap's warm-up and signal check (P-03); a Health Connect record has neither, and the server
    // reads it as settled by its source.
    emit('health_connect', r.bpm, r.at, false);
  };

  let bodyWas = false;
  const arm = () => {
    const body = inBody();
    const on = !stopped && (inSet() || body) && safe(d.armed) && safe(d.account);
    if (on && !poll) poll = setInterval(() => { void readHc(); }, HC_POLL_MS);
    if (!on && poll) { clearInterval(poll); poll = null; }
    if (on && body && !bodyWas) void readHc(); // the Body screen opened: its word should not wait a poll
    bodyWas = on && body;
  };
  const onPlaying = () => {
    const next = d.playing.current();
    if (was === 'paused' && next !== 'paused') cutoff = strapCutoff = now(); // nothing measured during the pause goes
    was = next;
    arm();
  };

  const unStrap = d.strap.subscribe(onStrap);
  const unPlaying = d.playing.subscribe(onPlaying);
  const unArmed = d.subscribeArmed(arm);
  const unBody = d.bodyOpen?.subscribe(arm) ?? (() => undefined);
  arm();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      if (poll) clearInterval(poll);
      poll = null;
      unStrap();
      unPlaying();
      unArmed();
      unBody();
    },
  };
}
