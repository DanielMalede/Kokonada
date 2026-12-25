// Why the music is not simply playing (prototype V.playing, L538, L1244), from what this phone really saw. The words are the
// screen's (src/pages/P3/v3/playNotes.tsx). A cause is named only when Spotify or Android proved it (docs/contracts/native.md
// N-12); an outside pause with no proven cause reads as "stopped outside Kokonada". Another account (MB-598) is left out:
// App Remote names no account.
import type { PauseCause } from '../../native';
import type { PlayerSound } from '../../app/ports/player';
import type { SetPhase } from './setMachine';

/**
 * fail: the song could not be started here; buffer: it is being started; ext: a pause this app did not make; source: the strap
 * is gone; device: Spotify plays on another device; spclosed: the Spotify app was closed and the music ended with it.
 */
export type PlayIssue = 'fail' | 'buffer' | 'ext' | 'source' | 'device' | 'spclosed';
/** call, ear (headphones out), app (another app started to play); out: outside Kokonada, no more is known; long: the set ended after a long pause (P-11). */
export type ExtKind = PauseCause | 'out' | 'long';
export type PlayNote = { playIssue: PlayIssue | null; extKind: ExtKind | null };

/**
 * Of several at once the first that holds: the set's end, a song on its way, a song that did not start, Spotify closed, another
 * device, the cause of the pause (the phone itself orders call, headphones, another app: PauseSignals.kt), and the strap last.
 */
export function playNoteOf(s: {
  phase: SetPhase; sound: PlayerSound;
  /** An outside pause goes on. */ paused: boolean;
  /** What the phone said stopped it. */ cause: PauseCause | null;
  /** The pause timer ended this set. */ longEnd: boolean;
  /** The strap gave readings in this set and is silent since. */ strapGone: boolean;
}): PlayNote {
  const say = (playIssue: PlayIssue | null, extKind: ExtKind | null = null): PlayNote => ({ playIssue, extKind });
  if (s.phase === 'ended' && s.longEnd) return say('ext', 'long');
  if (s.phase !== 'playing') return say(null);
  if (s.sound === 'loading') return say('buffer');
  if (s.sound === 'stopped') return say('fail');
  if (s.sound === 'closed') return say('spclosed');
  if (s.sound === 'elsewhere') return say('device');
  if (s.paused) return say('ext', s.cause ?? 'out');
  return say(s.strapGone ? 'source' : null);
}
