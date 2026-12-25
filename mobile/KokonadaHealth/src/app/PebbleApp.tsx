// The v3 app (Pebble & Glass), mounted by App.tsx only when PEBBLE_APP_ENABLED is on (through PebbleEntry). It builds
// one store over the services it is given, signed in or not; with no services (makeServices → null) it shows the fallback.
//
// `signedIn`: who is signed in (src/app/sessionWatch.ts). When its key moves (a sign-in, a sign-out, another account)
// the services are made again and the store with them, so a sign-in brings the v3 app up without a restart; the old
// services are closed (their socket disconnected). Without it the services are made once.
//
// When the session ends (MB-441), a store with an account stays: its own teardown runs, or ran, and it stands on the v3
// entry; the next sign-in makes the next store.
//
// A sign-in the server refused for good (`signedIn.expired`) is not a sign-out (prototype L687): the store stays with its
// "expired" dialog over the screen, the person signs in again inside it, and the new store starts where they were when
// the same account comes back.
// `boundary`: wraps the v3 root (the crash screen's error boundary).
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { View, useColorScheme } from 'react-native';
import BootSplash from 'react-native-bootsplash';
import { createAppStore, type AppServices, type AppStore } from '../state/v3/appStore';
import { AppProvider } from './AppContext';
import { rgbaString } from '../design/pg/color/colour';
import { PEBBLE } from '../design/pg/tokens/pebble.generated';
import { PebbleRoot } from '../navigation/v3/PebbleRoot';
import { mountSetService } from './setService';

export type MountServices = AppServices & { close?: () => void };
type KeySource = { key(): string | null; expired?(): boolean; subscribe(onChange: () => void): () => void };
type Built = { id: number; key: string | null; services: MountServices | null; store: AppStore | null };

const NO_SOURCE: KeySource = { key: () => null, subscribe: () => () => undefined };
let builds = 0;

function build(makeServices: () => MountServices | null, key: string | null, from?: AppStore | null): Built {
  const services = makeServices();
  builds += 1;
  const back = from?.getState().returnPoint() ?? null;
  const same = !!back && back.accountId === services?.account?.session()?.id;
  // MB-776: the birth date was chosen in the signed-out store; whether it gave 16-17 goes on with the person who signed in,
  // and never to another account. In memory only: a restart forgets it.
  const old = from?.getState();
  const minor = !!old?.minor && (!old.session || old.session.id !== services?.account?.session()?.id);
  const handed = same || minor ? { ...(same ? { returnTo: back } : {}), ...(minor ? { minor } : {}) } : null;
  return { id: builds, key, services, store: services ? createAppStore(handed ? { ...services, ...handed } : services) : null };
}
/** Hiding it twice is harmless; a build without the native module has none. */
export function hideSystemSplash(): void {
  try { void BootSplash.hide({ fade: true }); } catch { /* native BootSplash unavailable */ }
}
const NoBoundary = ({ children }: { children: React.ReactNode }) => <>{children}</>;

export function PebbleApp({ makeServices, fallback, signedIn = NO_SOURCE, boundary: Boundary = NoBoundary }: {
  makeServices: () => MountServices | null;
  fallback: React.ReactElement | null;
  signedIn?: KeySource;
  boundary?: React.ComponentType<{ children: React.ReactNode }>;
}) {
  const theme = useColorScheme() === 'light' ? 'day' : 'night';
  const key = useSyncExternalStore(signedIn.subscribe, signedIn.key);
  const [built, setBuilt] = useState<Built>(() => build(makeServices, key));
  const keeps = key === null && !!built.store && !!built.services?.account;
  useEffect(() => {
    if (built.key === key) return;
    if (!keeps) setBuilt(build(makeServices, key, built.store));
    else if (signedIn.expired?.()) built.store?.getState().sessionExpired();
    else void built.store?.getState().sessionEnded();
  }, [key, built, keeps, signedIn, makeServices]);
  // The same session, more of its details (GET /me answered after the app opened).
  useEffect(() => signedIn.subscribe(() => built.store?.getState().refreshSession()), [signedIn, built]);
  // The v3 splash hides the system's own once it is drawn; a start on any other screen (the app lock) has no such splash.
  useEffect(() => { if (!built.store || built.store.getState().screen !== 'splash') hideSystemSplash(); }, [built]);
  // RA-7: the old store lets go of everything (its socket and player listeners, its timer, the session's socket);
  // without a store, the services alone are closed.
  useEffect(() => () => { if (built.store) built.store.getState().dispose(); else built.services?.close?.(); }, [built]);
  // MB-401: the screen-off set service, the reminder and the notification entry follow this store from outside; the
  // cleanup (a sign-out, a revoked session or a deletion rebuilds the store) stops the service and cancels the reminder.
  useEffect(() => (built.store ? mountSetService(built.store, { set: built.services?.set }) : undefined), [built]);

  // Between a change and its rebuild (one commit): a sign-out shows the fallback at once; a new sign-in waits for its
  // own store on the app's own ground, never drawing the old one's, remounting the fallback or showing the window behind.
  if (built.key !== key && !keeps) return key === null ? fallback : <View testID="app-between" style={{ flex: 1, backgroundColor: rgbaString(PEBBLE.themes[theme].ground) }} />;
  if (!built.store) return fallback;
  return (
    <AppProvider key={built.id} store={built.store} theme={theme}>
      <Boundary><PebbleRoot /></Boundary>
    </AppProvider>
  );
}
