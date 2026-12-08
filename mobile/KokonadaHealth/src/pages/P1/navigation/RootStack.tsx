// RootStack (B1 P1 charter §5): the auth-flow pattern over the machine's route. The boot group holds one
// screen at a time (boot routes never stack, invariant 7): the ground, age, ageBlocked, signIn,
// onboarding or connect. On `main` the group is MainTabs, the pushed group (P9.you, P6.integrations,
// P14.about, P3.playing…) and the modal group (P4.receipt, P5.consent). P1.legalDoc is the one modal
// allowed over the boot group, so it is in every set: pushed, never a reset, so the screen underneath
// stays mounted; a machine route change or an ageEpoch change closes it (P1-R2-4).

import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StackActions, useIsFocused, type NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { RouteName } from '../boot/bootMachine.ts';
import type { BootRouteName, PageRoute, TabName } from './contract.ts';
import { BootFrame } from '../boot/BootFrame.tsx';
import { MainTabs } from './MainTabs.tsx';
import { createChromeRectsSource } from './ChromeHost.tsx';
import { ScreenLayout, createFocusSource, stripFor, type AnyScreen } from './screenLayout.tsx';
import { stackOptions } from './screenOptions.ts';
import { useShell } from './shellContext.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';

const Stack = createNativeStackNavigator<Record<string, object | undefined>>();

/** What the stable screens read that changes while they stay mounted. */
interface RootChrome {
  readonly ending: boolean;
  readonly linkNotice: boolean;
  readonly onLinkDismiss: () => void;
  readonly onAvatar: () => void;
}
const RootChromeContext = createContext<RootChrome>({ ending: false, linkNotice: false, onLinkDismiss: () => {}, onAvatar: () => {} });

function Ground() {
  return <BootFrame ending={useContext(RootChromeContext).ending} />;
}

export interface RootStackProps {
  readonly route: RouteName;
  readonly ending: boolean;
  readonly ageEpoch: number;
  readonly routes: readonly PageRoute[];
  /** A screen for a boot route no page supplied yet (the test build's stand-ins). */
  readonly fallbacks: Partial<Record<BootRouteName, AnyScreen>>;
  readonly navigationRef: NavigationContainerRefWithCurrent<Record<string, object | undefined>>;
  readonly linkNotice: boolean;
  readonly onLinkDismiss: () => void;
}

/** Wraps a route's component in its screen layout, once per component (stable across renders). */
function useScreens(routes: readonly PageRoute[], signedIn: boolean, boot: ReturnType<typeof createChromeRectsSource>, main: ReturnType<typeof createChromeRectsSource>) {
  const cache = useRef(new Map<string, AnyScreen>());
  return useMemo(() => {
    const next = new Map<string, AnyScreen>();
    for (const route of routes) {
      const key = `${route.name}:${signedIn ? 1 : 0}`;
      const held = cache.current.get(key);
      if (held) { next.set(route.name, held); continue; }
      const Page = route.component;
      const strip = stripFor(route, signedIn);
      const rects = route.group === 'boot' ? boot : main;
      const Wrapped = (props: object) => {
        const isFocused = useIsFocused();
        const focus = useRef(createFocusSource(isFocused)).current;
        focus.set(isFocused);
        const nav = (props as { navigation?: { goBack(): void } }).navigation;
        return (
          <ScreenLayout focus={focus} rects={rects} strip={strip} onClose={route.group === 'boot' ? undefined : () => nav?.goBack()}>
            <Page {...props} />
          </ScreenLayout>
        );
      };
      Wrapped.displayName = `Screen(${route.name})`;
      cache.current.set(key, Wrapped);
      next.set(route.name, Wrapped);
    }
    return next;
  }, [routes, signedIn, boot, main]);
}

