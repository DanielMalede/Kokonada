// P12's route entry: a stub from C0 of the full test build, so src/app/routeTable.ts lists every page from the
// first commit. The P12 lane replaces it: it declares its routes into PageRoutes (contract.ts) and exports them
// here, each with its regulatedKeys derived from its copy/keys.ts. Planned: none: P12 is the native splash and the BrandMark, drawn by other routes; the entry stays empty unless the lane adds one.

import type { PageRoute } from '../P1/navigation/contract.ts';

export const ROUTES: readonly PageRoute[] = [];
