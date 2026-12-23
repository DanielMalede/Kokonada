// P11 the dead end for under 16 (prototype V.blocked, L465): the app is not open for them, no account was created and the birth
// date was not saved. The one button closes the app; the prototype draws it as a glass pill ("cta gs"), not the ivory primary.
// A legal surface: the pebble is neutral (scene 195, 300, r 84). Reference he-dark/blocked.json: the title (voice.m, centred)
// at y 430, the 14 px body 10 under it (line 1.55), 30 from each edge; the button 262 wide, 50 high, bottom 60.
import React from 'react';
import { BackHandler, View } from 'react-native';
import { useT } from '../../../app/AppContext';
import { GlassButton, Txt } from '../../../app/ui/primitives';
import { EntryFrame, PROTO, useProtoY } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';

export function BlockedScreen() {
  const tr = useT();
  const y = useProtoY();
  return (
    <EntryFrame testID="blocked" offlineText={tr('banner.entryOffline')} footerBottom={60} footerInset={64}
      footer={<GlassButton testID="glass" label={tr('common.close')} onPress={() => BackHandler.exitApp()} size="cta" style={{ minHeight: 50 }} />}>
      <View testID="blocked-block" style={{ marginTop: y(M.blockedY), marginHorizontal: M.blockInset - PROTO.padX, alignItems: 'center' }}>
        <Txt v="voiceM" style={{ textAlign: 'center' }}>{tr('blocked.title')}</Txt>
        <Txt v="label" tone={2} style={{ textAlign: 'center', marginTop: M.blockBodyTop, lineHeight: 14 * 1.55 }}>{tr('blocked.body')}</Txt>
      </View>
    </EntryFrame>
  );
}