export function RootStack({ route, ending, ageEpoch, routes, fallbacks, navigationRef, linkNotice, onLinkDismiss }: RootStackProps) {
  const { tier } = useShell();
  const tokens = useTokens();
  const signedIn = route === 'main';
  const bootRects = useRef(createChromeRectsSource()).current;
  const mainRects = useRef(createChromeRectsSource()).current;
  const screens = useScreens(routes, signedIn, bootRects, mainRects);

  // A machine route change, or a reset of the age state, closes the reader (P1-R2-4).
  const seen = useRef({ route, ageEpoch });
  useEffect(() => {
    const before = seen.current;
    seen.current = { route, ageEpoch };
    if (before.route === route && before.ageEpoch === ageEpoch) return;
    const nav = navigationRef.current;
    if (nav && nav.isReady() && nav.getCurrentRoute()?.name === 'P1.legalDoc') nav.dispatch(StackActions.pop());
  }, [route, ageEpoch, navigationRef]);

  const byBoot = (name: BootRouteName): { name: string; component: AnyScreen } | null => {
    const page = routes.find((r) => r.boot === name);
    if (page) return { name: page.name, component: screens.get(page.name) as AnyScreen };
    const fallback = fallbacks[name];
    return fallback ? { name: `P1.fallback.${name}`, component: fallback } : null;
  };

  const tabs = useMemo(() => {
    const out: Partial<Record<TabName, { route: PageRoute; component: AnyScreen }>> = {};
    for (const r of routes) if (r.group === 'tabs' && r.tab && !out[r.tab]) out[r.tab] = { route: r, component: r.component };
    return out;
  }, [routes]);

  const MainScreen = useMemo(() => {
    const Main = ({ route: own }: { route?: { params?: { tab?: TabName; nonce?: number } } }) => {
      const isFocused = useIsFocused();
      const focus = useRef(createFocusSource(isFocused)).current;
      focus.set(isFocused);
      const chrome = useContext(RootChromeContext);
      const tab = own?.params?.tab;
      const request = tab !== undefined ? { tab, nonce: own?.params?.nonce ?? 0 } : undefined;
      return <MainTabs tabs={tabs} focus={focus} onAvatar={chrome.onAvatar} linkNotice={chrome.linkNotice} onLinkDismiss={chrome.onLinkDismiss} rects={mainRects} request={request} />;
    };
    return Main;
  }, [tabs, mainRects]);

  const hasYou = routes.some((r) => r.name === ('P9.you' as never));
  const chrome = useMemo<RootChrome>(() => ({
    ending,
    linkNotice,
    onLinkDismiss,
    onAvatar: () => {
      const nav = navigationRef.current;
      if (nav && nav.isReady() && hasYou) nav.navigate('P9.you' as never);
    },
  }), [ending, linkNotice, onLinkDismiss, navigationRef, hasYou]);

  let bootScreen: { name: string; component: AnyScreen } | null = null;
  if (route === 'boot') bootScreen = { name: 'P1.boot', component: Ground };
  else if (route === 'age') bootScreen = byBoot('age');
  else if (route === 'ageBlocked') bootScreen = byBoot('ageBlocked');
  else if (route === 'signIn') bootScreen = byBoot('signIn');
  else if (route === 'onboarding') bootScreen = byBoot('onboarding');
  else if (route === 'connect') bootScreen = byBoot('connect');
  if (route !== 'main' && bootScreen === null) bootScreen = { name: 'P1.boot', component: Ground };

  const pushed = routes.filter((r) => r.group === 'pushed');
  const modals = routes.filter((r) => r.group === 'modal');
  const reader = modals.find((r) => r.name === ('P1.legalDoc' as never));

  return (
    <RootChromeContext.Provider value={chrome}>
    <Stack.Navigator screenOptions={stackOptions(tier, tokens.color.ground.hex)}>
      {route === 'main' ? (
        <>
          <Stack.Screen name="P1.main" component={MainScreen} />
          {pushed.map((r) => <Stack.Screen key={r.name} name={r.name} component={screens.get(r.name) as AnyScreen} />)}
          <Stack.Group screenOptions={{ presentation: 'modal' }}>
            {modals.map((r) => <Stack.Screen key={r.name} name={r.name} component={screens.get(r.name) as AnyScreen} />)}
          </Stack.Group>
        </>
      ) : (
        <>
          {bootScreen && <Stack.Screen key={`${bootScreen.name}`} name={bootScreen.name} component={bootScreen.component} />}
          {reader && (
            <Stack.Group screenOptions={{ presentation: 'modal' }}>
              <Stack.Screen name={reader.name} component={screens.get(reader.name) as AnyScreen} />
            </Stack.Group>
          )}
        </>
      )}
    </Stack.Navigator>
    </RootChromeContext.Provider>
  );
}
