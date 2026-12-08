import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en';
import { INTERIM, N_KEYS, REGULATED_KEYS, p3Text } from '../copy/keys';

// P3's copy keys against the frozen C0 catalogs: every N key exists, none is held (P3 has no R strings), and each
// interim key is one no catalog holds yet, so the day the copy owner adds it, this test says to drop the interim.

describe('P3 copy keys', () => {
  it('every N key is in the English catalog and none is regulated', () => {
    for (const key of N_KEYS) expect({ key, inCatalog: key in CATALOG_EN, held: key in HELD_EN }).toEqual({ key, inCatalog: true, held: false });
    expect(REGULATED_KEYS).toEqual([]);
  });

  it('every interim key is still missing from the catalogs', () => {
    for (const key of Object.keys(INTERIM)) expect({ key, inCatalog: key in CATALOG_EN }).toEqual({ key, inCatalog: false });
  });

  it('reads N keys through the copy port and interim keys from the interim table', () => {
    const copy = { text: jest.fn((k: string) => `T:${k}`) };
    expect(p3Text(copy as never, 'playing.title')).toBe('T:playing.title');
    expect(p3Text(copy as never, 'playing.transport.play')).toBe('Play');
    expect(copy.text).toHaveBeenCalledTimes(1);
  });
});
