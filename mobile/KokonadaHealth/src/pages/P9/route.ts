// P9's route entry (B3 P9 charter §1; B1 P1 charter §5). `P9.you` is pushed from the TopBar avatar. Its
// component reads the ports the composition root provides through YouPortsContext and its focus through P1's
// useScreenFocus seam; its regulatedKeys are copy/keys.ts's R_KEYS, derived, never hand-listed (B1·RA-158).

import { createElement } from 'react';
import type { PageRoute } from '../P1/navigation/contract.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import { R_KEYS } from './copy/keys.ts';
import { useYouPorts, YouPage } from './YouPage.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P9.you': undefined;
  }
}

/** The pushed screen: the ports from YouPortsContext, the focus from the screen layout. */
export function YouRoute() {
  const ports = useYouPorts();
  const focused = useScreenFocus();
  return createElement(YouPage, { ports, focused });
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P9.you', group: 'pushed', component: YouRoute, regulatedKeys: R_KEYS },
];
