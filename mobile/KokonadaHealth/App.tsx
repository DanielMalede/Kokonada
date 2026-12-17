/**
 * KokonadaHealth → the unified Kokonada app (RN migration).
 * Redux (cold lane) + SafeArea + gesture root + the 4-state boot/route machine (AppFlow).
 * The window is edge to edge on every API (UI-528): SafeAreaProvider starts from the native
 * initialWindowMetrics, so the first frame has its insets, and SystemInsetsRoot measures them once for
 * the v2 inset port.
 * AppFlow runs the full ignition sequence (startApp) behind the native BootSplash, reveals
 * the JS splash, then routes: Splash → Onboarding (first run) / SignIn / the tab shell.
 */
import React from 'react';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { store } from './src/state/store';
import { AppFlow } from './src/navigation/AppFlow';
import { SystemInsetsRoot } from './src/app/SystemInsetsRoot';
import { PEBBLE_APP_ENABLED } from './src/app/flags';
import { PebbleApp } from './src/app/PebbleApp';
import { productionServices } from './src/app/productionServices';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SystemInsetsRoot>
            {/* The v3 app (Pebble & Glass) waits for the v3 server: src/app/flags.ts. */}
            {PEBBLE_APP_ENABLED ? <PebbleApp makeServices={productionServices} fallback={<AppFlow />} /> : <AppFlow />}
          </SystemInsetsRoot>
        </SafeAreaProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}
