// P7's route entry: a stub from C0 of the full test build, so src/app/routeTable.ts lists every page from the
// first commit. The P7 lane replaces it: it declares its routes into PageRoutes (contract.ts) and exports them
// here, each with its regulatedKeys derived from its copy/keys.ts. Planned: `P7.body` (tabs, body).

import type { PageRoute } from '../P1/navigation/contract.ts';

export const ROUTES: readonly PageRoute[] = [];
