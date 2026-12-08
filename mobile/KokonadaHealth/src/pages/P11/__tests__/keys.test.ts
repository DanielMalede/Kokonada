// P11's copy keys (spec §C; charter §6; P1 §0.3, RA-158): every key the page renders, classed N or R, the R budgets from
// the spec's table, and the regulated set derived from the classes, never hand-listed.

import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en.ts';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { P11_COPY, P11_HELD_LINES, P11_REGULATED_KEYS } from '../copy/keys.ts';

const keys = Object.keys(P11_COPY);
const rKeys = keys.filter((k) => P11_COPY[k as keyof typeof P11_COPY].class === 'R');
const nKeys = keys.filter((k) => P11_COPY[k as keyof typeof P11_COPY].class === 'N');

describe('P11 copy/keys', () => {
  it('the regulated set is exactly the R class', () => {
    expect([...P11_REGULATED_KEYS].sort()).toEqual([...rKeys].sort());
  });

  it('every R key the spec holds is R, never N, and is held in the catalog', () => {
    for (const k of [
      'signIn.tagline',
      'signIn.notice.firstLayer.who',
      'signIn.notice.firstLayer.recipients',
      'signIn.notice.firstLayer.choice',
      'signIn.parental',
      'signIn.terms.label',
      'legal.aiDisclosure.short',
      'legal.reader.hint',
    ]) {
      expect({ k, inR: rKeys.includes(k), held: Object.prototype.hasOwnProperty.call(HELD_EN, k) }).toEqual({ k, inR: true, held: true });
    }
  });

  it('every N key has its words in the English catalog', () => {
    for (const k of nKeys) expect({ k, has: typeof CATALOG_EN[k] === 'string' }).toEqual({ k, has: true });
  });

  it('the retired keys are gone (item 89, item 94, REG-P11-G5R2-5)', () => {
    for (const k of ['signIn.error.playServices', 'signIn.terms.openFailed', 'signIn.notice.firstLayer.use', 'signIn.notice.age']) {
      expect(keys).not.toContain(k);
    }
  });

  it('the R budgets are the spec table: chars at 1.0 and lines at 1.0 and 2.0 per script', () => {
    expect(P11_HELD_LINES['signIn.notice.firstLayer.who']).toEqual({ latin: [9, 17], hebrew: [10, 20] });
    expect(P11_HELD_LINES['signIn.terms.label']).toEqual({ latin: [2, 4], hebrew: [2, 4] });
    expect(P11_HELD_LINES['signIn.parental']).toEqual({ latin: [3, 5], hebrew: [3, 6] });
    for (const k of rKeys) {
      if (k === 'legal.aiDisclosure.short' || k === 'legal.reader.hint') continue; // AiDisclosure holds its own; a hint has no lines
      expect({ k, has: P11_HELD_LINES[k as keyof typeof P11_HELD_LINES] !== undefined }).toEqual({ k, has: true });
    }
  });

  it('a copy port built on the spec resolves every N key and reserves every R key (strict)', () => {
    const port = createCopyPort({ spec: P11_COPY, catalogs: { en: pick(CATALOG_EN, nKeys) }, mode: 'strict' });
    for (const k of nKeys) {
      const args = k === 'signIn.error.rateLimited' ? { minutes: 2 } : undefined;
      expect(port.resolve(k as never, args).kind).toBe('text');
    }
    for (const k of rKeys) expect(port.resolve(k as never)).toMatchObject({ kind: 'reserved', reason: 'regulated' });
  });
});

function pick(catalog: Readonly<Record<string, string>>, ks: readonly string[]): Record<string, string> {
  return Object.fromEntries(ks.map((k) => [k, catalog[k] as string]));
}
