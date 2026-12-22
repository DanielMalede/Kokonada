// P10 onboarding: three lines, the AI notice under each (DEC-216), one primary button. "דילוג" and "להתחיל" mark it
// seen and lead on (the store's onbFinish: connect while Spotify is not connected, else the board); the screen
// scrolls so the notice is never clipped at a large font scale (designer must-fix 11).
import React from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Notice, PrimaryButton, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { Pebble } from '../../../app/ui/Pebble';
import type { StrKey } from '../../../i18n/v3/t';

const LINES: StrKey[] = ['onb.0', 'onb.1', 'onb.2'];

export function OnboardingScreen() {
  const tr = useT();
  const step = useApp((s) => s.onbStep);
  const a = useActions();
  const { c } = useUi();
  return (
    <ScreenFrame testID="onboarding">
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr('onb.skip')} onPress={() => a.onbFinish()} />
      </View>
      <View style={{ marginTop: space.s80 + space.s40 }}>
        <Pebble face={{ kind: 'empty' }} size={104} legal />
      </View>
      <Txt v="voiceM" live style={{ textAlign: 'center', marginTop: space.s48 }}>{tr(LINES[Math.min(step, 2)])}</Txt>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.s8 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2].map((i) => <View key={i} style={{ width: i === step ? 20 : 6, height: 6, borderRadius: 6 / 2, opacity: i === step ? 1 : 0.5, backgroundColor: rgba(c.text1) }} />)}
      </View>
      <View style={{ marginTop: space.s40 }}>
        <PrimaryButton label={tr(step >= 2 ? 'onb.start' : 'onb.next')} onPress={() => a.onbNext()} />
      </View>
      <Notice text={tr('ai.notice')} />
    </ScreenFrame>
  );
}
