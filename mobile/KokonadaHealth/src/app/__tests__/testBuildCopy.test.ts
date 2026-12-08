// TEST BUILD ONLY (the owner's ruling of 2026-12-08): the draft overlay over the app's copy port. Under the switch the
// overlay's words win for every key it words (held R keys and placeholder N keys alike); every other key resolves as the
// catalogs say; the catalogs themselves are never written. With the switch off nothing changes.

import { CATALOG_EN, HELD_EN } from '../../i18n/catalog.en.ts';
import { TEST_BUILD_DRAFT_EN } from '../../i18n/testBuildDraft.en.ts';
import { TEST_BUILD_DRAFT_HE } from '../../i18n/testBuildDraft.he.ts';
import { createAppCopyPort, heldKeyStatus } from '../../pages/P1/copy/appCopy.ts';
import { createDraftCopyPort, draftHeldText, draftKeyStatus, testBuildOverlay } from '../testBuildCopy.ts';

const base = () => createAppCopyPort({ mode: 'strict' });

describe('test build copy overlay', () => {
  it('switch off: the app port holds every R key and gives the catalog text for N keys', () => {
    const port = base();
    expect(port.resolve('session.heart.action' as never)).toMatchObject({ kind: 'reserved', reason: 'regulated' });
    expect(heldKeyStatus('session.heart.action')).toBe('proposed');
  });

  it('a held R key resolves to the overlay words', () => {
    const port = createDraftCopyPort(base(), TEST_BUILD_DRAFT_EN, { mode: 'strict' });
    expect(port.resolve('session.heart.action' as never)).toEqual({ kind: 'text', text: 'Play from your heart rate' });
    expect(port.text('session.heart.action' as never)).toBe('Play from your heart rate');
  });

  it('an ICU argument is filled in the overlay words, isolated as the copy port isolates every argument', () => {
    const port = createDraftCopyPort(base(), TEST_BUILD_DRAFT_EN, { mode: 'strict' });
    expect(port.resolve('body.state.readAs' as never, { word: 'Calm' })).toEqual({ kind: 'text', text: 'Read as ⁨Calm⁩' });
  });

  it('a key the overlay does not word resolves as the catalogs say', () => {
    const port = createDraftCopyPort(base(), { 'session.heart.action': 'x' }, { mode: 'strict' });
    const nKey = Object.keys(CATALOG_EN).find((k) => !(k in TEST_BUILD_DRAFT_EN))!;
    expect(port.resolve(nKey as never)).toEqual(base().resolve(nKey as never));
    const rKey = Object.keys(HELD_EN).find((k) => k !== 'session.heart.action')!;
    expect(port.resolve(rKey as never)).toMatchObject({ kind: 'reserved' });
  });

  it('a key the catalogs do not declare but the overlay words resolves to its words, not missing-key', () => {
    const port = createDraftCopyPort(base(), { 'announce.placed': 'Placed.' }, { mode: 'strict' });
    expect(port.text('announce.placed' as never)).toBe('Placed.');
  });

  it('the whole real overlay is valid copy (a strict port builds over it)', () => {
    expect(() => createDraftCopyPort(base(), TEST_BUILD_DRAFT_EN, { mode: 'strict' })).not.toThrow();
  });

  it('keeps the locale of the port it wraps', () => {
    expect(createDraftCopyPort(base(), TEST_BUILD_DRAFT_EN).locale).toBe('en');
  });

  it('the overlay is picked by the port locale: en reads the EN drafts, he the HE drafts', () => {
    expect(testBuildOverlay('en')).toBe(TEST_BUILD_DRAFT_EN);
    expect(testBuildOverlay('en-XA')).toBe(TEST_BUILD_DRAFT_EN);
    expect(testBuildOverlay('he')).toBe(TEST_BUILD_DRAFT_HE);
  });

  it('never writes the catalogs', () => {
    const before = { n: Object.keys(CATALOG_EN).length, r: Object.keys(HELD_EN).length };
    createDraftCopyPort(base(), TEST_BUILD_DRAFT_EN);
    expect({ n: Object.keys(CATALOG_EN).length, r: Object.keys(HELD_EN).length }).toEqual(before);
    expect(Object.prototype.hasOwnProperty.call(CATALOG_EN, 'session.heart.action')).toBe(false);
  });

  it('the RA-121 status: an overlay-worded key is approved, any other key keeps its held status', () => {
    const status = draftKeyStatus(['session.heart.action']);
    expect(status('session.heart.action')).toBe('approved');
    expect(status('session.live.toggle')).toBe(heldKeyStatus('session.live.toggle'));
    expect(status('no.such.key')).toBe('unknown');
  });

  it('the held-slot lookup gives the overlay words with no arguments, null for any other key', () => {
    const lookup = draftHeldText(TEST_BUILD_DRAFT_EN);
    expect(lookup('session.heart.action')).toBe('Play from your heart rate');
    expect(lookup('p5.privacyLink.held')).toBeNull();
    expect(lookup('constructor')).toBeNull();
  });
});
