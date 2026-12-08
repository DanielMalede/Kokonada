// P1's route entry: a stub from C0 of the full test build, so src/app/routeTable.ts lists every page from the
// first commit. The P1 lane replaces it: it declares its routes into PageRoutes (contract.ts) and exports them
// here, each with its regulatedKeys derived from its copy/keys.ts. Planned: `P1.age`, `P1.ageBlocked` (boot), `P1.legalDoc` (modal); P1 also owns the shell (RootStack, MainTabs).

import type { PageRoute } from './navigation/contract.ts';

export const ROUTES: readonly PageRoute[] = [];
