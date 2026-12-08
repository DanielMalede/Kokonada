import { ROUTES } from '../../pages/P1/route';
import { P1_R_KEYS, P1_ROUTE_R_KEYS, SHELL_MAIN_R_KEYS } from '../../pages/P1/copy/keys';
import { gateRoutes } from '../../pages/P1/navigation/routeGate';
import { heldKeyStatus } from '../../pages/P1/copy/appCopy';
import type { PageRoute } from '../../pages/P1/navigation/contract';

// shadow.regulatedSlots (B1 P1 charter §0.3, RA-121, RA-158). A route enters the production table only
// when every regulated key it renders is approved; its regulatedKeys are derived from its page's
// copy/keys.ts R class, never hand-listed. A planted route keeps the test from passing on an empty table.

const Planted = () => null;
const planted = (name: string, group: PageRoute['group'], regulatedKeys: readonly string[]): PageRoute => ({ name: name as never, group, component: Planted, regulatedKeys });

describe('shadow.regulatedSlots', () => {
  it('each P1 route carries exactly the R keys its page derives for it', () => {
    expect(ROUTES.map((r) => r.name)).toEqual(['P1.age', 'P1.ageBlocked', 'P1.legalDoc']);
    for (const route of ROUTES) {
      const name = route.name as string as keyof typeof P1_ROUTE_R_KEYS;
      expect({ name, keys: [...route.regulatedKeys].sort() }).toEqual({ name, keys: [...P1_ROUTE_R_KEYS[name]].sort() });
    }
  });

  it('the routes and the shell together cover every P1 R key, and nothing else', () => {
    const used = new Set<string>([...ROUTES.flatMap((r) => r.regulatedKeys), ...SHELL_MAIN_R_KEYS]);
    expect([...used].sort()).toEqual(Object.keys(P1_R_KEYS).sort());
  });

  it('enforce: a held key refuses its route; an undeclared key refuses it; a route with none enters', () => {
    const table = [
      planted('P90.held', 'pushed', ['age.title']),
      planted('P90.undeclared', 'pushed', ['planted.undeclared.key']),
      planted('P90.clean', 'pushed', []),
    ];
    const { admitted, refused } = gateRoutes(table, heldKeyStatus, { mode: 'enforce' });
    expect(admitted.map((r) => r.name)).toEqual(['P90.clean']);
    expect(refused.map((r) => r.name)).toEqual(['P90.held', 'P90.undeclared']);
  });

  it('enforce: the shell\'s policy notice key joins every tabs route', () => {
    const { refused } = gateRoutes([planted('P90.tab', 'tabs', [])], heldKeyStatus, { mode: 'enforce' });
    expect(refused).toEqual([{ name: 'P90.tab', keys: ['shell.notice.policyChanged'] }]);
  });

  it('enforce: an approved key admits its route', () => {
    const approved = (k: string) => (k === 'age.title' ? 'approved' as const : heldKeyStatus(k));
    expect(gateRoutes([planted('P90.ok', 'pushed', ['age.title'])], approved, { mode: 'enforce' }).admitted).toHaveLength(1);
  });

  it('preview (the test build): every route enters and the held ones are still reported', () => {
    const { admitted, refused } = gateRoutes(ROUTES, heldKeyStatus, { mode: 'preview' });
    expect(admitted).toHaveLength(ROUTES.length);
    expect(refused.map((r) => r.name)).toEqual(['P1.age', 'P1.ageBlocked', 'P1.legalDoc']);
  });
});
