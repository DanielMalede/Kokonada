/**
 * KokonadaHealth → the unified Kokonada app (RN migration).
 * Redux (cold lane) + SafeArea + gesture root + the 4-state boot/route machine (AppFlow).
 * The window is edge to edge on every API (UI-528): SafeAreaProvider starts from the native
 * initialWindowMetrics, so the first frame has its insets, and SystemInsetsRoot measures them once for
 * the v2 inset port.
 * AppFlow runs the full ignition sequence (startApp) behind the native BootSplash, reveals
 * the JS splash, then routes: Splash → Onboarding (first run) / SignIn / the tab shell.
 * With PEBBLE_APP_ENABLED on (src/app/flags.ts), the v3 mount site (PebbleEntry) takes AppFlow's place inside the same
 * shell and keeps AppFlow as its fallback: AppFlow signs in, and the v3 app comes up once a session exists.
 * AppErrorBoundary is outside the store and the providers, so a failure of any of them shows the crash screen (P13).
 */
import React from 'react';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { store } from './src/state/store';
import { AppFlow } from './src/navigation/AppFlow';
import { SystemInsetsRoot } from './src/app/SystemInsetsRoot';
import { PEBBLE_APP_ENABLED } from './src/app/flags';
import { PebbleEntry } from './src/app/PebbleEntry';
import { AppErrorBoundary } from './src/pages/P13/v3/AppErrorBoundary';
import { APP_VERSION_NAME } from './src/appVersion';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppErrorBoundary appVersion={APP_VERSION_NAME}>
        <Provider store={store}>
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <SystemInsetsRoot>
              {PEBBLE_APP_ENABLED ? <PebbleEntry fallback={<AppFlow />} /> : <AppFlow />}
            </SystemInsetsRoot>
          </SafeAreaProvider>
        </Provider>
      </AppErrorBoundary>
    </GestureHandlerRootView>
  );
}
