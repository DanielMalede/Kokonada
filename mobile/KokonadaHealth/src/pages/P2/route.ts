// P2's route entry: a stub from C0 of the full test build, so src/app/routeTable.ts lists every page from the
// first commit. The P2 lane replaces it: it declares its routes into PageRoutes (contract.ts) and exports them
// here, each with its regulatedKeys derived from its copy/keys.ts. Planned: `P2.session` (tabs, session; field).

import type { PageRoute } from '../P1/navigation/contract.ts';

export const ROUTES: readonly PageRoute[] = [];
