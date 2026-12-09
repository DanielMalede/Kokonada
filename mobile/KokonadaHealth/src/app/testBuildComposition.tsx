// TEST BUILD ONLY (own:v2-test-build, never to main as is): the full design-v2 app composed over the production server.
// App.tsx passes composeTestBuild to AppRoot while TEST_BUILD is on (src/app/testBuild.ts). It builds each page lane's
// adapter once, over the shell's services, and mounts every page's port context once above the navigator (Providers):
//
//   P2  SessionPortsProvider   session (createProdSessionAdapter over P3's playback, P1's lifecycle, P5's settleOwed),
//                              healthState (shared with P4, P7), playback, motion, lifecycle, online, openIntegrations
//   P3  P3PlaybackProvider     the Spotify adapter (providerLinked from the integrations status cache); the no-provider
//                              adapter if the Spotify graph cannot be bound; its strip is ShellPorts.nowPlaying
//   P4  ReceiptPortsContext    the receipt app source, healthState, the Spotify logos
//   P5  ConsentPageContext     the real consent adapter's modal routed with the owner's preview (no network), 'draft'
//   P6  P6PortsProvider        the integrations binding, P5's consent port, P1's links and the integrations link relay;
//                              onResolve resolves the connect gate (CONNECT_RESOLVED through the connect store)
//   P7  BodyRouteContext       the body adapter over healthState
//   P8  ArchivePortsContext    the production archive adapter; its hand-offs select the Session tab
//   P9  YouPortsContext        account, consent, integrations, preferences; ended → P1; previewConsent → P5 preview
//   P10 OnboardingPortsContext the shell's onboarding port (C8's flag, ONBOARDING_DONE)
//   P11 P11PortsContext        the sign-in adapter, P1's links and age exit
//   P14 AboutPortsProvider     the about adapter; Mark = P12's BrandMark
//
// Copy: the draft overlay (testBuildCopy.ts) wraps the app port and words the held slots; labMode is off, so no outline
// or key tag is drawn on the phone. The RA-121 gate stays in preview with the overlay's words counted as approved.

