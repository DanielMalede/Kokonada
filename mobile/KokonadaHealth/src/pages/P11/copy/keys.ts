// P11's copy keys (B1 P11 spec §C; charter §6; P1 §0.3, RA-158): every key the sign-in page renders, classed N or R.
// N keys carry their words in src/i18n/catalog.*.ts; R keys are held there (the held branch fills them at M4) and render
// as a ReservedSlot at their budget. The route's regulatedKeys are derived from the R class here, never hand-listed.
//
// Retired, never asked for: signIn.error.playServices (item 94), signIn.terms.openFailed (item 89), the key name
// signIn.notice.firstLayer.use (REG-P11-G5R2-5), signIn.notice.age and every age.* key (P1's).

import type { CopySpec } from '../../../design/v2/copy/CopyPort.ts';

const N = { class: 'N' } as const;
const R = (chars: number, lines: number) => ({ class: 'R', budget: { chars, lines } }) as const;

export const P11_COPY = {
  'brand.wordmark': N,
  'signIn.google.a11y': N,
  'signIn.busy': N,
  'signIn.terms.hint': N,
  'signIn.error.network': N,
  'signIn.error.noEmail': N,
  'signIn.error.rateLimited': N,
  'signIn.error.rateLimitedLater': N,
  'signIn.error.server': N,
  'signIn.error.rejected': N,
  'signIn.error.generic': N,
  'signIn.error.termsOutdated': N,
  'signIn.error.attestationRequired': N,
  'signIn.wait.hint': N,
  'signIn.wait.over': N,
  // R, the spec's table (EN chars, lines at 1.0)
  'signIn.tagline': R(40, 2),
  'signIn.notice.firstLayer.who': R(345, 9),
  'signIn.notice.firstLayer.recipients': R(170, 5),
  'legal.aiDisclosure.short': R(140, 4),
  'signIn.notice.firstLayer.choice': R(190, 5),
  'signIn.parental': R(90, 3),
  'signIn.terms.label': R(60, 2),
  // The legal links' hint (P1 §7): regulated, one line.
  'legal.reader.hint': R(60, 1),
} as const satisfies CopySpec;

export type P11Key = keyof typeof P11_COPY;

type RKeyOf<S> = { [K in keyof S]: S[K] extends { readonly class: 'R' } ? K : never }[keyof S];
export type P11RegulatedKey = Extract<RKeyOf<typeof P11_COPY>, string>;
export type P11NeutralKey = Exclude<P11Key, P11RegulatedKey>;

/** The R keys, derived from the classes above (RA-158). */
export const P11_REGULATED_KEYS: readonly P11RegulatedKey[] = (Object.keys(P11_COPY) as P11Key[]).filter(
  (k): k is P11RegulatedKey => P11_COPY[k].class === 'R',
);

/** A held slot's line budget per script: [lines at 1.0, lines at 2.0] (spec §C; UI-433). */
export type HeldLines = { readonly latin: readonly [number, number]; readonly hebrew: readonly [number, number] };

/** The held slots this page draws itself (AiDisclosure holds its own; the links' hint has no lines). */
export const P11_HELD_LINES: Readonly<Record<Exclude<P11RegulatedKey, 'legal.aiDisclosure.short' | 'legal.reader.hint'>, HeldLines>> = {
  'signIn.tagline': { latin: [2, 4], hebrew: [2, 4] },
  'signIn.notice.firstLayer.who': { latin: [9, 17], hebrew: [10, 20] },
  'signIn.notice.firstLayer.recipients': { latin: [5, 9], hebrew: [6, 11] },
  'signIn.notice.firstLayer.choice': { latin: [5, 10], hebrew: [6, 12] },
  'signIn.parental': { latin: [3, 5], hebrew: [3, 6] },
  'signIn.terms.label': { latin: [2, 4], hebrew: [2, 4] },
};
