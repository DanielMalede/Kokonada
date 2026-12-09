// P5's copy keys (spec §9): every key is in the catalogs (C0), N keys carry text and R keys are held there; the
// test-build draft holds only R keys, never an N key, and never reaches the catalogs.

import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en';
import { CATALOG_HE, HELD_HE } from '../../../i18n/catalog.he';
import { N_KEYS, R_BUDGETS, R_KEYS, REGULATED_KEYS } from '../copy/keys';
import { TEST_BUILD_DRAFT_EN } from '../copy/testBuildDraft';

describe('P5 copy keys', () => {
  it('every N key has text in both catalogs', () => {
    for (const key of N_KEYS) {
      expect({ key, en: typeof CATALOG_EN[key], he: typeof CATALOG_HE[key] }).toEqual({ key, en: 'string', he: 'string' });
    }
  });

  it('every R key is held in both catalogs, with a budget', () => {
    for (const key of R_KEYS) {
      expect({ key, en: key in HELD_EN, he: key in HELD_HE, budget: key in R_BUDGETS }).toEqual({ key, en: true, he: true, budget: true });
    }
  });

  it('regulatedKeys are derived from R_KEYS, never hand-listed', () => {
    expect([...REGULATED_KEYS].sort()).toEqual([...R_KEYS].sort());
  });

  it('the draft words only R keys, and no catalog carries draft text', () => {
    for (const key of Object.keys(TEST_BUILD_DRAFT_EN.keys)) {
      expect({ key, r: (R_KEYS as readonly string[]).includes(key) }).toEqual({ key, r: true });
      expect(CATALOG_EN[key]).toBeUndefined();
    }
  });

  it('RA-103: the pair labels are 12 characters or fewer', () => {
    for (const key of ['consent.decline', 'consent.agree'] as const) {
      expect(TEST_BUILD_DRAFT_EN.keys[key]!.length).toBeLessThanOrEqual(12);
    }
    expect(CATALOG_EN['consent.retry']!.length).toBeLessThanOrEqual(12);
  });

  it('the draft document stays within the spec budget (7 sections or fewer, 2,000 EN characters)', () => {
    const doc = TEST_BUILD_DRAFT_EN.document;
    expect(doc.length).toBeLessThanOrEqual(7);
    const chars = doc.reduce((n, s) => n + s.heading.length + s.paragraphs.join('').length, 0);
    expect(chars).toBeLessThanOrEqual(2000);
  });

  it('the draft names no Garmin category and no Training Readiness (item 23, CMP-058)', () => {
    const all = JSON.stringify(TEST_BUILD_DRAFT_EN);
    expect(all).not.toMatch(/Garmin|Training Readiness|readiness/i);
  });
});
