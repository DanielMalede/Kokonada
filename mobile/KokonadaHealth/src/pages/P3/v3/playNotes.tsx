// The notes under the title of the playing screen when the music is not simply playing (prototype V.playing, L538): playback stopped
// on this phone, playing on another device, Spotify closed, another Spotify account, the strap gone, an outside pause, the song
// loading; plus the line when Android stopped the app in the background (BNR, L929). The state lane adds the four fields that
// say which one (requests.md: `playIssue`, `extKind`, `bleWarm`, `bgKilled`); this file reads them through one typed adapter so
// the screens compile before and after. A note is words and, where the prototype has one, one button. No health data, no motion.
import React from 'react';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Note, QuietButton } from '../../../app/ui/primitives';
import type { StrKey } from '../../../i18n/v3/t';

export type PlayIssue = 'fail' | 'device' | 'spclosed' | 'acct' | 'source' | 'buffer' | 'ext';
export type ExtKind = 'call' | 'ear' | 'app' | 'out' | 'long';

/** The four fields as the state lane names them; absent today, so every one reads as "nothing to say". */
type NoteFields = { playIssue?: PlayIssue | null; extKind?: ExtKind | null; bleWarm?: boolean; bgKilled?: boolean };

export function usePlayIssue(): { issue: PlayIssue | null; ext: ExtKind | null } {
  const issue = useApp((s) => (s as unknown as NoteFields).playIssue ?? null);
  const ext = useApp((s) => (s as unknown as NoteFields).extKind ?? null);
  return { issue, ext };
}
export const useBleWarm = (): boolean => useApp((s) => (s as unknown as NoteFields).bleWarm === true);
export const useBgKilled = (): boolean => useApp((s) => (s as unknown as NoteFields).bgKilled === true);

/** The states where the music has stopped: the middle button is "play" and says "continue here" (prototype STOP(), L925). */
export const isStopped = (issue: PlayIssue | null): boolean => issue !== null && issue !== 'buffer' && issue !== 'source';

export const noteKeyOf = (issue: PlayIssue, ext: ExtKind | null): { text: StrKey; go: StrKey | null } | null => {
  switch (issue) {
    case 'fail': return { text: 'play.fail', go: 'play.fail.go' };
    case 'device': return { text: 'play.device', go: 'play.device.go' };
    case 'spclosed': return { text: 'play.spclosed', go: 'play.spclosed.go' };
    case 'acct': return { text: 'play.acct', go: 'play.acct.go' };
    case 'source': return { text: 'play.source', go: 'play.source.go' };
    case 'ext': return { text: `play.ext.${ext ?? 'out'}` as StrKey, go: ext === 'long' ? null : 'play.ext.go' };
    case 'buffer': return null;
  }
};

/** The note of the current issue, with its one button: continue here, play here, open Spotify again or reconnect the strap. */
export function PlayIssueNote({ issue, ext, uri }: { issue: PlayIssue; ext: ExtKind | null; uri: string | null }) {
  const tr = useT();
  const a = useActions();
  const k = noteKeyOf(issue, ext);
  if (!k) return null;
  const go = () => {
    if (issue === 'acct') void a.spotifyOpenApp(uri ?? undefined);
    else if (issue === 'source') void a.strapLink();
    else void a.resume();
  };
  return (
    <Note testID="play-note" action={k.go ? <QuietButton testID="play-note-go" label={tr(k.go)} onPress={go} /> : undefined}>{tr(k.text)}</Note>
  );
}

/** Android stopped the app in the background: no offers came, the set played as built; "לסוללה" opens the phone's settings for the app. */
export function BgKilledNote() {
  const tr = useT();
  const a = useActions();
  return (
    <Note testID="play-bgkilled" action={<QuietButton testID="play-bgkilled-go" label={tr('play.bgKilled.go')} onPress={() => { void a.openPhoneSettings(); }} />}>{tr('play.bgKilled')}</Note>
  );
}