import React, { useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { authSession } from '../auth/session.ts';
import { BrandMark } from '../design/v2/components/BrandMark/BrandMark.tsx';
import { SystemInsetsContext } from '../design/v2/insets/systemInsets.ts';
import { useMotionPolicy } from '../design/v2/motion/useMotionPolicy.ts';
import { connectStore } from '../experience/connect/connectStore.ts';
import { CONSENT_SCREEN_VERSION, HEALTH_CONNECT_DATA_CATEGORIES } from '../health/consentApi.ts';
import { TEST_BUILD_DRAFT_EN } from '../i18n/testBuildDraft.en.ts';
import { resolveRoute } from '../pages/P1/boot/bootMachine.ts';
import { SessionPortsProvider } from '../pages/P2/SessionPage.tsx';
import { P3PlaybackProvider } from '../pages/P3/PlayingPage.tsx';
import { SPOTIFY_LOGOS } from '../pages/P3/spotifyLogos.ts';
import { ReceiptPortsContext } from '../pages/P4/ReceiptPage.tsx';
import { createReceiptAppSource } from '../pages/P4/model/receiptAppAdapter.ts';
import type { ReceiptSourcePort } from '../pages/P4/model/receiptSource.ts';
import { ConsentPageContext } from '../pages/P5/ConsentPage.tsx';
import { TEST_BUILD_DRAFT_EN as P5_DRAFT } from '../pages/P5/copy/testBuildDraft.ts';
import type { ConnectExtras } from '../pages/P6/ConnectPage.tsx';
import { P6PortsProvider } from '../pages/P6/route.ts';
import { BodyRouteContext } from '../pages/P7/BodyPage.tsx';
import { ArchivePortsContext } from '../pages/P8/ArchivePage.tsx';
import { YouPortsContext } from '../pages/P9/YouPage.tsx';
import { OnboardingPortsContext } from '../pages/P10/OnboardingPage.tsx';
import { P11PortsContext } from '../pages/P11/SignInPage.tsx';
import { AboutPortsProvider } from '../pages/P14/AboutPage.tsx';
import { createAboutAdapter } from './adapters/aboutAdapter.ts';
import { createAppAccountAdapter } from './adapters/accountAdapter.ts';
import { createProductionArchiveAdapter } from './adapters/archiveAdapter.ts';
import { createBodyAdapter } from './adapters/bodyAdapter.ts';
import { createConsentAdapter, type ConsentAdapter } from './adapters/consentAdapter.ts';
import { createProductionConsentAdapter } from './adapters/consentAdapterProduction.ts';
import { createProdHealthStateAdapter } from './adapters/healthStateAdapter.ts';
import { createProdIntegrationsAdapter } from './adapters/integrationsAdapter.prod.ts';
import { createNoProviderPlaybackAdapter } from './adapters/noProviderPlaybackAdapter.ts';
import { createAppPreferencesAdapter } from './adapters/preferencesAdapter.ts';
import { createProdSessionAdapter } from './adapters/sessionAdapter.ts';
import { createSpotifyPlaybackAdapter } from './adapters/spotifyPlaybackAdapter.ts';
import type { AppComposition, ShellServices } from './composition.ts';
import { createStripBinding } from './nowPlaying/StripBinding.tsx';
import type { AboutPort } from './ports/about.ts';
import type { AccountPort } from './ports/account.ts';
import type { ArchivePort } from './ports/archive.ts';
import type { BodyPort } from './ports/body.ts';
import type { HealthStatePort } from './ports/healthState.ts';
import type { IntegrationsPort } from './ports/integrations.ts';
import type { PlaybackPort } from './ports/playback.ts';
import type { PreferencesPort } from './ports/preferences.ts';
import type { SessionPort } from './ports/session.ts';
import { createDraftCopyPort, draftHeldText, draftKeyStatus, testBuildOverlay } from './testBuildCopy.ts';
import { createLinkRelay, createProviderLinkCache, endSession, previewConsentApi, routeConsentModals } from './testBuildWiring.ts';

/** Every adapter the pages read, built once per composition. */
export interface TestBuildAdapters {
  readonly consent: ConsentAdapter;
  /** The owner's preview of P5: a fixed "not granted" status, no network (testBuildWiring.ts). */
  readonly previewConsent: ConsentAdapter;
  readonly healthState: HealthStatePort;
  readonly integrations: { readonly port: IntegrationsPort; readonly extras: ConnectExtras };
  readonly playback: { readonly port: PlaybackPort; refresh(): void };
  readonly session: SessionPort;
  readonly receiptSource: ReceiptSourcePort;
  readonly body: BodyPort;
  readonly archive: ArchivePort;
  readonly account: AccountPort;
  readonly preferences: PreferencesPort & { retryPending?(): void };
  readonly about: AboutPort;
}

/** What an adapter factory may read beside the shell's services (late-bound to the composition's own state). */
export interface AdapterWiring {
  readonly presentConsent: () => void;
  readonly dismissConsent: () => void;
  readonly providerLinked: () => boolean | null;
}

export type AdapterFactory = (services: ShellServices, wiring: AdapterWiring) => TestBuildAdapters;

/** The production adapters, each over the real v1 clients and singletons. */
export const createProductionAdapters: AdapterFactory = (services, wiring) => {
  const { shell } = services;
  const session = { epoch: () => authSession.sessionEpoch(), uid: () => authSession.getSessionUid() };
  const consent = createProductionConsentAdapter({ present: wiring.presentConsent, dismiss: wiring.dismissConsent, session });
  const previewConsent = createConsentAdapter({
    api: previewConsentApi(CONSENT_SCREEN_VERSION),
    clientVersion: CONSENT_SCREEN_VERSION,
    categories: HEALTH_CONNECT_DATA_CATEGORIES,
    captureApproved: false,
    present: wiring.presentConsent,
    dismiss: wiring.dismissConsent,
    session,
  });
  const healthState = createProdHealthStateAdapter();
  let playback: TestBuildAdapters['playback'];
  try {
    // More like this stays off: its intent check (the cold lane's byte-equal rule) is not bound in this build.
    playback = createSpotifyPlaybackAdapter({ providerLinked: wiring.providerLinked });
  } catch {
    playback = { port: createNoProviderPlaybackAdapter(), refresh: () => undefined };
  }
  return {
    consent,
    previewConsent,
    healthState,
    integrations: createProdIntegrationsAdapter(),
    playback,
    // onEffectiveLive is NOT passed: prodBootstrap's interim push-demand writer stays the one writer (C-P2-3 deletes it).
    session: createProdSessionAdapter({ health: healthState, playback: playback.port, lifecycle: shell.lifecycle, settleOwed: consent.port.settleOwed }),
    receiptSource: createReceiptAppSource(),
    body: createBodyAdapter({ healthState }),
    archive: createProductionArchiveAdapter(),
    account: createAppAccountAdapter({ openLegalDoc: (doc) => shell.links.openLegalDoc(doc) }),
    preferences: createAppPreferencesAdapter(),
    about: createAboutAdapter({ links: shell.links, language: 'en' }),
  };
};

const P5_DRAFT_KEYS = Object.keys(P5_DRAFT.keys);
const FIRST_DRAFT = TEST_BUILD_DRAFT_EN;

/** The test build's composition: every page's ports, the strip, the link relay, the draft copy. */
export function composeTestBuild(services: ShellServices, makeAdapters: AdapterFactory = createProductionAdapters): AppComposition {
  const { shell, navigation, store } = services;
  let link: ReturnType<typeof createProviderLinkCache> | null = null;
  const adapters = makeAdapters(services, {
    presentConsent: () => navigation.push('P5.consent'),
    dismissConsent: () => navigation.goBack(),
    providerLinked: () => link?.linked() ?? null,
  });
  link = createProviderLinkCache(adapters.integrations.port, () => adapters.playback.refresh());
  const integrations = link.port;
  const modal = routeConsentModals(adapters.consent.modal, adapters.previewConsent.modal);
  const relay = createLinkRelay();
  const Strip = createStripBinding({
    port: adapters.playback.port,
    openPlaying: async () => { navigation.push('P3.playing'); },
  });
  const selectSession = () => navigation.push('P2.session');
  const onResolve = (choice: 'moodOnly' | 'source') => {
    const c = connectStore.getState();
    if (choice === 'moodOnly') c.setMoodOnly();
    else c.markResolved();
  };
  const previewConsent = () => { void adapters.previewConsent.port.request({ intent: 'connectHealth', origin: 'person' }); };

  function Providers({ children }: { readonly children?: ReactNode }) {
    const tier = useMotionPolicy(shell.motion);
    const system = useContext(SystemInsetsContext);
    const insets = useMemo(() => (system ? { top: system.top, bottom: system.bottom } : undefined), [system]);
    const route = useSyncExternalStore(store.subscribe, () => resolveRoute(store.getState()).name);
    const signedIn = route === 'main' || route === 'connect';

    // The provider link and the pending preferences: read once signed in, and again at each return to the foreground.
    useEffect(() => {
      if (!signedIn) {
        link?.forget();
        return undefined;
      }
      void link?.refresh();
      return shell.lifecycle.subscribe(() => {
        if (!shell.lifecycle.active()) return;
        void link?.refresh();
        adapters.preferences.retryPending?.();
      });
    }, [signedIn]);

    const session = useMemo(() => ({
      session: adapters.session,
      healthState: adapters.healthState,
      playback: adapters.playback.port,
      motion: shell.motion,
      lifecycle: shell.lifecycle,
      online: () => shell.connection.view().status === 'up',
      openIntegrations: () => navigation.push('P6.integrations'),
    }), []);
    const playing = useMemo(() => ({ port: adapters.playback.port, tier }), [tier]);
    const receipt = useMemo(() => ({ source: adapters.receiptSource, healthState: adapters.healthState, spotifyLogos: SPOTIFY_LOGOS }), []);
    const consent = useMemo(() => ({
      modal,
      lifecycle: shell.lifecycle,
      links: shell.links,
      motion: shell.motion,
      language: 'en' as const,
      regulatedSource: 'draft' as const,
      ...(insets ? { insets } : {}),
    }), [insets]);
    const connect = useMemo(() => ({
      integrations,
      extras: adapters.integrations.extras,
      consent: adapters.consent.port,
      connection: shell.connection,
      links: shell.links,
      motion: shell.motion,
      lifecycle: shell.lifecycle,
      incoming: relay,
      onResolve,
      ...(insets ? { insets } : {}),
    }), [insets]);
    const body = useMemo(() => ({ port: adapters.body, tier }), [tier]);
    const archive = useMemo(() => ({
      archive: adapters.archive,
      navigation: { beginAgain: selectSession, openSession: selectSession },
      connection: shell.connection,
      motion: shell.motion,
      now: Date.now,
    }), []);
    const you = useMemo(() => ({
      account: adapters.account,
      consent: adapters.consent.port,
      integrations,
      preferences: adapters.preferences,
      connection: shell.connection,
      motion: shell.motion,
      nav: {
        back: () => navigation.goBack(),
        openIntegrations: () => navigation.push('P6.integrations'),
        openAbout: () => navigation.push('P14.about'),
        ended: (reason: 'loggedOut' | 'accountDeleted') => endSession(store, reason, () => authSession.sessionEpoch()),
        previewConsent,
      },
      ...(insets ? { insets } : {}),
    }), [insets]);
    const onboarding = useMemo(() => ({ onboarding: services.onboarding, motion: shell.motion, lifecycle: shell.lifecycle }), []);
    const signIn = useMemo(() => ({ signIn: services.signIn, links: shell.links, age: shell.age, motion: shell.motion }), []);
    const about = useMemo(() => ({ about: adapters.about, motion: shell.motion, Mark: BrandMark }), []);

    return (
      <P11PortsContext.Provider value={signIn}>
        <OnboardingPortsContext.Provider value={onboarding}>
          <P6PortsProvider ports={connect}>
            <SessionPortsProvider value={session}>
              <P3PlaybackProvider value={playing}>
                <ReceiptPortsContext.Provider value={receipt}>
                  <ConsentPageContext.Provider value={consent}>
                    <BodyRouteContext.Provider value={body}>
                      <ArchivePortsContext.Provider value={archive}>
                        <YouPortsContext.Provider value={you}>
                          <AboutPortsProvider ports={about}>{children}</AboutPortsProvider>
                        </YouPortsContext.Provider>
                      </ArchivePortsContext.Provider>
                    </BodyRouteContext.Provider>
                  </ConsentPageContext.Provider>
                </ReceiptPortsContext.Provider>
              </P3PlaybackProvider>
            </SessionPortsProvider>
          </P6PortsProvider>
        </OnboardingPortsContext.Provider>
      </P11PortsContext.Provider>
    );
  }

  return {
    Providers,
    nowPlaying: { Strip },
    onLink: (url) => {
      if (!relay.accepts(url)) return false;
      relay.deliver(url);
      void link?.refresh();
      navigation.push('P6.integrations');
      return true;
    },
    gateMode: 'preview',
    keyStatus: draftKeyStatus([...Object.keys(FIRST_DRAFT), ...P5_DRAFT_KEYS]),
    labMode: false,
    wrapCopy: (base) => createDraftCopyPort(base, testBuildOverlay(base.locale)),
    heldText: draftHeldText(FIRST_DRAFT),
  };
}
