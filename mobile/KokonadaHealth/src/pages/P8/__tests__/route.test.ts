import { ArchiveScreen } from '../ArchivePage.tsx';
import { REGULATED_KEYS } from '../copy/keys.ts';
import { ROUTES } from '../route.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { CATALOG_HE } from '../../../i18n/catalog.he.ts';
import { ARCHIVE_COPY } from '../copy/keys.ts';

// P8's route (charter §1; contract.ts PageRoute): the Archive tab, its screen, and regulatedKeys derived from
// copy/keys.ts (none, P8-D B). Every key the page asks for has N text in both catalogs.

describe('P8 route', () => {
  it('declares P8.archive in the tabs group, on the archive tab, with no R keys', () => {
    expect(ROUTES).toEqual([{ name: 'P8.archive', group: 'tabs', tab: 'archive', component: ArchiveScreen, regulatedKeys: [] }]);
    expect(REGULATED_KEYS).toEqual([]);
  });

  it('every page key has text in the en and he catalogs', () => {
    for (const key of Object.keys(ARCHIVE_COPY)) {
      expect({ key, en: typeof CATALOG_EN[key], he: typeof CATALOG_HE[key] }).toEqual({ key, en: 'string', he: 'string' });
    }
  });
});
