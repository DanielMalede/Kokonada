// P6's routes (B3 P6 charter §1, P6-A: one page, two modes). `P6.connect` is the boot root for the `connect` boot route;
// `P6.integrations` is pushed from P9 and from P1's kokonada://integrations delivery. Each route's regulatedKeys are
// derived from copy/keys.ts (RA-158), never hand-listed.
//
// The composition root (P1's AppRoot) provides the ports once, above the navigator, through P6PortsProvider: the
// integrations binding (src/app/adapters/integrationsAdapter.ts: `port` and `extras`), P5's ConsentPort, the shell's
// connection, links, lifecycle and motion ports, the link deliveries, and onResolve, which dispatches
// CONNECT_RESOLVED{moodOnly|source}. With no provider a route draws nothing (fail closed).

import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { PageRoute } from '../P1/navigation/contract.ts';
import { ConnectPage, type ConnectPageProps } from './ConnectPage.tsx';
import { P6_REGULATED_KEYS } from './copy/keys.ts';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P6.connect': undefined;
    'P6.integrations': undefined;
  }
}

/** Everything ConnectPage takes but its mode and its back. */
export type P6Ports = Omit<ConnectPageProps, 'mode' | 'onBack'>;

const P6PortsContext = createContext<P6Ports | null>(null);

export function P6PortsProvider({ ports, children }: { readonly ports: P6Ports; readonly children?: ReactNode }) {
  return createElement(P6PortsContext.Provider, { value: ports }, children);
}

function ConnectRoute() {
  const ports = useContext(P6PortsContext);
  if (ports === null) return null;
  // Connect mode: system back exits the app and resolves nothing (the navigator's default); no back of its own.
  return createElement(ConnectPage, { ...ports, mode: 'connect', onBack: () => undefined });
}

interface PushedProps {
  readonly navigation?: { goBack(): void };
}

function IntegrationsRoute(props: PushedProps) {
  const ports = useContext(P6PortsContext);
  if (ports === null) return null;
  return createElement(ConnectPage, { ...ports, mode: 'integrations', onBack: () => props.navigation?.goBack() });
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P6.connect', group: 'boot', boot: 'connect', component: ConnectRoute, regulatedKeys: P6_REGULATED_KEYS },
  { name: 'P6.integrations', group: 'pushed', component: IntegrationsRoute, regulatedKeys: P6_REGULATED_KEYS },
];
