// P9 "התראות" (V.notif): everything is silent (no sound, no vibration), made on the phone and carries no state
// word, heart-rate number or track name. Permission comes first, asked in our words before the system's (N-08); the
// reminder is off until turned on, at most one a day around a chosen time; two update switches; and the ongoing
// notification Android requires while offers with the screen off are on.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Head, ToggleRow } from './SettingsRows';
import { space, spacing } from '../../../app/theme/pebble';
import type { ReminderTime } from '../../../state/v3/deviceServices';

const TIMES: Array<[ReminderTime, 'notif.morning' | 'notif.midday' | 'notif.evening']> = [['morning', 'notif.morning'], ['midday', 'notif.midday'], ['evening', 'notif.evening']];

export function NotifScreen() {
  const tr = useT();
  const a = useActions();
  const { enabled, channelBlocked, denied, prefs } = useApp(useShallow((s) => ({
    enabled: s.device.notif.enabled, channelBlocked: s.device.notif.channelBlocked, denied: s.device.notif.denied, prefs: s.device.prefs,
  })));
  return (
    <ScreenFrame testID="notif">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Txt v="voiceM">{tr('notif.title')}</Txt>
      <Txt v="body" tone={2}>{tr('notif.intro')}</Txt>
      {!enabled ? (
        denied ? (
          <>
            <Txt v="body" live>{tr('notif.blocked')}</Txt>
            <GlassButton label={tr('notif.phoneSettings')} onPress={() => { void a.openNotifSettings(); }} />
          </>
        ) : (
          <>
            <Txt v="body">{tr('notif.notAsked')}</Txt>
            <PrimaryButton label={tr('notif.allow')} onPress={() => a.ntfAsk('none')} />
          </>
        )
      ) : null}
      <Head>{tr('notif.remindHead')}</Head>
      <ToggleRow testID="notif-remind" title={tr('notif.remind')} sub={tr('notif.remindSub')} on={prefs.reminder} onPress={() => { void a.notifToggle('remind'); }} />
      {prefs.reminder ? (
        <View style={{ gap: space.s8 }}>
          <Txt v="label" tone={2}>{tr('notif.remTime')}</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.chip.gap }}>
            {TIMES.map(([k, label]) => (
              <GlassButton key={k} testID="notif-time" label={tr(label)} selected={prefs.reminderTime === k} onPress={() => { void a.setPrefs({ reminderTime: k }); }} />
            ))}
          </View>
          <Txt v="caption" tone={2}>{tr('notif.remNote')}</Txt>
        </View>
      ) : null}
      {enabled && channelBlocked ? (
        <>
          <Txt v="caption" tone={2} live>{tr('notif.channelOff')}</Txt>
          <GlassButton label={tr('notif.phoneSettings')} onPress={() => { void a.openNotifSettings(); }} />
        </>
      ) : null}
      <Head>{tr('notif.updates')}</Head>
      <ToggleRow testID="notif-req" title={tr('notif.reqDone')} sub={tr('notif.reqDoneSub')} on={prefs.notifyRequestDone} onPress={() => { void a.notifToggle('req'); }} />
      <ToggleRow testID="notif-ready" title={tr('notif.setReady')} sub={tr('notif.setReadySub')} on={prefs.notifySetReady} onPress={() => { void a.notifToggle('ready'); }} />
      <Head>{tr('notif.ongoingHead')}</Head>
      <Txt v="caption" tone={2}>{tr(prefs.bgOffers ? 'notif.ongoingOn' : 'notif.ongoingOff')}</Txt>
    </ScreenFrame>
  );
}
