// The rows of the licences document's list, built once from libraryLicenses.generated.json (scripts/licenses): one row per
// shipped library, then one row per distinct licence text. A library points at its text by number, so a text of 20 KB that
// 30 libraries share is drawn once.
import data from './libraryLicenses.generated.json';

type Lib = { name: string; version: string; license: string; copyright: string; text: string | null; platform: string };
const libraries = data.libraries as readonly Lib[];
const texts = data.texts as Readonly<Record<string, string>>;

export type LicenseRow =
  | { kind: 'lib'; key: string; name: string; version: string; license: string; copyright: string; n: number | null }
  | { kind: 'texts'; key: string }
  | { kind: 'text'; key: string; n: number; licenses: string; usedBy: string; text: string };

const ids = Object.keys(texts);
const numberOf = new Map(ids.map((id, i) => [id, i + 1]));

function build(): LicenseRow[] {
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

export const licenseRows: readonly LicenseRow[] = build();
