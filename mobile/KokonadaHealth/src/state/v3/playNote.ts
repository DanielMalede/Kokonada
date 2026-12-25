// Why the music is not simply playing (prototype V.playing, L538, L1244), from what this phone really saw. The words are the
// screen's (src/pages/P3/v3/playNotes.tsx). The prototype has more causes than App Remote or Android tell this app; those are
// left out, never guessed: another device (MB-597), Spotify closed (MB-596), another account (MB-598), and a call, headphones
// or another app behind an outside pause (MB-595), which reads as "stopped outside Kokonada".
import type { PlayerSound } from '../../app/ports/player';
import type { SetPhase } from './setMachine';

/** fail: the song could not be started here; buffer: it is being started; ext: a pause this app did not make; source: the strap is gone. */
export type PlayIssue = 'fail' | 'buffer' | 'ext' | 'source';
/** out: paused outside Kokonada; long: the set ended after a long pause (P-11). */
export type ExtKind = 'out' | 'long';
export type PlayNote = { playIssue: PlayIssue | null; extKind: ExtKind | null };

export function playNoteOf(s: {
  phase: SetPhase; sound: PlayerSound;
  /** An outside pause goes on. */ paused: boolean;
  /** The pause timer ended this set. */ longEnd: boolean;
  /** The strap gave readings in this set and is silent since. */ strapGone: boolean;
}): PlayNote {
  const say = (playIssue: PlayIssue | null, extKind: ExtKind | null = null): PlayNote => ({ playIssue, extKind });
  if (s.phase === 'ended' && s.longEnd) return say('ext', 'long');
  if (s.phase !== 'playing') return say(null);
  if (s.sound === 'loading') return say('buffer');
  if (s.sound === 'stopped') return say('fail');
  if (s.paused) return say('ext', 'out');
  return say(s.strapGone ? 'source' : null);
}
