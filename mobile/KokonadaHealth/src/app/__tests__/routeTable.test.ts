import { PAGE_ROUTES, ROUTE_TABLE } from '../routeTable';

// C0 of the full test build: the route table lists every page that has routes, P1–P12 and P14 (P13 is the store
// assets and has none), each through its own src/pages/<P>/route.ts, so a page lane only ever edits its own entry.

describe('C0 · the route table', () => {
  it('lists every page P1–P12 and P14, in order, and never P13', () => {
    expect(Object.keys(PAGE_ROUTES)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12', 'P14']);
  });

  it('each page entry is a list, and the table is their concatenation in page order', () => {
    for (const [page, routes] of Object.entries(PAGE_ROUTES)) expect({ page, list: Array.isArray(routes) }).toEqual({ page, list: true });
    expect(ROUTE_TABLE).toEqual(Object.values(PAGE_ROUTES).flat());
  });

  it('each route is named for the page that declares it (`<P>.<route>`), once, with its regulatedKeys', () => {
    for (const [page, routes] of Object.entries(PAGE_ROUTES)) {
      for (const route of routes) {
        // PageRouteName is never until a page augments PageRoutes, so read the name as a string.
        const name: string = route.name;
        expect({ name, ok: name.startsWith(`${page}.`) && Array.isArray(route.regulatedKeys) }).toEqual({ name, ok: true });
      }
    }
    const names = ROUTE_TABLE.map((r) => r.name);
    expect(names.length).toBe(new Set(names).size);
  });
});
