// P12 splash (DEC-217): the neutral pebble and the tagline, until the app is ready — never under 600 ms, never
// over 1500 ms (splashGate). A legal/entry surface: never mood-tinted (rule R-07).
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { createSplashGate, type SplashHide } from '../../../splash/splashGate';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { Txt, useUi } from '../../../app/ui/primitives';
import { t } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';

export function SplashScreen({ ready, onDone }: { ready: boolean; onDone: (e: SplashHide) => void }) {
  const { lang } = useUi();
  const gate = useRef<ReturnType<typeof createSplashGate> | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    gate.current = createSplashGate({ onHide: (e) => done.current(e) });
    return () => gate.current?.cancel();
  }, []);

  useEffect(() => {
    if (ready) gate.current?.markReady();
  }, [ready]);

  return (
    <View testID="splash" style={{ flex: 1, justifyContent: 'center', gap: space.s24 }}>
      <PebbleSpace />
      <Txt v="label" tone={2} style={{ textAlign: 'center' }}>{t('splash.tagline', lang)}</Txt>
    </View>
  );
}
