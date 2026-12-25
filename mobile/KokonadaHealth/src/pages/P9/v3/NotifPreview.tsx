// "כך היא נראית" (prototype L1030, `.gs.ntf.os`, NTF L1019): the reminder as the notification shade draws it, with the two lines the
// phone really posts (`lock.remind`, `lock.remindTap`, app/reminderSync.ts). Under the Kokonada lock the shade shows the name alone,
// as the native side posts it (prototype NTF with `S.appLock`). A still picture of a notification, not a live one: it holds no state.
import React from 'react';
import { View } from 'react-native';
import { useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { rgba, space, type } from '../../../app/theme/pebble';
import { SectionHead, useUi } from '../../../app/ui/primitives';
import { ICON_RADIUS, ICON_RING, ICON_SIZE, NTF_CAPTION_SIZE, NTF_PAD_Y } from './metrics';

export function NotifPreview({ locked }: { locked: boolean }) {
  const tr = useT();
  const { c } = useUi();
  const title = locked ? 'Kokonada' : tr('lock.remind');
  const body = locked ? '' : tr('lock.remindTap');
  return (
    <>
      <SectionHead>{tr('notif.preview')}</SectionHead>
      <GlassPanel usage="tiles" radius={space.s24} testID="notif-preview" style={{ paddingHorizontal: space.s16, paddingVertical: NTF_PAD_Y, gap: space.s4 + space.s2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s8 }}>
          <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: ICON_SIZE, height: ICON_SIZE, borderRadius: ICON_RADIUS, borderWidth: ICON_RING, borderColor: rgba(c.text2) }} />
          <PGText step="caption" tone={2} style={{ fontSize: NTF_CAPTION_SIZE, textAlign: 'left' }}>{tr('notif.previewApp')}</PGText>
        </View>
        <PGText step="label" weight={500} style={{ fontSize: type.body, lineHeight: type.body * 1.45, textAlign: 'left' }}>{title}</PGText>
        {body ? <PGText step="label" tone={2} style={{ fontSize: type.label, lineHeight: type.label * 1.45, textAlign: 'left' }}>{body}</PGText> : null}
      </GlassPanel>
    </>
  );
}
