// The small pebbles of the prototype are the components lane's `MiniPebble` and `Avatar` (design/pg/components/Orb). This file
// keeps the pages' call shape: a moment's pebble from its taps (a tap's x is valence, y arousal), and the avatar button that
// opens "you" with the account's letter (`AV`, L443). The pebble has no link to any body signal (DEC-207).
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Avatar, MiniPebble as OrbPebble, useUi } from '../../../app/ui/primitives';
import type { Tap } from '../../../net/wire';

export function MiniPebble({ taps, size = 44, erased = false, testID = 'mini-pebble' }: { taps: readonly Tap[]; size?: number; erased?: boolean; testID?: string }) {
  return <OrbPebble points={taps.map((t) => ({ valence: t.x, arousal: t.y }))} sizeDp={size} erased={erased} testID={testID} />;
}

/** The account's letter on the avatar: the first letter of the signed-in email, else the prototype's own "ד" / "D". */
export const avatarLetter = (email: string | null | undefined, lang: 'he' | 'en'): string => (email && /\S/.test(email) ? email.trim()[0].toUpperCase() : lang === 'he' ? 'ד' : 'D');

export function AvatarButton() {
  const tr = useT();
  const a = useActions();
  const { lang } = useUi();
  const email = useApp(useShallow((s) => s.session?.email ?? null));
  return <Avatar testID="avatar" initial={avatarLetter(email, lang)} accessibilityLabel={tr('play.you')} onPress={() => a.go('you')} />;
}
