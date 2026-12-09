// P1·AGE, blocked (B1 P1 spec §A.4). One calm state: no retry, no threshold, no "yet", no entered values.
//   · Close dispatches PRE_SIGNIN_EXIT{close} first, then does exactly what back does: it exits the app.
//   · Back dispatches the exit and is never prevented (item 81).
//   · The contact opens the bare constant (compliance P11-C7): openURL receives exactly it, nothing
//     appended. It puts the app in the background, so a return asks again: the leaving the mistake line names.
//   · Title, body and the mistake line are R slots, held until M4.

import React, { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { Button } from '../../../design/v2/components/Button/Button.tsx';
import { Link } from '../../../design/v2/components/Link/Link.tsx';
import { ScreenFrame } from '../../../design/v2/components/ScreenFrame/ScreenFrame.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../../design/v2/insets/systemInsets.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import { useShell } from '../navigation/shellContext.ts';
import { useScreenFocus } from '../navigation/useScreenFocus.ts';
import { RegulatedText } from '../copy/RegulatedText.tsx';

/** The pinned focus order (spec §6 "Age blocked order"; D345-8). */
export const AGE_BLOCKED_FOCUS_ORDER = [
  'copy.age.blocked.title',
  'copy.age.blocked.body',
  'copy.age.blocked.mistake',
  'ageBlocked.contact',
  'ageBlocked.close',
] as const;

export function AgeBlockedPage() {
  const { ports, tier, script, privacyContact, openURL } = useShell();
  const copy = useCopy();
  const tokens = useTokens();
  const insets = useSystemInsets();
  const focused = useScreenFocus();
  const space = tokens.base.spacing;

  useEffect(() => {
    if (!focused) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      ports.age.exit('back');
      return false;
    });
    return () => sub.remove();
  }, [focused, ports.age]);

  const close = () => {
    ports.age.exit('close');
    BackHandler.exitApp();
  };

  const footer = (
    <View style={{ paddingTop: space['5'], paddingBottom: space['7'] }}>
      <Button label={copy.text('age.blocked.close' as never)} variant="secondary" height="cta" align="center" script={script} tier={tier} onPress={close} testID="ageBlocked.close" />
    </View>
  );

  return (
    <ScreenFrame scroll insets={{ top: insets.top, bottom: insets.bottom }} footer={footer} testID="ageBlocked.frame">
      <View style={{ height: tokens.base.topBar.height + space['8'] }} />
      <RegulatedText k="age.blocked.title" role="display" script={script} />
      <View style={{ height: space['5'] }} />
      <RegulatedText k="age.blocked.body" role="body" script={script} tone="secondary" />
      <View style={{ height: space['7'] }} />
      <RegulatedText k="age.blocked.mistake" role="body" script={script} tone="secondary" />
      {privacyContact !== null && (
        <View style={{ marginTop: space['3'] }}>
          <Link label={privacyContact} script={script} onPress={() => { void openURL(privacyContact).catch(() => {}); }} testID="ageBlocked.contact" />
        </View>
      )}
    </ScreenFrame>
  );
}
