import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { P6_REGULATED_KEYS } from '../copy/keys.ts';
import { ROUTES } from '../route.ts';

// P6's routes (charter §1, P6-A): one page, two modes. `P6.connect` is the boot root for the `connect` boot route;
// `P6.integrations` is pushed (from P9 and from P1's link delivery). regulatedKeys come from copy/keys.ts.
describe('P6 routes', () => {
  it('declares P6.connect (boot, connect) and P6.integrations (pushed)', () => {
    expect(ROUTES.map((r) => [r.name, r.group, r.boot ?? null])).toEqual([
      ['P6.connect', 'boot', 'connect'],
      ['P6.integrations', 'pushed', null],
    ]);
  });

  it('regulatedKeys are derived from copy/keys.ts', () => {
    for (const r of ROUTES) expect(r.regulatedKeys).toEqual(P6_REGULATED_KEYS);
  });

  it('a route with no P6 ports above it draws nothing (fail closed, no guess)', async () => {
    for (const r of ROUTES) {
      let tree!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => { tree = ReactTestRenderer.create(React.createElement(r.component)); });
      expect(tree.toJSON()).toBeNull();
    }
  });
});
