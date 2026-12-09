// P5's route entry (contract.ts PageRoute): one modal route, `P5.consent`, its regulatedKeys derived from copy/keys.ts.

import { ConsentRoute } from '../ConsentPage';
import { REGULATED_KEYS } from '../copy/keys';
import { ROUTES } from '../route';

describe('P5 route', () => {
  it('declares P5.consent in the modal group, drawing ConsentRoute, with no field', () => {
    expect(ROUTES).toHaveLength(1);
    const [r] = ROUTES;
    expect(r).toMatchObject({ name: 'P5.consent', group: 'modal', component: ConsentRoute });
    expect(r!.field).toBeFalsy();
  });

  it('regulatedKeys are copy/keys.ts REGULATED_KEYS', () => {
    expect(ROUTES[0]!.regulatedKeys).toBe(REGULATED_KEYS);
  });
});
