// P7's route entry (charter §1: `P7.body`, a main tab, in flow, not a field tab). The route component reads its
// BodyPort from BodyRouteContext, which the composition root (P1's AppRoot) provides; its regulated keys are
// derived from copy/keys.ts, never hand-listed.

import type { PageRoute } from '../P1/navigation/contract.ts';
import { BodyRoute } from './BodyPage.tsx';
import { P7_REGULATED_KEYS } from './copy/keys.ts';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P7.body': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P7.body', group: 'tabs', tab: 'body', component: BodyRoute, regulatedKeys: P7_REGULATED_KEYS },
];
