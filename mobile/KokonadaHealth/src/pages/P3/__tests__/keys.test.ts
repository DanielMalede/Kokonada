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

  it('reads N keys through the copy port', () => {
    const copy = { text: jest.fn((k: string) => `T:${k}`), resolve: jest.fn() };
    expect(p3Text(copy as never, 'playing.title')).toBe('T:playing.title');
  });

  it('an interim key reads the port first: once the port carries it (the draft overlay), the interim words drop', () => {
    const lit = { text: jest.fn(), resolve: jest.fn((k: string) => ({ kind: 'text', text: `O:${k}` })) };
    expect(p3Text(lit as never, 'playing.transport.play')).toBe('O:playing.transport.play');
    expect(lit.text).not.toHaveBeenCalled();
  });

  it('an interim key the port does not know (strict throws missing-key, release reserves it) falls back to the interim words', () => {
    const strict = { text: jest.fn(), resolve: jest.fn(() => { throw new Error('missing-key'); }) };
    expect(p3Text(strict as never, 'playing.transport.play')).toBe('Play');
    const release = { text: jest.fn(), resolve: jest.fn(() => ({ kind: 'reserved', reason: 'unavailable', budget: null })) };
    expect(p3Text(release as never, 'strip.hint')).toBe('Opens the player');
  });
});
