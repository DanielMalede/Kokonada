import { checkCopy, createCopyPort } from '../../../design/v2/copy/CopyPort';
import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en';
import { CATALOG_HE, HELD_HE } from '../../../i18n/catalog.he';
import { P14_ABOUT_REGULATED_KEYS, P14_COPY_SPEC, P14_LICENCES_REGULATED_KEYS, P14_R_BUDGETS, p14Catalog } from '../copy/keys';

// B3 P14 spec §6: every key the page asks for, classed N or R as the spec's tables class it. The N keys carry the
// catalog's words (read only, C0); the R keys stay held (F3-B) and render as ReservedSlots at their budgets.

const R_KEYS = ['about.whatItIs', 'about.contact.line', 'about.accessibility.statement', 'about.controller', 'about.garmin.tm', 'about.terms.label', 'about.webDeletion.label'];

describe('P14 copy keys', () => {
  it('the spec\'s R keys are R, at the spec\'s character budgets', () => {
    expect(Object.keys(P14_R_BUDGETS).sort()).toEqual([...R_KEYS].sort());
    expect(Object.fromEntries(R_KEYS.map((k) => [k, P14_R_BUDGETS[k as keyof typeof P14_R_BUDGETS].chars]))).toEqual({
      'about.whatItIs': 140,
      'about.contact.line': 120,
      'about.accessibility.statement': 320,
      'about.controller': 80,
      'about.garmin.tm': 150,
      'about.terms.label': 24,
      'about.webDeletion.label': 40,
    });
    for (const k of R_KEYS) expect(P14_COPY_SPEC[k].class).toBe('R');
  });

  it('every N key has text in both catalogs and no R key has any (held)', () => {
    for (const [key, entry] of Object.entries(P14_COPY_SPEC)) {
      if (entry.class === 'N') expect({ key, en: typeof CATALOG_EN[key], he: typeof CATALOG_HE[key] }).toEqual({ key, en: 'string', he: 'string' });
      else expect({ key, en: key in CATALOG_EN, heldEn: key in HELD_EN, heldHe: key in HELD_HE }).toEqual({ key, en: false, heldEn: true, heldHe: true });
    }
  });

  it('the spec and its catalog slice pass the copy port\'s own check, and a strict port builds over them', () => {
    expect(checkCopy(P14_COPY_SPEC, { en: p14Catalog(CATALOG_EN) })).toEqual([]);
    const port = createCopyPort({ spec: P14_COPY_SPEC, catalogs: { en: p14Catalog(CATALOG_EN) }, mode: 'strict' });
    expect(port.text('about.version', { name: '1.0', code: 1 })).toBe('Version ⁨1.0⁩ (⁨1⁩)'); // each argument bidi-isolated (FSI … PDI)
    expect(port.resolve('about.whatItIs')).toEqual({ kind: 'reserved', reason: 'regulated', budget: { chars: 140, lines: 4 } });
  });

  it('the routes\' regulated keys are derived from the spec: about renders every R key and the two medical lines; licences none', () => {
    expect([...P14_ABOUT_REGULATED_KEYS].sort()).toEqual([...R_KEYS, 'legal.medical.consult', 'legal.medical.disclaimer', 'legal.reader.hint'].sort());
    expect(P14_LICENCES_REGULATED_KEYS).toEqual([]);
  });
});
