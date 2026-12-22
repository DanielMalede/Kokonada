// The v3 app's mount site: App.tsx renders it in place of the v2 flow when PEBBLE_APP_ENABLED is on (src/app/flags.ts).
//
// The v3 store cannot run before a session exists (it subscribes to the set socket and the player when it is made, and
// its boot reads the plan, the features and the consent), so without a signed-in session the fallback (the v2 flow)
// owns sign-in and the restore of a stored session. Once a session and its identity are there (src/app/sessionWatch.ts)
// the v3 services are made, the session part (productionServices, the v3 socket opened with the token) merged with
// the account part (accountServices: the account, the phone's side doors, the app lock, the outbox, the email flag),
// and the v3 app comes up without a restart; a sign-out, a dead session or a revoke puts the fallback back.
//
// The grant flow is the existing one with its provenance, grantConsent(grantProvenance()) (MB-062, owner (c)).
// MB-383: the native outbox's signed-in marker follows the same sign-in.
import React, { useEffect, useSyncExternalStore } from 'react';
import BootSplash from 'react-native-bootsplash';
import { authSession } from '../auth/session';
import { currentUserStore } from '../auth/currentUser';
import { grantConsent } from '../health/consentApi';
import { grantProvenance } from '../health/grantProvenance';
import { Outbox } from '../native';
import { bootSecureStore } from '../prodBootstrap';
import { productionServices } from './productionServices';
import { accountServices } from './accountServices';
import { PebbleApp, type MountServices } from './PebbleApp';
import { bindOutboxSignedIn, signedInSource } from './sessionWatch';

const signedIn = signedInSource(authSession, currentUserStore);
const nativeOutbox = { setSignedIn: (accountId: string | null) => Outbox.setSignedIn(accountId) };

/** The services of the signed-in person, or null when nobody is signed in. */
export function pebbleServices(): MountServices | null {
  const who = signedIn.current();
  if (!who) return null;
  // SEC-378-5: the settings, an owed withdrawal and the onboarding mark go to the encrypted store the boot opened.
  const session = productionServices(() => grantConsent(grantProvenance()), { secure: bootSecureStore });
  if (!session) return null;
  const known = () => {
    const now = signedIn.current();
    return now ? { id: now.accountId, kind: 'google' as const, email: now.email, newPhoneUntil: null } : null;
  };
  return { ...session, ...accountServices(known) };
}

export function PebbleEntry({ fallback, outbox = nativeOutbox }: {
  fallback: React.ReactElement;
  outbox?: { setSignedIn(accountId: string | null): Promise<void> };
}) {
  const key = useSyncExternalStore(signedIn.subscribe, signedIn.key);
  useEffect(() => bindOutboxSignedIn(signedIn, outbox), [outbox]);
  // The fallback hides the native splash itself; the v3 app may come up first when the fallback's ignition restores
  // the session, so it hides it too (hiding twice is harmless).
  useEffect(() => {
    if (key === null) return;
    try { void BootSplash.hide({ fade: true }); } catch { /* native BootSplash unavailable */ }
  }, [key]);
  return <PebbleApp makeServices={pebbleServices} fallback={fallback} signedIn={signedIn} />;
}
