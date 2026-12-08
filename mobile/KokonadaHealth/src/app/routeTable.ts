// The route table (B1 P1 charter §5; C0 of the full test build). One entry per page that has routes, P1–P12 and
// P14 (P13 is the store assets), each read from the page's own src/pages/<P>/route.ts, so a page lane edits only
// its route.ts and never this file. The P1 lane composes RootStack and MainTabs over ROUTE_TABLE, and adds the
// RA-121 gate (a route enters only when every regulated key it renders is approved).
// Nothing App.tsx or index.js reaches imports this file before the cutover (OPS-506, assertPagesBoundary.mjs).

import type { PageRoute } from '../pages/P1/navigation/contract.ts';
import { ROUTES as P1 } from '../pages/P1/route.ts';
import { ROUTES as P2 } from '../pages/P2/route.ts';
import { ROUTES as P3 } from '../pages/P3/route.ts';
import { ROUTES as P4 } from '../pages/P4/route.ts';
import { ROUTES as P5 } from '../pages/P5/route.ts';
import { ROUTES as P6 } from '../pages/P6/route.ts';
import { ROUTES as P7 } from '../pages/P7/route.ts';
import { ROUTES as P8 } from '../pages/P8/route.ts';
import { ROUTES as P9 } from '../pages/P9/route.ts';
import { ROUTES as P10 } from '../pages/P10/route.ts';
import { ROUTES as P11 } from '../pages/P11/route.ts';
import { ROUTES as P12 } from '../pages/P12/route.ts';
import { ROUTES as P14 } from '../pages/P14/route.ts';

/** Each page's routes, by page id, in page order. */
export const PAGE_ROUTES: Readonly<Record<string, readonly PageRoute[]>> = { P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11, P12, P14 };

/** Every route, in page order. */
export const ROUTE_TABLE: readonly PageRoute[] = Object.values(PAGE_ROUTES).flat();
