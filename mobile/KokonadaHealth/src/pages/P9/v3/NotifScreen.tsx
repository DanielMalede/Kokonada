// P9 "התראות" (V.notif, prototype.html line 1026): everything is silent (no sound, no vibration), made on the phone and
// carries no state word, heart-rate number or track name. Permission comes first, asked in our words before the system's
// (N-08); the reminder is off until turned on, at most one a day around a chosen time; two update switches; and the
// ongoing notification Android requires while offers with the screen off are on. Drawn as the prototype draws it: glass
// groups under labels, the switch rows pressing as one, the reminder times in one glass segmented control.
// The reminder's three choices carry their clock times (the native plan's own hours, metrics.ts REMINDER_CLOCK), and under them stands the card of what
// the reminder looks like (NotifPreview), as the prototype draws it.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Segmented } from '../../../design/pg/components/Selection';
import { SectionHead, BackBar } from '../../../app/ui/primitives';
import { Card, DimToggleRow, GlassCta, Group, PageScroll, Para, Row } from './kit';
import { NotifPreview } from './NotifPreview';
import { REMINDER_CLOCK } from './metrics';
import { PGText } from '../../../design/pg/components/PGText';
import { space } from '../../../app/theme/pebble';
import type { ReminderTime } from '../../../state/v3/deviceServices';
import type { StrKey } from '../../../i18n/v3/t';
import { NOTIF_BUILT } from '../../../app/notifBuilt';

const TIMES: Array<[ReminderTime, 'notif.morning' | 'notif.midday' | 'notif.evening']> = [['morning', 'notif.morning'], ['midday', 'notif.midday'], ['evening', 'notif.evening']];

export function NotifScreen() {
  const tr = useT();
  const a = useActions();
  const { enabled, channelBlocked, denied, prefs, locked } = useApp(useShallow((s) => ({
    enabled: s.device.notif.enabled, channelBlocked: s.device.notif.channelBlocked, denied: s.device.notif.denied, prefs: s.device.prefs, locked: s.appLock.on,
  })));
  // A switch reads on only while the phone lets the notification through (prototype `SWR(S.x&&on, !on)`): a saved "on" after the
  // permission was taken away in the phone's settings is shown off, because nothing would be posted. The press then asks again.
  const remindOn = prefs.reminder && enabled && !channelBlocked;
  // With the reminder's channel blocked the switch is drawn off whatever was saved, so the first press explains the block and saves nothing (D-7).
  const toggle = (kind: 'remind' | 'req' | 'ready') => () => {
    if (!enabled) a.ntfAsk(kind);
    else if (kind === 'remind' && channelBlocked) a.showToast('notif.channelOff');
    else void a.notifToggle(kind);
  };
  const ongoing: StrKey = prefs.bgOffers ? 'notif.ongoingOn' : 'notif.ongoingOff';
  return (
    <PageScroll testID="notif">
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('notif.title')}</PGText>
      {!enabled ? (
        <Card testID="notif-permission" gap={space.s8 + space.s2}>
          <Para live>{tr(denied ? 'notif.blocked' : 'notif.notAsked')}</Para>
          {denied
            ? <GlassCta small label={tr('notif.phoneSettings')} onPress={() => { void a.openNotifSettings(); }} />
            : <GlassCta small label={tr('notif.allow')} onPress={() => a.ntfAsk('none')} />}
        </Card>
      ) : null}

      <SectionHead>{tr('notif.remindHead')}</SectionHead>
      <Group testID="group-remind">
        <DimToggleRow testID="notif-remind" title={tr('notif.remind')} sub={tr(enabled && channelBlocked ? 'notif.channelOff' : 'notif.remindSub')} value={remindOn}
          dim={!enabled || channelBlocked} onChange={toggle('remind')} />
        {enabled && channelBlocked ? (
          <View style={{ paddingHorizontal: space.s16, paddingBottom: space.s12 }}>
            <GlassCta small label={tr('notif.phoneSettings')} onPress={() => { void a.openNotifSettings(); }} />
          </View>
        ) : null}
        {remindOn ? (
          <Row stack title={tr('notif.remTime')} testID="notif-remtime">
            <Segmented testID="notif-times" accessibilityLabel={tr('notif.remTime')} items={TIMES.map(([k, label]) => ({ id: k, label: `${tr(label)} \u2066${REMINDER_CLOCK[k]}\u2069` }))} value={prefs.reminderTime}
              onChange={(id) => { void a.setPrefs({ reminderTime: id as ReminderTime }); }} />
            <Para size={12} line={1.45}>{tr('notif.remNote')}</Para>
          </Row>
        ) : null}
      </Group>
      {remindOn ? <NotifPreview locked={locked} /> : null}

      <SectionHead>{tr('notif.updates')}</SectionHead>
      <Group testID="group-updates">
        <DimToggleRow testID="notif-req" title={tr('notif.reqDone')} sub={tr('notif.reqDoneSub')} value={prefs.notifyRequestDone && enabled} dim={!enabled} onChange={toggle('req')} />
        {NOTIF_BUILT.setReady ? (
          <DimToggleRow testID="notif-ready" title={tr('notif.setReady')} sub={tr('notif.setReadySub')} value={prefs.notifySetReady && enabled} dim={!enabled} onChange={toggle('ready')} />
        ) : null}
      </Group>

      <SectionHead>{tr('notif.ongoingHead')}</SectionHead>
      <Group testID="group-ongoing">
        <Row title={tr('notif.ongoingHead')} sub={tr(ongoing)} chevron onPress={() => a.go('music')} />
      </Group>
      <Para tone={3} size={12} line={1.5}>{tr('notif.intro')}</Para>
    </PageScroll>
  );
}
