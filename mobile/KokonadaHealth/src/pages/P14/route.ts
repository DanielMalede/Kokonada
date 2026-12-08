// P14's routes (B3 P14 charter §1; P1 charter §5 the pushed group): `P14.about`, pushed from P9's About row, and
// `P14.licences`, pushed from P14.about's licences row (P14-D, RA-123). Their regulatedKeys come from copy/keys.ts.
//
// P14.licences requires its view on its first render, never at import, so the notices module (about half a megabyte
// of licence text) loads only when the route opens.

import React, { type ComponentType } from 'react';
import type { PageRoute } from '../P1/navigation/contract.ts';
import { AboutPage } from './AboutPage.tsx';
import { P14_ABOUT_REGULATED_KEYS, P14_LICENCES_REGULATED_KEYS } from './copy/keys.ts';
import type { LicencesViewProps } from './licences/LicencesView.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P14.about': undefined;
    'P14.licences': undefined;
  }
}

function LicencesRoute(props: LicencesViewProps) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the lazy load RA-123 asks for
  const { LicencesView } = require('./licences/LicencesView.tsx') as typeof import('./licences/LicencesView.tsx');
  return React.createElement(LicencesView, props);
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P14.about', group: 'pushed', component: AboutPage as ComponentType<object>, regulatedKeys: P14_ABOUT_REGULATED_KEYS },
  { name: 'P14.licences', group: 'pushed', component: LicencesRoute as ComponentType<object>, regulatedKeys: P14_LICENCES_REGULATED_KEYS },
];
