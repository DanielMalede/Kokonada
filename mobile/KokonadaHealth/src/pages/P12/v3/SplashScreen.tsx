// P12 splash (DEC-217): the neutral pebble, the wordmark and the tagline, until the app is ready — never under 600 ms, never
// over 1500 ms (splashGate). A legal/entry surface: never mood-tinted (rule R-07). Prototype V.splash (L454): the pebble sits
// at its scene (195, 422, r 80); the wordmark block starts at y 548 of 844 and holds "Kokonada" (Bellefair 40, letter-spacing
// .01em) over the tagline (16, text.2, 4 under it). No offline banner on the splash (render(): S.scr !== 'splash').
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import BootSplash from 'react-native-bootsplash';
import { createSplashGate, type SplashHide } from '../../../splash/splashGate';
import { useUi } from '../../../app/ui/primitives';
import { t } from '../../../i18n/v3/t';
import { EnterView } from '../../../design/pg/motion/Enter';
import { Wordmark, useProtoY } from './entryKit';
import { M } from './entryMetrics';

export function SplashScreen({ ready, onDone }: { ready: boolean; onDone: (e: SplashHide) => void }) {
  const { lang } = useUi();
  const y = useProtoY();
  const gate = useRef<ReturnType<typeof createSplashGate> | null>(null);
  const handed = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    gate.current = createSplashGate({ onHide: (e) => done.current(e) });
    return () => gate.current?.cancel();
  }, []);

  useEffect(() => {
    if (ready) gate.current?.markReady();
  }, [ready]);

  // The hand-over from the system splash: it fades out once this screen has laid out its first frame (PebbleEntry hides it
  // too, when the session key arrives; hiding twice is harmless).
  const handOver = () => {
    if (handed.current) return;
    handed.current = true;
    try { void BootSplash.hide({ fade: true }); } catch { /* native BootSplash unavailable */ }
  };

  return (
    <View testID="splash" onLayout={handOver} style={{ flex: 1, paddingTop: y(M.splashY) }}>
      <EnterView testID="enter">
        <Wordmark text={t('splash.wordmark', lang)} line={t('splash.tagline', lang)} />
      </EnterView>
    </View>
  );
}
