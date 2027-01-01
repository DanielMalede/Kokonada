// P9 the two lock surfaces. Both are ALWAYS neutral, never mood-tinted (contract amendment, designer review of
// #377): a mood colour here is visible to anyone near the phone.
//  - LockPreviewScreen (V.lock): what the lock-screen notification shows, from the set's state. It never shows a
//    state word, a heart-rate number or a track name.
//  - AppLockScreen (V.applock): "Kokonada is locked"; the phone's own prompt (fingerprint, face or screen lock) opens it
//    through the AppLock facade, which can never unlock by default (isSupported() is false until track 5).
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, BackBar } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { Card, CardTitle, PageScroll, Para } from './kit';
import type { StrKey } from '../../../i18n/v3/t';
import { useOnce } from './useOnce';
import { CENTRED_PEBBLE_TAIL } from './metrics';
import { todayText } from '../../../i18n/v3/format';

export function LockPreviewScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, paused, offer, lang } = useApp(useShallow((s) => ({ phase: s.set.phase, paused: !s.player.playing && s.set.phase === 'playing', offer: s.set.offer, lang: s.lang })));
  const inSet = phase === 'playing' || phase === 'ended';
  const line: StrKey = !inSet ? 'lock.remind' : paused ? 'lock.paused' : offer ? 'lock.continues' : 'lock.setOn';
  return (
    <PageScroll testID="lock">
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <Para size={12} style={{ textAlign: 'center' }}>{todayText(lang, new Date())}</Para>
      <Card testID="lock-card">
        <CardTitle>{tr(inSet ? 'lock.active' : 'lock.remind')}</CardTitle>
        <Para>{tr(inSet ? line : 'lock.remindTap')}</Para>
      </Card>
      {inSet ? (
        <Card>
          <Para size={12}>{tr('lock.spotify')}</Para>
          <Para tone={3} size={12}>{tr('lock.spotifyOwn')}</Para>
        </Card>
      ) : null}
      <Para size={12} line={1.5} style={{ textAlign: 'center' }}>{tr(inSet ? 'lock.setNote' : 'lock.remindNote')}</Para>
    </PageScroll>
  );
}

export function AppLockScreen() {
  const tr = useT();
  const a = useActions();
  const playing = useApp((s) => s.set.phase === 'playing');
  const once = useOnce();
  const open = async () => {
    const r = await once.run(() => a.confirmDevice('unlock').catch(() => 'error' as const));
    if (r === 'error') a.openSheet({ kind: 'bio', for: 'unlock' });
  };
  return (
    <PageScroll testID="applock" top={0} pinned footer={<PrimaryButton label={tr('applock.open')} busy={once.busy} onPress={() => { void open(); }} />}>
      <PebbleSpace tail={CENTRED_PEBBLE_TAIL} />
      <PGText step="voice.m" style={{ textAlign: 'center' }} accessibilityRole="header">{tr('applock.title')}</PGText>
      <Para style={{ textAlign: 'center' }}>{tr('applock.sub')}{playing ? ` ${tr('applock.music')}` : ''}</Para>
    </PageScroll>
  );
}
