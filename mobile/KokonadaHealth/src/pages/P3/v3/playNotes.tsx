// The notes under the title of the playing screen when the music is not simply playing (prototype V.playing, L538): playback stopped
// on this phone, an outside pause, the strap gone, the song loading. The state says which (`playIssue`, `extKind`, state/v3/playNote.ts,
// only what the player, the phone and the strap really told it); the words are here. A note is words and, where the prototype has one, one
// button. No health data, no motion. Another Spotify account has no note: nothing on the phone names the account.
import React from 'react';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Note, QuietButton } from '../../../app/ui/primitives';
import type { StrKey } from '../../../i18n/v3/t';
import type { ExtKind, PlayIssue } from '../../../state/v3/playNote';

export function usePlayIssue(): { issue: PlayIssue | null; ext: ExtKind | null } {
  const issue = useApp((s) => s.playIssue);
  const ext = useApp((s) => s.extKind);
  return { issue, ext };
}

/** The states where the music has stopped: the middle button is "play" (prototype STOP(), L925). */
export const isStopped = (issue: PlayIssue | null): boolean => issue === 'fail' || issue === 'ext' || issue === 'device' || issue === 'spclosed';

export const noteKeyOf = (issue: PlayIssue, ext: ExtKind | null): { text: StrKey; go: StrKey | null } | null => {
  switch (issue) {
    case 'fail': return { text: 'play.fail', go: 'play.fail.go' };
    case 'device': return { text: 'play.device', go: 'play.device.go' };
    case 'spclosed': return { text: 'play.spclosed', go: 'play.spclosed.go' };
    case 'source': return { text: 'play.source', go: 'play.source.go' };
    case 'ext': return ext === 'long' ? { text: 'play.ext.long', go: null } : { text: `play.ext.${ext ?? 'out'}`, go: 'play.ext.go' };
    case 'buffer': return null;
  }
};

/** The note of the current issue, with its one button: continue here, or reconnect the strap. After a long pause the set is over: words only. */
export function PlayIssueNote({ issue, ext }: { issue: PlayIssue; ext: ExtKind | null }) {
  const tr = useT();
  const a = useActions();
  const k = noteKeyOf(issue, ext);
  if (!k) return null;
  const go = () => { if (issue === 'source') void a.strapLink(); else void a.resume(); };
  return (
    <Note testID="play-note" action={k.go ? <QuietButton testID="play-note-go" label={tr(k.go)} onPress={go} /> : undefined}>{tr(k.text)}</Note>
  );
}
