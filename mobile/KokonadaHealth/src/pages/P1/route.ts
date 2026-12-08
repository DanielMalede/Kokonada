// P1's routes (B1 P1 charter §4, §5): the two age screens in the boot group, and the legal reader in the
// modal group (the one modal allowed over the boot group, DEC-194 item 88). Each route's regulatedKeys are
// its R keys from copy/keys.ts, derived, never hand-listed (RA-158). P1 also owns the shell itself
// (RootStack, MainTabs), which no route row names.

import type { ComponentType } from 'react';
import type { PageRoute } from './navigation/contract.ts';
import { P1_ROUTE_R_KEYS } from './copy/keys.ts';
import { AgeBlockedRoute, AgeRoute } from './age/AgeRoutes.tsx';
import { LegalDocRoute } from './navigation/LegalDocRoute.tsx';

declare module './navigation/contract.ts' {
  interface PageRoutes {
    'P1.age': undefined;
    'P1.ageBlocked': undefined;
    'P1.legalDoc': { readonly doc: 'privacy' | 'terms' };
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P1.age', group: 'boot', boot: 'age', component: AgeRoute, regulatedKeys: P1_ROUTE_R_KEYS['P1.age'] },
  { name: 'P1.ageBlocked', group: 'boot', boot: 'ageBlocked', component: AgeBlockedRoute, regulatedKeys: P1_ROUTE_R_KEYS['P1.ageBlocked'] },
  { name: 'P1.legalDoc', group: 'modal', component: LegalDocRoute as ComponentType<object>, regulatedKeys: P1_ROUTE_R_KEYS['P1.legalDoc'] },
];
