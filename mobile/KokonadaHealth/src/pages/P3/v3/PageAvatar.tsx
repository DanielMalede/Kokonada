// The avatar button of the four pages' title rows: the shared `Avatar` with the account's letter (the first letter of the signed-in
// email, else the prototype's own "ד" / "D") that opens "you" (`AV`, L443); and the shared mini pebble's points from a moment's taps
// (a tap's x is valence, y arousal). The pebble has no link to any body signal (DEC-207).
import React from 'react';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Avatar, useUi } from '../../../app/ui/primitives';
import type { Tap } from '../../../net/wire';

export const pointsOf = (taps: readonly Tap[]) => taps.map((t) => ({ valence: t.x, arousal: t.y }));

export const avatarLetter = (email: string | null | undefined, lang: 'he' | 'en'): string => (email && /\S/.test(email) ? email.trim()[0].toUpperCase() : lang === 'he' ? 'ד' : 'D');

export function AvatarButton() {
  const tr = useT();
  const a = useActions();
  const { lang } = useUi();
  const email = useApp((s) => s.session?.email ?? null);
  return <Avatar testID="avatar" initial={avatarLetter(email, lang)} accessibilityLabel={tr('play.you')} onPress={() => a.go('you')} />;
}
