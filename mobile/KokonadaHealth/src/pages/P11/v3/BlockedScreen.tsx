// P11 the dead end for under 16 (V.blocked): the app is not open for them, no account was created and the birth date
// was not saved. The one button closes the app. A legal surface: the pebble is neutral.
import React from 'react';
import { BackHandler } from 'react-native';
import { useT } from '../../../app/AppContext';
import { Pebble } from '../../../app/ui/Pebble';
import { PrimaryButton, ScreenFrame, Txt } from '../../../app/ui/primitives';

export function BlockedScreen() {
  const tr = useT();
  return (
    <ScreenFrame testID="blocked">
      <Pebble face={{ kind: 'empty' }} size={84} legal />
      <Txt v="voiceM">{tr('blocked.title')}</Txt>
      <Txt v="body" tone={2}>{tr('blocked.body')}</Txt>
      <PrimaryButton label={tr('common.close')} onPress={() => BackHandler.exitApp()} />
    </ScreenFrame>
  );
}
