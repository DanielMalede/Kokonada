// The v3 app (Pebble & Glass), mounted by App.tsx only when PEBBLE_APP_ENABLED is on (through PebbleEntry). It builds
// one store over the services it is given; with no signed-in session (makeServices → null) it shows the fallback, the
// v2 flow, which owns sign-in until the v3 store can run before a session exists.
//
// `signedIn`: who is signed in (src/app/sessionWatch.ts). When its key moves (a sign-in, a sign-out, another account)
// the services are made again and the store with them, so a sign-in brings the v3 app up without a restart; the old
// services are closed (their socket disconnected). Without it the services are made once.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import { createAppStore, type AppServices, type AppStore } from '../state/v3/appStore';
import { AppProvider } from './AppContext';
import { PebbleRoot } from '../navigation/v3/PebbleRoot';

export type MountServices = AppServices & { close?: () => void };
type KeySource = { key(): string | null; subscribe(onChange: () => void): () => void };
type Built = { id: number; key: string | null; services: MountServices | null; store: AppStore | null };

const NO_SOURCE: KeySource = { key: () => null, subscribe: () => () => undefined };
let builds = 0;

function build(makeServices: () => MountServices | null, key: string | null): Built {
  const services = makeServices();
  builds += 1;
  return { id: builds, key, services, store: services ? createAppStore(services) : null };
}

export function PebbleApp({ makeServices, fallback, signedIn = NO_SOURCE }: {
  makeServices: () => MountServices | null;
  fallback: React.ReactElement;
  signedIn?: KeySource;
}) {
  const scheme = useColorScheme();
  const key = useSyncExternalStore(signedIn.subscribe, signedIn.key);
  const [built, setBuilt] = useState<Built>(() => build(makeServices, key));
  useEffect(() => {
    if (built.key !== key) setBuilt(build(makeServices, key));
  }, [key, built.key, makeServices]);
  // RA-7: the old store lets go of everything (its socket and player listeners, its timer, the session's socket);
  // without a store, the services alone are closed.
  useEffect(() => () => { if (built.store) built.store.getState().dispose(); else built.services?.close?.(); }, [built]);

  // Between a change and its rebuild (one commit): a sign-out shows the fallback at once; a new sign-in waits for its
  // own store, never drawing the old one's or remounting the fallback.
  if (built.key !== key) return key === null ? fallback : null;
  if (!built.store) return fallback;
  return (
    <AppProvider key={built.id} store={built.store} theme={scheme === 'light' ? 'day' : 'night'}>
      <PebbleRoot />
    </AppProvider>
  );
}
