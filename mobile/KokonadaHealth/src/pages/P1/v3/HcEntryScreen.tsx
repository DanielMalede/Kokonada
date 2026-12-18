// P1 "Kokonada ו-Health Connect" (V.hcentry): where the app opens when it is entered from Health Connect's
// privacy-rationale screen. It says what could be read (heart rate and resting heart rate, DEC-212), that nothing
// is read before an account, an explicit consent and Health Connect's own permission, and leads to the consent.
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';

export function HcEntryScreen() {
  const tr = useT();
  const a = useActions();
  return (
    <ScreenFrame testID="hcentry">
      <Txt v="voiceM">{tr('hcentry.title')}</Txt>
      <Txt v="body">{tr('hcentry.body')}</Txt>
      <Txt v="body" tone={2}>{tr('hcentry.nothing')}</Txt>
      <PrimaryButton label={tr('hcentry.start')} onPress={() => a.openConsent('hcentry')} />
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('hcentry.notNow')} onPress={() => a.go('session')} /></View>
    </ScreenFrame>
  );
}
