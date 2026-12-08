// TEST BUILD ONLY — unapproved draft copy, never ship, never merge to main; regulated (R) wording is the owner's (c) at M4.
// The overlay fills every held (R) key and every ⟦placeholder⟧ N key of the catalogs, plus the wildcard families the
// page lanes use, so every screen of the test build is usable (the owner's ruling, 2026-12-08).
import { checkCopy, type CopySpec } from '../../design/v2/copy/CopyPort';
import { CATALOG_EN, HELD_EN } from '../catalog.en';
import { CATALOG_HE, HELD_HE } from '../catalog.he';
import { TEST_BUILD_DRAFT_EN } from '../testBuildDraft.en';
import { TEST_BUILD_DRAFT_HE } from '../testBuildDraft.he';

const isPlaceholder = (key: string, text: string) => text === `⟦${key}⟧`;
const placeholdersOf = (catalog: Readonly<Record<string, string>>) =>
  Object.entries(catalog).filter(([k, t]) => isPlaceholder(k, t)).map(([k]) => k);
const asN = (o: Readonly<Record<string, string>>): CopySpec => Object.fromEntries(Object.keys(o).map((k) => [k, { class: 'N' as const }]));

/** Wildcard families and pending keys the lanes reference that the catalogs do not carry. */
const WILDCARD_SAMPLE = [
  'plate.rim.top', 'plate.rim.right', 'plate.rim.bottom', 'plate.rim.left',
  'plate.rim.a11y.top', 'plate.rim.a11y.right', 'plate.rim.a11y.bottom', 'plate.rim.a11y.left',
  ...['energetic', 'excited', 'pleasant', 'calm', 'tired', 'low', 'unpleasant', 'tense'].map((i) => `list.item.${i}`),
  'placement.energyPleasant', 'placement.energyUnpleasant', 'placement.calmPleasant', 'placement.calmUnpleasant', 'placement.neutral',
  'bead.latest.label', 'bead.latest.remove',
  'playing.transport.previous', 'playing.transport.next', 'playing.transport.play', 'playing.transport.pause',
  'playing.foreign.body', 'strip.a11y', 'strip.hint',
  'body.empty.now', 'body.empty.latest', 'body.empty.resting', 'body.empty.hrv', 'body.empty.sleep',
  'body.empty.noSource.title', 'body.empty.noSource.body', 'body.unit.bpm', 'body.unit.ms', 'body.unit.min',
  'body.source.sensor', 'body.source.healthConnect', 'body.source.healthConnectFrom',
  'body.confidence.low', 'body.confidence.medium', 'body.confidence.high',
  ...['rest', 'stress', 'focus', 'movement', 'rhythm'].flatMap((d) => ['min', 'low', 'mid', 'high', 'peak'].map((b) => `state.word.${d}.${b}`)),
];

describe('TEST BUILD ONLY · the draft copy overlay', () => {
  const pairs = [['en', TEST_BUILD_DRAFT_EN, HELD_EN, CATALOG_EN], ['he', TEST_BUILD_DRAFT_HE, HELD_HE, CATALOG_HE]] as const;

  it('fills every held R key, in both languages', () => {
    for (const [locale, draft, held] of pairs) {
      const missing = Object.keys(held).filter((k) => !(k in draft));
      expect({ locale, missing }).toEqual({ locale, missing: [] });
    }
  });

  it('words every ⟦placeholder⟧ N key, in both languages', () => {
    for (const [locale, draft, , catalog] of pairs) {
      const placeholders = placeholdersOf(catalog);
      expect(placeholders.length).toBeGreaterThan(0);
      const missing = placeholders.filter((k) => !(k in draft));
      expect({ locale, missing }).toEqual({ locale, missing: [] });
    }
  });

  it('carries the wildcard families the lanes use', () => {
    for (const [locale, draft] of pairs) {
      const missing = WILDCARD_SAMPLE.filter((k) => !(k in draft));
      expect({ locale, missing }).toEqual({ locale, missing: [] });
    }
  });

  it('en and he hold the same keys', () => {
    expect(Object.keys(TEST_BUILD_DRAFT_HE).sort()).toEqual(Object.keys(TEST_BUILD_DRAFT_EN).sort());
  });

  it('every entry parses in the copy port\'s ICU subset and keeps its style rules', () => {
    for (const [, draft] of pairs) expect(checkCopy(asN(draft), { en: draft })).toEqual([]);
  });

  it('keeps the ICU arguments of each key identical across en and he', () => {
    const args = (t: string) => [...new Set([...t.matchAll(/\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*[,}]/g)].map((m) => m[1]))].sort();
    for (const key of Object.keys(TEST_BUILD_DRAFT_EN)) {
      expect({ key, args: args(TEST_BUILD_DRAFT_HE[key]) }).toEqual({ key, args: args(TEST_BUILD_DRAFT_EN[key]) });
    }
  });

  it('carries no placeholder bracket, no gershayim, no geresh and no niqqud', () => {
    for (const [locale, draft] of pairs) {
      const bad = Object.entries(draft).filter(([, t]) => /[⟦⟧׳״֑-ׇ]/.test(t)).map(([k]) => k);
      expect({ locale, bad }).toEqual({ locale, bad: [] });
    }
  });
});
