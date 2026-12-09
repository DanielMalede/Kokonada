// P8's route entry (B1 P1 charter §5; P8 charter §1): the Archive tab. Its regulatedKeys are derived from
// copy/keys.ts (none: P8-D B carries no T11 string). The screen reads its ports from ArchivePortsContext, which the
// composition root provides from createProductionArchiveAdapter and the shell's connection and motion ports.

import type { PageRoute } from '../P1/navigation/contract.ts';
import { ArchiveScreen } from './ArchivePage.tsx';
import { REGULATED_KEYS } from './copy/keys.ts';

declare module '../P1/navigation/contract.ts' {
  interface PageRoutes {
    'P8.archive': undefined;
  }
}

export const ROUTES: readonly PageRoute[] = [
  { name: 'P8.archive', group: 'tabs', tab: 'archive', component: ArchiveScreen, regulatedKeys: REGULATED_KEYS },
];
