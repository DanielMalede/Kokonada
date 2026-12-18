// P9 the two lock surfaces. Both are ALWAYS neutral, never mood-tinted (contract amendment, designer review of
// #377): a mood colour here is visible to anyone near the phone.
//  - LockPreviewScreen (V.lock): what the lock-screen notification shows, from the set's state. It never shows a
//    state word, a heart-rate number or a track name.
//  - AppLockScreen (V.applock): "Kokonada is locked"; the phone's own prompt (fingerprint, face or screen lock) opens it
//    through the AppLock facade, which can never unlock by default (isSupported() is false until track 5).
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Pebble } from '../../../app/ui/Pebble';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';

export function LockPreviewScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, paused, offer } = useApp(useShallow((s) => ({ phase: s.set.phase, paused: !s.player.playing && s.set.phase === 'playing', offer: s.set.offer })));
  const inSet = phase === 'playing' || phase === 'ended';
  const line: StrKey = !inSet ? 'lock.remind' : paused ? 'lock.paused' : offer ? 'lock.continues' : 'lock.setOn';
  return (
    <ScreenFrame testID="lock">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Pebble face={{ kind: 'empty' }} size={30} legal />
      <Txt v="label" tone={2}>{tr('lock.date')}</Txt>
      <View style={{ gap: space.s8 }} testID="lock-card">
        <Txt v="body" bold>{tr(inSet ? 'lock.active' : 'lock.remind')}</Txt>
        <Txt v="label" tone={2}>{tr(inSet ? line : 'lock.remindTap')}</Txt>
      </View>
      {inSet ? <View style={{ gap: space.s4 }}><Txt v="label">{tr('lock.spotify')}</Txt><Txt v="caption" tone={2}>{tr('lock.spotifyOwn')}</Txt></View> : null}
      <Txt v="caption" tone={2}>{tr(inSet ? 'lock.setNote' : 'lock.remindNote')}</Txt>
    </ScreenFrame>
  );
}

export function AppLockScreen() {
  const tr = useT();
  const a = useActions();
  const playing = useApp((s) => s.set.phase === 'playing');
  const open = async () => {
    const r = await a.confirmDevice('unlock');
    if (r === 'error') a.openSheet({ kind: 'bio', for: 'unlock' });
  };
  return (
    <ScreenFrame testID="applock" scroll={false}>
      <Pebble face={{ kind: 'empty' }} size={84} legal />
      <Txt v="voiceM">{tr('applock.title')}</Txt>
      <Txt v="body" tone={2}>{tr('applock.sub')}{playing ? ` ${tr('applock.music')}` : ''}</Txt>
      <PrimaryButton label={tr('applock.open')} onPress={() => { void open(); }} />
    </ScreenFrame>
  );
}
