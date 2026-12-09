// AppRoot (B1 P1 charter §0.5; the full test build's cutover): the composition root. It builds the
// shell's services over the real singletons once, starts the local-first ignition (C2) and firstBoot,
// lets the integrator compose the pages (composition.ts), gates the route table (RA-121) and draws
// ShellRoot inside the provider stack: gestures, Redux (v1's cold lane), the safe area with its initial
// metrics, the one SystemInsetsRoot, the Abyss tokens, the bundled typefaces, the copy port.
// v1's foreground reconciliation (AppLifecycle) runs on main, as v1 mounted it with the tabs.

import React, { useEffect, useMemo, useRef } from 'react';
import { Linking } from 'react-native';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { createNavigationContainerRef } from '@react-navigation/native';
import { store as reduxStore } from '../state/store.ts';
import { AppLifecycle } from '../experience/playback/AppLifecycle.tsx';
import { PRIVACY_POLICY_LABEL, PRIVACY_POLICY_URL } from '../legal/legalLinks.ts';
import { V2_FACE_SOURCES } from '../design/v2FaceSources.ts';
import { DirectionProvider } from '../design/v2/tokens/DirectionProvider.tsx';
import { TypefaceProvider } from '../design/v2/typeface/TypefaceProvider.tsx';
import { CopyProvider } from '../design/v2/copy/useCopy.ts';
import { LabModeProvider } from '../design/v2/components/ReservedSlot/labMode.tsx';
import { HeldTextProvider, type HeldTextLookup } from '../design/v2/components/ReservedSlot/heldText.tsx';
import { ShellRoot, type ShellNavigationRef } from '../pages/P1/ShellRoot.tsx';
import { BootStoreContext, bootStore, useBootRoute, type BootStore } from '../pages/P1/boot/useBoot.ts';
import { createAppCopyPort, heldKeyStatus } from '../pages/P1/copy/appCopy.ts';
import { gateRoutes } from '../pages/P1/navigation/routeGate.ts';
import { ROUTE_TABLE } from './routeTable.ts';
import { SystemInsetsRoot } from './SystemInsetsRoot.tsx';
import { TEST_BUILD_DEFAULTS, applyScreens, type Compose, type ShellNavigation, type ShellServices } from './composition.ts';
import { DEFAULT_FALLBACKS, ServicesContext } from './fallbacks.tsx';
import { bindShellServices, resolveConnectMoodOnly } from './shellBindings.ts';

export interface AppRootProps {
  /** The integrator's composition of the pages over the shell's services. */
  readonly compose?: Compose;
  /** Tests bind the services to fakes; the app binds the real singletons. */
  readonly bind?: (store: BootStore, navigation: ShellNavigation) => ShellServices & { ignite(): Promise<void> };
  readonly store?: BootStore;
  /** The bundled faces for Skia text; tests run without them. */
  readonly typefaces?: boolean;
  readonly subscribeLinks?: (onLink: (url: string) => void) => () => void;
  readonly resolveConnect?: () => void;
}

function navigationOver(ref: ShellNavigationRef): ShellNavigation {
  // The table's names are the pages' own (PageRoutes, augmented per page); the root stack is untyped.
  const go = (name: string, params?: object) => (ref.navigate as unknown as (n: string, p?: object) => void)(name, params);
  return {
    push: (name, params) => { if (ref.isReady()) go(name, params); },
    goBack: () => { if (ref.isReady() && ref.canGoBack()) ref.goBack(); },
    openLegalDoc: (doc) => { if (ref.isReady()) go('P1.legalDoc', { doc }); },
  };
}

export function AppRoot({ compose, bind = bindShellServices, store = bootStore, typefaces = true, subscribeLinks, resolveConnect = resolveConnectMoodOnly }: AppRootProps) {
  const navRef = useRef<ShellNavigationRef>(createNavigationContainerRef()).current;
  const services = useMemo(() => bind(store, navigationOver(navRef)), [bind, store, navRef]);
  useEffect(() => { void services.ignite().catch(() => {}); }, [services]);
  const composition = useMemo(() => compose?.(services) ?? {}, [compose, services]);
  const copy = useMemo(() => {
    const base = createAppCopyPort({ budgets: composition.copyBudgets });
    return composition.wrapCopy ? composition.wrapCopy(base) : base;
  }, [composition]);
  const ports = useMemo(() => (composition.nowPlaying ? { ...services.shell, nowPlaying: composition.nowPlaying } : services.shell), [services, composition.nowPlaying]);
  const routes = useMemo(
    () => gateRoutes(applyScreens(composition.routes ?? ROUTE_TABLE, composition.screens), composition.keyStatus ?? heldKeyStatus, { mode: composition.gateMode ?? TEST_BUILD_DEFAULTS.gateMode }).admitted,
    [composition.routes, composition.screens, composition.gateMode, composition.keyStatus],
  );
  const fallbacks = useMemo(() => ({ ...DEFAULT_FALLBACKS, ...composition.fallbacks }), [composition.fallbacks]);
  const context = useMemo(() => ({ ...services, resolveConnect }), [services, resolveConnect]);
  const openURL = useMemo(() => (url: string) => Linking.openURL(url).then(() => undefined), []);

  const PageProviders = composition.Providers ?? Passthrough;
  const held = composition.heldText;

  const shell = (
    <CopyProvider port={copy}>
      <HeldTextProvider lookup={held ?? NO_HELD_TEXT}>
      <LabModeProvider value={composition.labMode ?? TEST_BUILD_DEFAULTS.labMode}>
        <ServicesContext.Provider value={context}>
          <BootStoreContext.Provider value={store}>
            <MainLifecycle />
          </BootStoreContext.Provider>
          <PageProviders>
          <ShellRoot
            ports={ports}
            routes={routes}
            store={store}
            fallbacks={fallbacks}
            language="en"
            script="latin"
            privacy={{ url: PRIVACY_POLICY_URL, label: PRIVACY_POLICY_LABEL }}
            privacyContact={null}
            openURL={openURL}
            onLink={composition.onLink}
            navigationRef={navRef}
            {...(subscribeLinks ? { subscribeLinks } : {})}
          />
          </PageProviders>
        </ServicesContext.Provider>
      </LabModeProvider>
      </HeldTextProvider>
    </CopyProvider>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={reduxStore}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SystemInsetsRoot>
            <DirectionProvider direction="abyss">
              {typefaces ? <TypefaceProvider sources={V2_FACE_SOURCES}>{shell}</TypefaceProvider> : shell}
            </DirectionProvider>
          </SystemInsetsRoot>
        </SafeAreaProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}

const NO_HELD_TEXT: HeldTextLookup = () => null;

function Passthrough({ children }: { readonly children?: React.ReactNode }) {
  return <>{children}</>;
}

/** v1's foreground reconciliation, on main only. */
function MainLifecycle() {
  return useBootRoute().name === 'main' ? <AppLifecycle /> : null;
}
