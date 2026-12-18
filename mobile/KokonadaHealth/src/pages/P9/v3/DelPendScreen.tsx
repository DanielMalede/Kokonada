// P9 account deletion in progress (V.delpend): step 1 on the server, then the device. Waiting for a connection, waiting
// on the server, not confirmed (the account stays locked on this device), or cancelled while it is still only queued.
// A legal surface: neutral pebble. Moments that were never uploaded are deleted too and are counted here.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Pebble } from '../../../app/ui/Pebble';
import { space } from '../../../app/theme/pebble';

export function DelPendScreen() {
  const tr = useT();
  const a = useActions();
  const { del, unsent, lang } = useApp(useShallow((s) => ({ del: s.deletion, unsent: s.pendingMoments.length, lang: s.lang })));
  const since = del.since ? new Date(del.since).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB') : '';
  const queued = del.phase === 'queued';
  const unknown = del.check === 'unknown';
  return (
    <ScreenFrame testID="delpend">
      <Pebble face={{ kind: 'empty' }} size={84} legal />
      <Txt v="voiceM">{tr(del.phase === 'busy' ? 'delpend.busy' : 'delpend.title')}</Txt>
      <Txt v="label" tone={2}>{tr(queued ? 'delpend.waiting' : 'delpend.step1')}</Txt>
      {unknown ? <Txt v="body" tone={2} live testID="delpend-unknown">{tr('delpend.unknown')}</Txt> : null}
      {del.check === 'checking' ? <Txt v="body" tone={2} live>{tr('delpend.checking')}</Txt> : null}
      {queued && del.tries > 0 ? <Txt v="body" tone={2}>{tr('delpend.tries', { n: del.tries, since })}</Txt> : null}
      <Txt v="body" tone={2}>{tr('delpend.locked')}</Txt>
      {queued ? <Txt v="caption" tone={2}>{tr('delpend.uninstall')}</Txt> : null}
      {unsent > 0 ? <Txt v="caption" tone={2}>{unsent === 1 ? tr('delpend.moments1') : tr('delpend.momentsN', { n: unsent })}</Txt> : null}
      <View style={{ gap: space.s8 }}>
        {del.receipt ? <PrimaryButton label={tr('delpend.check')} busy={del.check === 'checking'} onPress={() => { void a.checkDeletion(); }} /> : null}
        {queued ? <PrimaryButton label={tr('delpend.now')} onPress={() => { void a.retryDeletion(); }} /> : null}
        <GlassButton label={tr('delpend.support')} onPress={() => a.openSheet({ kind: 'support' })} />
        {queued ? <QuietButton label={tr('delpend.cancel')} onPress={() => { void a.cancelDeletion(); }} /> : null}
      </View>
    </ScreenFrame>
  );
}
