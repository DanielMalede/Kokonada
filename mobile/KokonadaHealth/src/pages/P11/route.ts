// P11's route entry (B1 P11 charter §1; P1 §5): the boot machine's `signIn` route, drawn by SignInPage. Its
// regulatedKeys are the page's R class from copy/keys.ts, derived and never hand-listed (RA-158). The composition root
// provides P11PortsContext (SignInPage.tsx) above it: the sign-in adapter, ShellPorts.links, .age and .motion.

import type { PageRoute } from '../P1/navigation/contract.ts';
import { P11_REGULATED_KEYS } from './copy/keys.ts';
import { SignInRoute } from './SignInPage.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P11.signIn': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P11.signIn', group: 'boot', boot: 'signIn', component: SignInRoute, regulatedKeys: P11_REGULATED_KEYS },
];
