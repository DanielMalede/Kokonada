// P9 about: the version, licences, fonts, who is responsible for the data, complaints, the accessibility statement,
// support, "not a medical device" and the trademarks. A legal surface: neutral pebble.
import React from 'react';
import { View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { ListRow } from '../../../app/ui/forms';
import { Pebble } from '../../../app/ui/Pebble';
import { APP_VERSION } from '../../../appVersion';

export function AboutScreen() {
  const tr = useT();
  const a = useActions();
  return (
    <ScreenFrame testID="about">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Pebble face={{ kind: 'empty' }} size={46} legal />
      <Txt v="voiceM">Kokonada</Txt>
      <Txt v="label" tone={2} testID="about-version">{tr('about.version', { v: APP_VERSION })}</Txt>
      <ListRow title={tr('about.licenses')} sub={tr('about.licenses.sub')} onPress={() => a.openDoc('licenses')} />
      <ListRow title={tr('about.fonts')} sub={tr('about.fonts.sub')} />
      <ListRow title={tr('about.controller')} sub={tr('about.controller.sub')} />
      <ListRow title={tr('about.complaints')} sub={tr('about.complaints.sub')} onPress={() => a.openSheet({ kind: 'rights' })} />
      <ListRow title={tr('about.a11y')} sub={tr('about.a11y.sub')} onPress={() => a.openDoc('a11y')} />
      <ListRow title={tr('about.support')} sub={tr('about.support.sub')} onPress={() => a.openSheet({ kind: 'support' })} />
      <ListRow title={tr('about.medical')} sub={tr('about.medical.sub')} />
      <ListRow title={tr('about.trademarks')} sub={tr('about.trademarks.sub')} />
    </ScreenFrame>
  );
}
