// The v3 app (Pebble & Glass), mounted by App.tsx only when PEBBLE_APP_ENABLED is on. It builds one store over the
// services it is given; with no signed-in session (makeServices → null) it shows the fallback, the v2 flow, which
// owns sign-in until track 6's v3 sign-in lands.
import React, { useState } from 'react';
import { useColorScheme } from 'react-native';
import { createAppStore, type AppServices } from '../state/v3/appStore';
import { AppProvider } from './AppContext';
import { PebbleRoot } from '../navigation/v3/PebbleRoot';

export function PebbleApp({ makeServices, fallback }: { makeServices: () => AppServices | null; fallback: React.ReactElement }) {
  const scheme = useColorScheme();
  const [store] = useState(() => {
    const services = makeServices();
    return services ? createAppStore(services) : null;
  });
  if (!store) return fallback;
  return (
    <AppProvider store={store} theme={scheme === 'light' ? 'day' : 'night'}>
      <PebbleRoot />
    </AppProvider>
  );
}
