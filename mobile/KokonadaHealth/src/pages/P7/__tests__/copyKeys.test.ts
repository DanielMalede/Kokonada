import { checkCopy } from '../../../design/v2/copy/CopyPort.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { CATALOG_HE } from '../../../i18n/catalog.he.ts';
import { P7_COPY_SPEC, P7_N_KEYS, P7_PENDING_KEYS, P7_REGULATED_KEYS, p7CatalogEn } from '../copy/keys.ts';
import { ROUTES } from '../route.ts';

// P7's copy (spec §5): the N keys the catalogs carry, the R keys held (no text anywhere), and the N families the
// spec names by wildcard that no catalog carries yet (pending: listed, never declared, so a strict port still builds).

describe('P7 copy keys', () => {
  it('every declared N key has text in both catalogs; the spec and its catalog slice pass the port\'s own check', () => {
    for (const k of P7_N_KEYS) expect({ k, en: k in CATALOG_EN, he: k in CATALOG_HE }).toEqual({ k, en: true, he: true });
    expect(checkCopy(P7_COPY_SPEC, { en: p7CatalogEn() })).toEqual([]);
  });

  it('no R key carries text; the headline words, the confidence words and the legal keys are R', () => {
    for (const k of P7_REGULATED_KEYS) expect({ k, text: k in CATALOG_EN }).toEqual({ k, text: false });
    for (const k of ['body.state.readAs', 'state.fallback', 'state.word.rest.mid', 'body.confidence.low', 'body.consent.required.title', 'legal.aiDisclosure.short', 'legal.medical.disclaimer']) {
      expect(P7_REGULATED_KEYS).toContain(k);
    }
  });

  it('the pending keys are still missing from the catalogs, and are declared held so the port can serve them (the draft overlay, then the copy owner)', () => {
    for (const k of P7_PENDING_KEYS) expect({ k, inCatalog: k in CATALOG_EN, cls: P7_COPY_SPEC[k]?.class }).toEqual({ k, inCatalog: false, cls: 'R' });
  });

  it('never declares a dropped or banned key', () => {
    const all = Object.keys(P7_COPY_SPEC).join(' ');
    expect(all).not.toMatch(/readiness|drift|noSource\.action|stress score|vitals/i);
  });

  it('declares P7.body as the Body tab with its regulated keys derived from copy/keys.ts', () => {
    expect(ROUTES.map((r) => [r.name, r.group, r.tab])).toEqual([['P7.body', 'tabs', 'body']]);
    expect(ROUTES[0].regulatedKeys).toEqual(P7_REGULATED_KEYS);
  });
});
