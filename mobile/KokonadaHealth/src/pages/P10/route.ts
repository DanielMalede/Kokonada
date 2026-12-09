// P10's route entry (C0 contract; B1 P1 charter §5): `P10.onboarding`, the boot machine's onboarding route, drawing a
// field. Its regulatedKeys are derived from copy/keys.ts (RA-158), never hand-listed. The page reads its ports from
// OnboardingPortsContext, which the composition root provides above it.

import type { ComponentType } from 'react';
import type { PageRoute } from '../P1/navigation/contract.ts';
import { P10_REGULATED_KEYS } from './copy/keys.ts';
import { OnboardingPage } from './OnboardingPage.tsx';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P10.onboarding': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  {
    name: 'P10.onboarding',
    group: 'boot',
    boot: 'onboarding',
    field: true,
    component: OnboardingPage as ComponentType<object>,
    regulatedKeys: P10_REGULATED_KEYS,
  },
];
