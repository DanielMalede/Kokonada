// ShellRoot (B1 P1 charter §1 page entry; §4, §5): the shell every page plugs into. It reads the boot
// machine (a module-level store, invariant 12) and draws its route in the root stack, with the shell's
// ports in context for P1's own screens. The composition root (src/app/AppRoot.tsx) builds the ports
// and the route table and passes them in; this file holds no singleton and imports no adapter.
//   · The boot deadline (DEC-087: 3000 ms) ends `reading` even when the store hangs (invariant 5).
//   · One splash hide per native showing (invariant 8): when the first route past `boot` resolves, or at
//     the deadline.
//   · Deep links: read here, handed to the machine as LINK (never a route), delivered once, only on
//     connect or main, only to their uid (invariant 11); an unconsumed `error=` link shows
//     shell.link.notConnected on main.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager } from 'react-native';
import { NavigationContainer, DarkTheme, DefaultTheme, StackActions, createNavigationContainerRef, type NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { CatalogLanguage } from '../../app/ports/common.ts';
import type { TextScript } from '../../design/v2/components/Text/Text.tsx';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { resolveRoute } from './boot/bootMachine.ts';
import { BootStoreContext, bootStore as processStore, useBootState, type BootStore } from './boot/useBoot.ts';
import type { BootRouteName, PageRoute, ShellPorts } from './navigation/contract.ts';
import { RootStack } from './navigation/RootStack.tsx';
import { ShellContext, type ShellContextValue } from './navigation/shellContext.ts';
import { createLinkGate, isErrorLink } from './navigation/linkHold.ts';
import { subscribeLinks as realSubscribeLinks } from './navigation/linking.ts';
import type { AnyScreen } from './navigation/screenLayout.tsx';

export const BOOT_DEADLINE_MS = 3000;

export type ShellNavigationRef = NavigationContainerRefWithCurrent<Record<string, object | undefined>>;

export interface ShellRootProps {
  readonly ports: ShellPorts;
  /** The admitted route table (after the RA-121 gate). */
  readonly routes: readonly PageRoute[];
  readonly store?: BootStore;
  readonly fallbacks?: Partial<Record<BootRouteName, AnyScreen>>;
  readonly language: CatalogLanguage;
  readonly script: TextScript;
  readonly privacy: ShellContextValue['privacy'];
  readonly privacyContact: string | null;
  readonly openURL: (url: string) => Promise<void>;
  /** A page's handler for a delivered link; true when it took it. */
  readonly onLink?: (url: string) => boolean;
  readonly navigationRef?: ShellNavigationRef;
  readonly bootDeadlineMs?: number;
  readonly subscribeLinks?: (onLink: (url: string) => void) => () => void;
  readonly now?: () => number;
}

const monotonic = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export function ShellRoot(props: ShellRootProps) {
  const store = props.store ?? processStore;
  return (
    <BootStoreContext.Provider value={store}>
      <Shell {...props} store={store} />
    </BootStoreContext.Provider>
  );
}

function Shell({
  ports, routes, store, fallbacks = {}, language, script, privacy, privacyContact, openURL, onLink, navigationRef,
  bootDeadlineMs = BOOT_DEADLINE_MS, subscribeLinks = realSubscribeLinks, now = monotonic,
}: ShellRootProps & { readonly store: BootStore }) {
  const tokens = useTokens();
  const tier = useMotionPolicy(ports.motion);
  const state = useBootState();
  const route = resolveRoute(state);
  const ownRef = useRef<ShellNavigationRef>(navigationRef ?? createNavigationContainerRef()).current;
  const [linkNotice, setLinkNotice] = useState(false);
  const hidden = useRef(false);
  const gate = useMemo(() => createLinkGate(now), [now]);
  const linkAt = useRef(0);

  const hideSplash = useCallback(() => {
    if (hidden.current) return;
    hidden.current = true;
    try { ports.splash.hide(); } catch { /* no native splash: nothing to hide */ }
  }, [ports.splash]);

  useEffect(() => {
    const timer = setTimeout(() => { store.dispatch({ type: 'DEADLINE' }); hideSplash(); }, bootDeadlineMs);
    return () => clearTimeout(timer);
  }, [store, bootDeadlineMs, hideSplash]);

  useEffect(() => {
    if (route.name !== 'boot') hideSplash();
  }, [route.name, hideSplash]);

  useEffect(() => subscribeLinks((url) => {
    if (!gate.admit(url)) return;
    linkAt.current = now();
    store.dispatch({ type: 'LINK', url });
  }), [subscribeLinks, gate, store, now]);

  // Delivery: once, on connect or main, to its uid only; past its time to live it is dropped.
  const link = state.link;
  useEffect(() => {
    if (!link) return;
    if (route.name !== 'connect' && route.name !== 'main') return;
    if (link.uid !== state.facts.uid) return;
    store.dispatch({ type: 'LINK_DELIVERED' });
    if (!gate.fresh(linkAt.current)) return;
    const taken = onLink?.(link.url) === true;
    if (!taken && route.name === 'main' && isErrorLink(link.url)) setLinkNotice(true);
  }, [link, route.name, state.facts.uid, store, onLink, gate]);

  const shell = useMemo<ShellContextValue>(() => ({ ports, tier, language, script, privacy, privacyContact, openURL }), [ports, tier, language, script, privacy, privacyContact, openURL]);
  const base = tokens.face === 'light' ? DefaultTheme : DarkTheme;
  const theme = useMemo(() => ({
    ...base,
    colors: { ...base.colors, background: tokens.color.ground.hex, card: tokens.color.ground.hex, text: tokens.color.text.primary.hex, border: tokens.color.ground.hex, primary: tokens.color.text.primary.hex, notification: tokens.color.text.primary.hex },
  }), [base, tokens]);
  const dismissLink = useCallback(() => setLinkNotice(false), []);

  // A tab is not a navigator route (MainTabs draws the tabs), so a page's navigate to a tab route (P3's Session, P8's
  // hand-offs) is unhandled: it pops back to main and selects that tab. Each request carries a fresh nonce, so asking
  // for the same tab again selects it again.
  const tabNonce = useRef(0);
  const onUnhandledAction = useCallback((action: Readonly<{ type: string; payload?: object }>) => {
    if (action.type !== 'NAVIGATE' && action.type !== 'PUSH') return;
    const name = (action.payload as { name?: unknown } | undefined)?.name;
    const target = routes.find((r) => r.group === 'tabs' && r.name === name);
    if (!target?.tab || !ownRef.isReady()) return;
    tabNonce.current += 1;
    ownRef.dispatch(StackActions.popTo('P1.main', { tab: target.tab, nonce: tabNonce.current }));
  }, [routes, ownRef]);

  return (
    <ShellContext.Provider value={shell}>
      <NavigationContainer ref={ownRef} theme={theme} direction={I18nManager.isRTL ? 'rtl' : 'ltr'} onUnhandledAction={onUnhandledAction}>
        <RootStack
          route={route.name}
          ending={state.facts.session === 'ending'}
          ageEpoch={state.ageEpoch}
          routes={routes}
          fallbacks={fallbacks}
          navigationRef={ownRef}
          linkNotice={linkNotice}
          onLinkDismiss={dismissLink}
        />
      </NavigationContainer>
    </ShellContext.Provider>
  );
}
