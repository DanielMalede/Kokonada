// The app's one inset adapter (UI-528). The window is edge to edge on every supported API
// (android/gradle.properties edgeToEdgeEnabled), so it is measured here once and provided through the v2
// port (src/design/v2/insets/systemInsets.ts); pages read useSystemInsets() and pass the values to their
// components as props.
//
// - The bars and the cutout come from react-native-safe-area-context, which never reports the IME.
// - The keyboard comes from RN's Keyboard events, through keyboardOverlap, against the bottom of the root
//   frame safe-area-context measures (RA-2, PR349_resilience_ship_90a2acb). Never useWindowDimensions():
//   on Android that is displayMetrics, which leaves out the navigation bar, while the edge-to-edge root
//   reaches the bottom of the screen, so the overlap would come out short by the bar's height.
// - It also turns the status-bar icons with the face: the light face takes dark icons. The face follows the
//   phone (DEC-034: no reported mode reads as dark) unless a caller forces one (the Design Lab's scenes).
//   The navigation-bar icons follow the theme (values*/styles.xml) and MainActivity.onConfigurationChanged.

import React, { useEffect, useMemo, useState } from 'react';
import { I18nManager, Keyboard, StatusBar, useColorScheme } from 'react-native';
import { useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SystemInsetsContext, keyboardOverlap, type SystemInsets } from '../design/v2/insets/systemInsets';

type Face = 'light' | 'dark';

export interface SystemInsetsRootProps {
  /** Forces a face; absent, the face follows the phone. */
  readonly face?: Face;
  readonly children: React.ReactNode;
}

export function SystemInsetsRoot({ face, children }: SystemInsetsRootProps) {
  const safe = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const rootBottom = frame.y + frame.height;
  const scheme = useColorScheme();
  const resolvedFace: Face = face ?? (scheme === 'light' ? 'light' : 'dark');

  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardTop(e.endCoordinates.screenY));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(null));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    StatusBar.setBarStyle(resolvedFace === 'light' ? 'dark-content' : 'light-content');
  }, [resolvedFace]);

  const rtl = I18nManager.isRTL;
  const keyboard = keyboardTop === null ? 0 : keyboardOverlap(rootBottom, keyboardTop);
  const value = useMemo<SystemInsets>(() => ({
    top: safe.top,
    bottom: safe.bottom,
    start: rtl ? safe.right : safe.left,
    end: rtl ? safe.left : safe.right,
    keyboard,
  }), [safe.top, safe.bottom, safe.left, safe.right, rtl, keyboard]);

  return <SystemInsetsContext.Provider value={value}>{children}</SystemInsetsContext.Provider>;
}
