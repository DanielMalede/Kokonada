// P10's copy keys (charter §6; spec §6), each classed N or R. The route's regulatedKeys are derived from this spec,
// never hand-listed (B1 charter §0.3, RA-158). The R keys have no text in this tree: they render held (ReservedSlot)
// until the held branch fills them at M4. `onboarding.age.*` is removed (the age step moved to P1), and nothing here
// binds to legalCopy.ts.

import type { CopySpec, KeyOf, NeutralKeyOf } from '../../../design/v2/copy/CopyPort.ts';

export const P10_COPY_SPEC = {
  // N (spec §6)
  'onboarding.continue': { class: 'N' },
  'onboarding.begin': { class: 'N' },
  'onboarding.skip': { class: 'N' },
  'onboarding.pager.a11y': { class: 'N' },
  'onboarding.plate.hint': { class: 'N' },
  'onboarding.plate.hint.a11y': { class: 'N' },
  // The list sheet's own words (P2's list.* family; P10's provisional budgets hold)
  'list.title': { class: 'N' },
  'list.close': { class: 'N' },
  // R (spec §6): the AI line, the step lines, the plate node
  'legal.aiDisclosure.short': { class: 'R', budget: { chars: 140, lines: 4 } },
  'onboarding.step.1.line': { class: 'R', budget: { chars: 52, lines: 2 } },
  'onboarding.step.2.line': { class: 'R', budget: { chars: 52, lines: 2 } },
  'onboarding.step.3.line': { class: 'R', budget: { chars: 52, lines: 2 } },
  'plate.a11y.label': { class: 'R', budget: { chars: 30, lines: 1 } },
  'plate.a11y.hint': { class: 'R', budget: { chars: 90, lines: 2 } },
} as const satisfies CopySpec;

export type P10Spec = typeof P10_COPY_SPEC;
export type P10Key = KeyOf<P10Spec>;
export type P10NeutralKey = NeutralKeyOf<P10Spec>;
export type P10RegulatedKey = { [K in P10Key]: P10Spec[K] extends { readonly class: 'R' } ? K : never }[P10Key];

/** The R keys, derived from the spec: the route's regulatedKeys. */
export const P10_REGULATED_KEYS: readonly P10RegulatedKey[] = (Object.keys(P10_COPY_SPEC) as P10Key[]).filter(
  (k): k is P10RegulatedKey => P10_COPY_SPEC[k].class === 'R',
);

/** The keys set in the voice role, which Bellefair draws: the step lines (spec §1 item 3; P10-C3). */
export const P10_VOICE_KEYS: readonly string[] = ['onboarding.step.1.line', 'onboarding.step.2.line', 'onboarding.step.3.line'];

const GERSHAYIM = '\u05F4';

/**
 * The voice-role guard (P10-C3, CMP-122): Bellefair has no U+05F4, so a voice key's text must not carry it. Takes each
 * key with its text (null while held) and answers the keys that fail.
 */
export function voiceGuard(entries: ReadonlyArray<readonly [string, string | null]>): string[] {
  return entries.filter(([, text]) => text !== null && text.includes(GERSHAYIM)).map(([key]) => key);
}
