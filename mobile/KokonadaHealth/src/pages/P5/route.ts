// P5's route entry (B3 P5 charter §1; contract.ts PageRoute). One route, `P5.consent`, in P1's modal group, on the
// ground only (no field). Its regulatedKeys are copy/keys.ts's REGULATED_KEYS, derived, never hand-listed (B1·RA-158).
// The component reads its ports from ConsentPageContext, which the composition root provides with the consent
// adapter's `modal` (src/app/adapters/consentAdapterProduction.ts).

import type { PageRoute } from '../P1/navigation/contract.ts';
import { ConsentRoute } from './ConsentPage.tsx';
import { REGULATED_KEYS } from './copy/keys.ts';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    /** No params: the request (its id and intent) is the consent adapter's current presentation (B3X-1 C). */
    'P5.consent': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P5.consent', group: 'modal', component: ConsentRoute, regulatedKeys: REGULATED_KEYS },
];
