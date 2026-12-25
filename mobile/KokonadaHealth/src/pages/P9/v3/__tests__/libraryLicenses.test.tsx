// The licences document lists every shipped library (scripts/licenses): name, version, licence id and copyright line, and
// each distinct licence text once. It is a virtualised list, so it opens fast with 120 libraries and 90 texts behind it.
import React from 'react';
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { LIBRARY_LICENSES as data } from '../libraryLicenses.generated';
import { licenseRows as rowsOf } from '../libraryLicenseRows';
import { DocScreen } from '../DocScreen';

const licenseRows = rowsOf();
const flat = (n: { props: { style?: unknown } }) => ([] as object[]).concat(n.props.style as object).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {}) as { writingDirection?: string; textAlign?: string };

describe('the rows of the list', () => {
  it('one row per library, then the heading, then one row per distinct text, numbered from 1', () => {
    const libs = licenseRows.filter((r) => r.kind === 'lib');
    const textRows = licenseRows.filter((r) => r.kind === 'text');
    expect(libs).toHaveLength(data.libraries.length);
    expect(textRows).toHaveLength(Object.keys(data.texts).length);
    expect(licenseRows.findIndex((r) => r.kind === 'texts')).toBe(libs.length);
    expect(textRows.map((r) => (r.kind === 'text' ? r.n : 0))).toEqual(textRows.map((_, i) => i + 1));
  });

  it('a library points at the number of its own text; one without a text points at none', () => {
    const byN = new Map(licenseRows.flatMap((r) => (r.kind === 'text' ? [[r.n, r] as const] : [])));
    for (const r of licenseRows) {
      if (r.kind !== 'lib') continue;
      const lib = data.libraries.find((l) => l.name === r.name && l.version === r.version)!;
      if (lib.text) expect(byN.get(r.n!)?.text).toBe((data.texts as Record<string, string>)[lib.text]);
      else expect(r.n).toBeNull();
    }
  });

  it('every row has a unique key', () => {
    const keys = licenseRows.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('the licences document', () => {
  it('shows the fonts, the intro to the libraries (no placeholder) and the first libraries, in Hebrew', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const shown = texts(r.root);
    expect(shown).toContain(t('doc.licenses', 'he'));
    expect(shown).toContain(t('doc.s.fonts', 'he'));
    expect(shown).toContain('Heebo 3.100');
    expect(shown).toContain(t('doc.s.libs', 'he'));
    expect(shown).toContain(t('doc.s.libs.body', 'he'));
    expect(t('doc.s.libs.body', 'he').trim().startsWith('[')).toBe(false);
    const first = data.libraries[0];
    expect(shown).toContain(`${first.name} ${first.version}`);
  });

  it('is virtualised: only a screenful of the rows is mounted', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const mounted = r.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && /^lib-(?!text-)/.test(n.props.testID));
    expect(mounted.length).toBeGreaterThan(0);
    expect(mounted.length).toBeLessThan(licenseRows.length / 3);
  });

  it('a library row reads left to right in the Hebrew UI: name and version, licence and copyright, the text number', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const first = data.libraries[0];
    const row = r.root.findAll((n) => n.props.testID === `lib-${first.name}` && typeof n.type === 'string')[0];
    expect(row).toBeDefined();
    const lines = row.findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string');
    expect(lines.length).toBeGreaterThanOrEqual(3);
    for (const l of lines) {
      const s = flat(l);
      expect(s.writingDirection).toBe('ltr');
      expect(s.textAlign).toBe('left');
    }
  });

  it('speaks English for our own words too', async () => {
    const h = await accountMount();
    h.s().setLang('en');
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const shown = texts(r.root);
    expect(shown).toContain(t('doc.s.libs.body', 'en'));
    expect(t('doc.s.libs.body', 'en').trim().startsWith('[')).toBe(false);
    const row = licenseRows[0];
    expect(shown).toContain(row.kind === 'lib' && row.n ? t('doc.libs.textN', 'en', { n: row.n }) : t('doc.libs.noText', 'en'));
  });
});
