// P14's copy keys (B3 P14 spec §6; charter §6). Every key the page asks the copy port for, classed as the spec's
// tables class it. The words live in src/i18n/catalog.{en,he}.ts (read only); an R key has none in this tree (F3-B)
// and renders as a heldCopy ReservedSlot at its budget until the owner approves it at M4. The routes' regulatedKeys
// are derived from here, never hand-listed (RA-158).

import type { Catalog, CopySpec } from '../../../design/v2/copy/CopyPort.ts';
import type { TextScript } from '../../../design/v2/components/Text/Text.tsx';

/** The N keys: the spec's own, plus the shared ones the page reads (the wordmark, the back and close labels). */
export const P14_N_KEYS = [
  'about.title',
  'about.version',
  'about.buildId',
  'about.version.a11y',
  'about.section.what',
  'about.section.contact',
  'about.section.accessibility',
  'about.section.legal',
  'about.section.credits',
  'about.licences.label',
  'about.licences.title',
  'about.licences.section.fonts',
  'about.licences.section.packages',
  'about.licences.section.native',
  'about.licences.row.a11y',
  'about.link.openFailed',
  'about.mail.none',
  'about.link.browserHint',
  'brand.wordmark',
  'shell.back',
  'shell.modal.close',
] as const;
export type P14NeutralKey = (typeof P14_N_KEYS)[number];

/** An R key's room: characters, lines at 1.0 (the spec's line budget) and lines at 2.0 per script (spec §6, "@2.0"). */
export interface P14Budget {
  readonly chars: number;
  readonly lines: Readonly<Record<TextScript, number>>;
  readonly lines2x: Readonly<Record<TextScript, number>>;
}

const budget = (chars: number, en2x: number, he2x: number): P14Budget => ({
  chars,
  lines: { latin: Math.ceil(en2x / 2), hebrew: Math.ceil(he2x / 2) },
  lines2x: { latin: en2x, hebrew: he2x },
});

/** The page's own R keys, at the spec's §6 budgets. */
export const P14_R_BUDGETS = {
  'about.whatItIs': budget(140, 8, 9),
  'about.contact.line': budget(120, 7, 8),
  'about.accessibility.statement': budget(320, 18, 19),
  'about.controller': budget(80, 4, 5),
  'about.garmin.tm': budget(150, 8, 9),
  'about.terms.label': budget(24, 3, 3),
  'about.webDeletion.label': budget(40, 3, 3),
} as const satisfies Readonly<Record<string, P14Budget>>;
export type P14RegulatedKey = keyof typeof P14_R_BUDGETS;

/**
 * The shared R keys the page renders: the medical lines (MedicalDisclaimer holds their budgets, UI-455) and the
 * reader hint on the two document rows (P1 spec §7: 40 characters).
 */
const SHARED_R: Readonly<Record<string, { readonly chars: number; readonly lines: number }>> = {
  'legal.medical.disclaimer': { chars: 105, lines: 3 },
  'legal.medical.consult': { chars: 80, lines: 3 },
  'legal.reader.hint': { chars: 40, lines: 1 },
};

/** Every key P14 asks for, with its class (the copy port's spec). */
export const P14_COPY_SPEC: CopySpec = {
  ...Object.fromEntries(P14_N_KEYS.map((k) => [k, { class: 'N' as const }])),
  ...Object.fromEntries(Object.entries(P14_R_BUDGETS).map(([k, b]) => [k, { class: 'R' as const, budget: { chars: b.chars, lines: b.lines.latin } }])),
  ...Object.fromEntries(Object.entries(SHARED_R).map(([k, b]) => [k, { class: 'R' as const, budget: b }])),
};

/** The R keys of the spec, derived. */
const regulatedOf = (spec: CopySpec): readonly string[] => Object.keys(spec).filter((k) => spec[k].class === 'R');

/** P14.about renders every R key of the page. */
export const P14_ABOUT_REGULATED_KEYS: readonly string[] = regulatedOf(P14_COPY_SPEC);
/** P14.licences renders N keys only. */
export const P14_LICENCES_REGULATED_KEYS: readonly string[] = [];

/** The slice of a catalog the spec's N keys take, for a port built over P14 alone (tests, the lab). */
export function p14Catalog(catalog: Catalog): Catalog {
  return Object.fromEntries(P14_N_KEYS.map((k) => [k, catalog[k]]));
}
