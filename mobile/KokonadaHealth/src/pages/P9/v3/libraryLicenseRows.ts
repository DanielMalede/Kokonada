// The rows of the licences document's list, built from libraryLicenses.generated.ts (scripts/licenses): one row per shipped
// library, then one row per distinct licence text. A library points at its text by number, so a text of 20 KB that 30
// libraries share is drawn once.
//
// The data is about 150 KB, so it is required here, when the document opens, and never at the app's start: this file
// imports nothing of it (a test pins both the lazy require and that no other file imports it).

export type LicenseRow =
  | { kind: 'lib'; key: string; name: string; version: string; license: string; copyright: string; n: number | null }
  | { kind: 'texts'; key: string }
  | { kind: 'text'; key: string; n: number; licenses: string; usedBy: string; text: string };

function build(): LicenseRow[] {
  // Lazy on purpose: the module is large.
  const { LIBRARY_LICENSES: data } = require('./libraryLicenses.generated') as typeof import('./libraryLicenses.generated');
  const libraries = data.libraries;
  const texts = data.texts;
  const ids = Object.keys(texts);
  const numberOf = new Map(ids.map((id, i) => [id, i + 1]));
  const rows: LicenseRow[] = libraries.map((l) => ({
    kind: 'lib', key: `lib|${l.platform}|${l.name}|${l.version}`, name: l.name, version: l.version, license: l.license,
    copyright: l.copyright, n: l.text ? numberOf.get(l.text) ?? null : null,
  }));
  rows.push({ kind: 'texts', key: 'texts' });
  for (const id of ids) {
    const users = libraries.filter((l) => l.text === id);
    const licenses = [...new Set(users.map((l) => l.license))].join(', ');
    rows.push({ kind: 'text', key: `text|${id}`, n: numberOf.get(id)!, licenses, usedBy: users.map((l) => l.name).join(', '), text: texts[id] });
  }
  return rows;
}

let built: readonly LicenseRow[] | null = null;

/** The rows, made at the first call and kept. Call it when the licences document is shown, not before. */
export function licenseRows(): readonly LicenseRow[] {
  if (!built) built = build();
  return built;
}
