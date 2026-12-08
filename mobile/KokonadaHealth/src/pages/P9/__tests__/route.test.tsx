import { R_KEYS, R_BUDGETS, P9_COPY_SPEC, N_KEYS } from '../copy/keys';
import { ROUTES, YouRoute } from '../route';
import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en';
import { CATALOG_HE, HELD_HE } from '../../../i18n/catalog.he';

// P9's route (B1 P1 charter §5; B1·RA-158) and its copy keys against the frozen catalogs (C0, D7).

describe('P9 · route', () => {
  it('declares P9.you, pushed, with its regulatedKeys derived from copy/keys.ts', () => {
    expect(ROUTES).toHaveLength(1);
    const [you] = ROUTES;
    expect({ name: you.name as string, group: you.group, component: you.component }).toEqual({ name: 'P9.you', group: 'pushed', component: YouRoute });
    expect(you.regulatedKeys).toBe(R_KEYS);
    expect([...you.regulatedKeys].sort()).toEqual(Object.keys(R_BUDGETS).sort());
  });
});

describe('P9 · copy keys against the catalogs', () => {
  it('every N key has text in both catalogs, and none is held', () => {
    for (const k of N_KEYS) {
      expect({ k, en: typeof CATALOG_EN[k], he: typeof CATALOG_HE[k], held: k in HELD_EN }).toEqual({ k, en: 'string', he: 'string', held: false });
    }
  });

  it('every R key is held in both catalogs and has no text', () => {
    for (const k of R_KEYS) {
      expect({ k, en: HELD_EN[k]?.text, he: HELD_HE[k]?.text, inCatalog: k in CATALOG_EN }).toEqual({ k, en: null, he: null, inCatalog: false });
    }
  });

  it('the spec classes each key once', () => {
    expect(Object.keys(P9_COPY_SPEC)).toHaveLength(N_KEYS.length + R_KEYS.length);
    for (const k of R_KEYS) expect(P9_COPY_SPEC[k].class).toBe('R');
  });
});
