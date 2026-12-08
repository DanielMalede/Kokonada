import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import * as en from '../../../i18n/catalog.en.ts';
import { P6_COPY_SPEC, P6_HELD_LINES_2X, P6_NEUTRAL_KEYS, P6_REGULATED_KEYS, P6_REGULATED_SPEC } from '../copy/keys.ts';

// P6's keys against C0's frozen catalogs: every N key it asks for has text, every R key is held (no text in this tree).
describe('P6 copy keys', () => {
  it('every N key has en text', () => {
    const missing = P6_NEUTRAL_KEYS.filter((k) => typeof CATALOG_EN[k] !== 'string');
    expect(missing).toEqual([]);
  });

  it('every R key is held in the catalog and has no text', () => {
    const heldCatalog = Object.values(en).find((v) => v && typeof v === 'object' && v !== CATALOG_EN && 'connect.lead' in (v as object)) as
      | Record<string, { text: null }>
      | undefined;
    expect(heldCatalog).toBeDefined();
    for (const k of P6_REGULATED_KEYS) {
      expect(heldCatalog![k]).toBeDefined();
      expect(heldCatalog![k].text).toBeNull();
      expect(CATALOG_EN[k]).toBeUndefined();
    }
  });

  it('the regulated keys are derived from the spec, each with a 2.0 line count not below its 1.0 one', () => {
    expect([...P6_REGULATED_KEYS].sort()).toEqual(Object.keys(P6_REGULATED_SPEC).sort());
    for (const k of P6_REGULATED_KEYS) expect(P6_HELD_LINES_2X[k]).toBeGreaterThanOrEqual(P6_REGULATED_SPEC[k].budget.lines);
    expect(Object.keys(P6_COPY_SPEC)).toHaveLength(P6_NEUTRAL_KEYS.length + P6_REGULATED_KEYS.length);
  });
});
