// P2's route entry (B2 P2 charter §1): `P2.session`, a main tab, field:true. Its regulatedKeys are derived from
// copy/keys.ts, never hand-listed (R2b, RA-158). The component reads the session ports the composition root provides
// (SessionPortsProvider in SessionPage.tsx), so the route table needs no props.
//
// The page module (and the field, Skia and the hero under it) loads when the screen first renders, not when the route
// table is read: the table stays a light import for the shell and its tests.

import { createElement } from 'react';
import type { PageRoute } from '../P1/navigation/contract.ts';
import { P2_REGULATED_KEYS } from './copy/keys.ts';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P2.session': undefined;
  }
}

function SessionScreen() {
  const { SessionRoute } = require('./SessionPage.tsx') as typeof import('./SessionPage.tsx');
  return createElement(SessionRoute);
}

export const ROUTES: readonly PageRoute[] = [
  {
    name: 'P2.session',
    group: 'tabs',
    tab: 'session',
    field: true,
    component: SessionScreen,
    regulatedKeys: P2_REGULATED_KEYS,
  },
];
