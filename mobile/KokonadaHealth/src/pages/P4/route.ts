// P4's routes (B2 P4 charter §1): `P4.receipt {trackId}`, in the modal group, so P1's strip sits at its bottom and the
// playing cover stays visible while P4 covers playback (CMP-010). Its regulatedKeys are derived from copy/keys.ts.

import type { PageRoute } from '../P1/navigation/contract.ts';
import { REGULATED_KEYS } from './copy/keys.ts';
import { ReceiptRoute } from './ReceiptPage.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P4.receipt': { readonly trackId: string };
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P4.receipt', group: 'modal', component: ReceiptRoute, regulatedKeys: REGULATED_KEYS },
];
