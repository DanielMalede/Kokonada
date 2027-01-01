import { checkCopy, type CopySpec } from '../../design/v2/copy/CopyPort';
import { CATALOG_EN, HELD_EN } from '../catalog.en';
import { CATALOG_HE, HELD_HE } from '../catalog.he';

// PR-SEAMS (the B1-B3 build plan, D5 A): the copy catalogs, frozen as key sets the charters list, so the
// page lanes build in parallel without each adding its keys to one file. No key carries final wording here:
//   · an N key's text is its placeholder ⟦key⟧ until the designer words it (the one exception is
//     P12 §7's `brand.mark.a11y`, whose text the charter gives);
//   · an R key (T11, legal, every slot with a legal duty: B1 charter §0.3) has no text at all in this tree
//     (F3-B, CopyPort's regulated-text rule). It is listed as held, `proposed`, for owner/M4 (RA-121).
// Hebrew joins at the cutover through the held branch (CopyPort's SUPPORTED_LOCALES): catalog.he.ts holds
// the same key sets, so parity is checked from the first commit.

const PLACEHOLDER = /^⟦[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*⟧$/;
const GIVEN: Readonly<Record<string, string>> = { 'brand.mark.a11y': 'Kokonada' };
const GERSHAYIM = '״';

const specOf = (n: Readonly<Record<string, string>>): CopySpec => Object.fromEntries(Object.keys(n).map((k) => [k, { class: 'N' as const }]));
const sorted = (o: object) => Object.keys(o).sort();

/** The voice-role guard (B1 charter §0.3, compliance P11-C5 and P10-C3): no U+05F4 in any text. */
const gershayimIn = (catalog: Readonly<Record<string, string>>) => Object.entries(catalog).filter(([, text]) => text.includes(GERSHAYIM)).map(([k]) => k);

describe('PR-SEAMS · the copy catalogs', () => {
  it('every N key passes the copy port\'s own check (well-formed key, non-blank text, the ICU subset)', () => {
    expect(checkCopy(specOf(CATALOG_EN), { en: CATALOG_EN })).toEqual([]);
    expect(checkCopy(specOf(CATALOG_HE), { en: CATALOG_HE })).toEqual([]);
  });

  it('carries no wording: each N text is its placeholder, unless the charter gives the text', () => {
    for (const catalog of [CATALOG_EN, CATALOG_HE]) {
      for (const [key, text] of Object.entries(catalog)) {
        const ok = GIVEN[key] !== undefined ? text === GIVEN[key] : text === `⟦${key}⟧` && PLACEHOLDER.test(text);
        expect({ key, text, ok }).toEqual({ key, text, ok: true });
      }
    }
  });

  it('holds every R key without text, proposed, for owner/M4 (RA-121, F3-B)', () => {
    for (const held of [HELD_EN, HELD_HE]) {
      expect(Object.keys(held).length).toBeGreaterThan(0);
      for (const [key, entry] of Object.entries(held)) {
        expect({ key, entry }).toEqual({ key, entry: { status: 'proposed', text: null, by: 'owner/M4' } });
      }
    }
  });

  it('a held key is never also an N key, and the copy port refuses text for one', () => {
    const both = Object.keys(HELD_EN).filter((k) => Object.prototype.hasOwnProperty.call(CATALOG_EN, k));
    expect(both).toEqual([]);
    const key = 'age.notice';
    expect(Object.keys(HELD_EN)).toContain(key);
    const spec: CopySpec = { ...specOf(CATALOG_EN), [key]: { class: 'R', budget: { chars: 320, lines: 6 } } };
    expect(checkCopy(spec, { en: { ...CATALOG_EN, [key]: 'planted wording' } }).map((p) => `${p.code}:${p.key}`)).toEqual([`regulated-text:${key}`]);
  });

  it('en and he hold the same key sets', () => {
    expect(sorted(CATALOG_HE)).toEqual(sorted(CATALOG_EN));
    expect(sorted(HELD_HE)).toEqual(sorted(HELD_EN));
  });

  it('carries the names the charters fix, in their class', () => {
    // P1 §8: the age names are final (regulatory P11-10); P11 §6 and P10 §6; P12 §7.
    const n = ['age.field.month', 'age.field.year', 'age.continue', 'age.hint', 'age.invalid.month', 'age.invalid.year',
      'age.invalid.future', 'age.blocked.close', 'shell.notice.signInIncomplete', 'legal.reader.close', 'legal.reader.version',
      'signIn.wait.hint', 'signIn.wait.over', 'signIn.error.rateLimitedLater', 'onboarding.continue', 'onboarding.begin',
      'onboarding.skip', 'onboarding.pager.a11y', 'onboarding.plate.hint', 'brand.mark.a11y', 'session.failure.offline', 'session.failure.generic'];
    const r = ['age.title', 'age.notice', 'age.controller', 'age.consent.label', 'age.blocked.title', 'age.blocked.body',
      'age.blocked.mistake', 'shell.notice.accountDeleted', 'shell.notice.policyChanged', 'legal.reader.online', 'legal.reader.hint',
      'signIn.tagline', 'signIn.parental', 'signIn.terms.label', 'signIn.notice.firstLayer.who', 'signIn.notice.firstLayer.recipients',
      'signIn.notice.firstLayer.choice', 'legal.aiDisclosure.short', 'legal.medical.disclaimer', 'legal.medical.consult', 'session.heart.explain',
      // BE-583 (owner D, 2026-12-22): the note on a learned facet a heart rate informed; health copy, owner (c)
      'learned.fromHeart.note'];
    for (const key of n) expect({ key, n: key in CATALOG_EN }).toEqual({ key, n: true });
    for (const key of r) expect({ key, held: key in HELD_EN }).toEqual({ key, held: true });
  });

  it('carries no key the charters removed or struck', () => {
    const removed = [/^shell\.notice\.ageBlocked$/, /^shell\.offline\.(title|still)$/, /^signIn\.error\.playServices$/,
      /^signIn\.terms\.openFailed$/, /^signIn\.notice\.firstLayer\.use$/, /^signIn\.notice\.age$/, /^onboarding\.age\./, /^idle\.reason$/,
      /^session\.withdrawalOwed\./, /^body\.garmin\.readiness$/];
    const all = [...Object.keys(CATALOG_EN), ...Object.keys(HELD_EN)];
    expect(all.filter((k) => removed.some((re) => re.test(k)))).toEqual([]);
  });

  it('no text carries U+05F4, and a planted one is found', () => {
    expect(gershayimIn(CATALOG_EN)).toEqual([]);
    expect(gershayimIn(CATALOG_HE)).toEqual([]);
    expect(gershayimIn({ ...CATALOG_HE, 'signIn.tagline': `x${GERSHAYIM}y` })).toEqual(['signIn.tagline']);
  });
});
