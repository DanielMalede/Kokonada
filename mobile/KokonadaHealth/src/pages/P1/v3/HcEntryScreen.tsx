// P1 "Kokonada ו-Health Connect" (prototype V.hcentry, L890): where the app opens when it is entered from Health Connect's
// privacy-rationale screen. It says what could be read (heart rate and resting heart rate, DEC-212), that nothing is
// read before an account, an explicit consent and Health Connect's own permission, and leads to the consent.
// Layout from he-dark/hcentry.json: the pebble at its scene (195, 170, r 84); a flowing column that starts at y 300 (12 apart,
// 22 each side): the title (voice.m, 32), the 16 px body (line 1.55), the "nothing is read" statement on a glass tile
// (radius 20, 14 px, line 1.55), the privacy link at the start edge, then the one primary (50 high) and the quiet "לא עכשיו" link.
// The Health Connect rationale needs the privacy policy within reach: the link opens it from the app (it opens without a connection).
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, Txt } from '../../../app/ui/primitives';
import { radius, space } from '../../../app/theme/pebble';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { QuietButton } from '../../../design/pg/components/Buttons';
import { EntryFrame, LINK_CENTER, LINK_START, useProtoY } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';

export function HcEntryScreen() {
  const tr = useT();
  const a = useActions();
  const y = useProtoY();
  return (
    <EntryFrame testID="hcentry" offlineText={tr('banner.entryOffline')}>
      <View testID="hcentry-column" style={{ paddingTop: y(M.hcentryY, { shift: false }), gap: space.s12 }}>
        <Txt v="voiceM">{tr('hcentry.title')}</Txt>
        <Txt v="body" tone={2} style={{ lineHeight: 16 * 1.55 }}>{tr('hcentry.body')}</Txt>
        <GlassPanel usage="tiles" radius={radius.tile} testID="hcentry-nothing" style={{ paddingVertical: M.tilePadY, paddingHorizontal: M.tilePadX }}>
          <Txt v="label" tone={2} style={{ lineHeight: 14 * 1.55 }}>{tr('hcentry.nothing')}</Txt>
        </GlassPanel>
        <QuietButton underline testID="hcentry-privacy" label={tr('consent.privacy')} onPress={() => a.openDoc('privacy')} style={LINK_START} />
        <PrimaryButton label={tr('hcentry.start')} onPress={() => a.openConsent('hcentry')} />
        <QuietButton underline testID="hcentry-notnow" label={tr('hcentry.notNow')} onPress={() => a.go('session')} style={LINK_CENTER} />
      </View>
    </EntryFrame>
  );
}
