// The v3 app's mount site: App.tsx renders it, and nothing of v2, when PEBBLE_APP_ENABLED is on (src/app/flags.ts).
//
// MB-441: it starts the app itself (pebbleIgnition.ts). While the stored session is being read nothing is drawn and the
// system splash stays. Then the v3 app is built over the services of whoever is signed in: the session part
// (productionServices, the v3 socket opened with the token) or, with nobody, the signed-out part that sends nothing;
// both merged with the account part (accountServices). A sign-in brings the signed-in store up without a restart
// (src/app/sessionWatch.ts); the end of a session leaves the store on the v3 entry (PebbleApp.tsx).
//
// The grant flow is the existing one with its provenance, grantConsent(grantProvenance()) (MB-062, owner (c)).
// MB-383: the native outbox's signed-in marker follows the same sign-in.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { authSession } from '../auth/session';
import type { KokonadaUser } from '../auth/auth';
import { currentUserStore } from '../auth/currentUser';
import { grantConsent } from '../health/consentApi';
import { grantProvenance } from '../health/grantProvenance';
import { Outbox } from '../native';
import { apiGet } from '../net/apiClient';
import type { StrKey } from '../i18n/v3/t';
import { bootSecureStore, openV3Store, v3Health } from '../prodBootstrap';
import { kindOf, nameOf, newPhoneUntilOf } from './accountPort';
import { productionServices, signedOutServices } from './productionServices';
import { accountServices } from './accountServices';
import { appLang } from './appLang';
import { keepEraseToken } from './eraseToken';
import { createIgnition, DEADLINE_MS } from './pebbleIgnition';
import { withHealthConnect } from './v3Health';
import { hideSystemSplash, PebbleApp, type MountServices } from './PebbleApp';
import { bindOutboxSignedIn, signedInSource } from './sessionWatch';

const signedIn = signedInSource(authSession, currentUserStore);
const nativeOutbox = { setSignedIn: (accountId: string | null) => Outbox.setSignedIn(accountId) };
const ignition = createIgnition({
  openStore: openV3Store,
  session: authSession,
  users: currentUserStore,
  source: signedIn,
  me: () => apiGet<KokonadaUser>('/api/auth/me'),
  health: v3Health,
  onActive: (cb) => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') cb(); });
    return () => sub?.remove(); // the test preset's AppState mock returns no subscription
  },
});

/** How long a sign-in waits to hear whether Spotify is connected; no answer means the connect screen, which asks again. */
const LOOK_AHEAD_MS = 3_000;
/** The account that signed in a moment ago, whether its Spotify is connected, and what is said of the sign-in: read once, by the store built for it. */
let arrival: { accountId: string; spotify: boolean; toast: StrKey } | null = null;
async function lookAhead(accountId: string, toast: StrKey = 'toast.googleIn'): Promise<void> {
  const status = apiGet<{ spotifyConnected?: boolean }>('/api/integrations/status').then((r) => r.ok && r.data.spotifyConnected === true, () => false);
  const spotify = await Promise.race([status, new Promise<boolean>((r) => { setTimeout(() => r(false), LOOK_AHEAD_MS); })]);
  arrival = { accountId, spotify, toast };
}

/** The services of the signed-in person, or those of an app nobody is signed in to. */
export function pebbleServices(): MountServices {
  const known = () => {
    const now = signedIn.current();
    return now ? { id: now.accountId, ...kindOf(now.googleLinked), email: now.email, newPhoneUntil: newPhoneUntilOf(authSession.getSignedInAt()), name: nameOf({ displayName: now.name }), ...(now.legal ? { legal: now.legal } : {}), ...(now.previousPhone ? { previousPhone: now.previousPhone } : {}) } : null;
  };
  const account = accountServices(known, lookAhead, () => appLang(phone));
  const who = signedIn.current();
  // SEC-378-5: the settings, an owed withdrawal and the onboarding mark go to the encrypted store the boot opened.
  const session = who ? productionServices(() => grantConsent(grantProvenance()), { secure: bootSecureStore }) : null;
  const phone = session ?? signedOutServices({ secure: bootSecureStore });
  if (!who || !session) return { ...phone, ...account };
  const here = arrival?.accountId === who.accountId ? arrival : null;
  arrival = null;
  return {
    ...session, ...account,
    stopHealth: v3Health.withdrawn,
    health: { linked: v3Health.linked, changed: v3Health.changed, isLinked: v3Health.isLinked, importState: v3Health.importState, onImport: v3Health.onImport, holdImport: v3Health.holdImport },
    liveHr: withHealthConnect(session.liveHr, v3Health),
    restored: ignition.restoredKey() === who.key,
    ...(here ? { arrived: { screen: here.spotify ? 'session' as const : 'connect' as const, toast: here.toast } } : {}),
  };
}

/** Whatever happens to the first render, the system splash does not stay longer than this. */
let deadline: ReturnType<typeof setTimeout> | null = null;
function armSplashDeadline(): true {
  deadline ??= setTimeout(hideSystemSplash, DEADLINE_MS);
  return true;
}

/** The entry is gone (the crash screen took its place): nothing is left behind the system splash, and no timer runs on. */
function endSplash(): void {
  if (deadline) clearTimeout(deadline);
  deadline = null;
  hideSystemSplash();
}

export function PebbleEntry({ outbox = nativeOutbox }: { outbox?: { setSignedIn(accountId: string | null): Promise<void> } }) {
  useState(armSplashDeadline); // in the render, so a first render that fails has it too
  const known = useSyncExternalStore(ignition.subscribe, ignition.known);
  useEffect(() => { ignition.start(); return endSplash; }, []);
  useEffect(() => (known ? bindOutboxSignedIn(signedIn, outbox) : undefined), [known, outbox]);
  // A session that was here at the start: its phone may hold no erase token yet. A sign-in brings its own.
  useEffect(() => { const id = known ? signedIn.current()?.accountId : undefined; if (id) void keepEraseToken(id); }, [known]);
  if (!known) return null;
  return <PebbleApp makeServices={pebbleServices} fallback={null} signedIn={signedIn} />;
}
