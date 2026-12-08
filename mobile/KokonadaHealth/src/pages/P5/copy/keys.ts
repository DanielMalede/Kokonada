// P5's copy keys (spec §9; charter §6). N keys resolve through the copy port; R keys are held in the catalogs
// (C0) and render as heldCopy ReservedSlots at their budget, unless the test build shows its unapproved draft
// (copy/testBuildDraft.ts). The route's regulatedKeys are REGULATED_KEYS, derived from R_KEYS (B1·RA-158).

import type { TypeRole } from '../../../design/v2/components/Text/Text.tsx';

/** The N keys P5 reads (the close is P1's shell.modal.close). */
export const N_KEYS = [
  'consent.checking',
  'consent.check.error',
  'consent.retry',
  'consent.submitting',
  'consent.close.action',
  'shell.modal.close',
] as const;
export type P5NKey = (typeof N_KEYS)[number];

/** The R keys P5 renders, the shared AI line and the reader's link hint included. */
export const R_KEYS = [
  'consent.title.first',
  'consent.title.renew',
  'legal.aiDisclosure.short',
  'consent.subtitle.connectHealth',
  'consent.subtitle.pairStrap',
  'consent.subtitle.linkGarmin',
  'consent.subtitle.enableEstimate',
  'consent.subtitle.renew',
  'consent.version',
  'consent.decline',
  'consent.agree',
  'consent.error.submit',
  'consent.error.submit.renew',
  'consent.error.decline',
  'consent.ack.connectHealth',
  'consent.ack.pairStrap',
  'consent.ack.linkGarmin',
  'consent.ack.enableEstimate',
  'consent.ack.renew',
  'consent.needsUpdate.clientOld.title',
  'consent.needsUpdate.clientOld.body',
  'consent.needsUpdate.serverOld.title',
  'consent.needsUpdate.serverOld.body',
  'consent.notice.unavailable',
  'consent.preview.marker',
  'consent.version.proposed',
  'legal.reader.hint',
] as const;
export type P5RKey = (typeof R_KEYS)[number];

/** The route's regulated keys (contract.ts PageRoute.regulatedKeys): every R key the page renders. */
export const REGULATED_KEYS: readonly P5RKey[] = R_KEYS;

/** A held slot's room: its type role and its line counts at font 1.0 and 2.0 (spec §9's budgets, EN). */
export interface HeldBudget {
  readonly role: TypeRole;
  readonly lines: number;
  readonly lines2x: number;
}

const b = (role: TypeRole, lines: number, lines2x: number): HeldBudget => ({ role, lines, lines2x });

/** Spec §9: lines at 2.0 as the table gives them; lines at 1.0 as half of that, rounded up. */
export const R_BUDGETS: Readonly<Record<P5RKey, HeldBudget>> = {
  'consent.title.first': b('display', 2, 4),
  'consent.title.renew': b('display', 2, 4),
  'legal.aiDisclosure.short': b('legal', 4, 8),
  'consent.subtitle.connectHealth': b('body', 3, 6),
  'consent.subtitle.pairStrap': b('body', 3, 6),
  'consent.subtitle.linkGarmin': b('body', 3, 6),
  'consent.subtitle.enableEstimate': b('body', 3, 6),
  'consent.subtitle.renew': b('body', 4, 7),
  'consent.version': b('legal', 1, 2),
  'consent.decline': b('cta', 1, 1),
  'consent.agree': b('cta', 1, 1),
  'consent.error.submit': b('body', 4, 8),
  'consent.error.submit.renew': b('body', 6, 11),
  'consent.error.decline': b('body', 5, 10),
  'consent.ack.connectHealth': b('body', 3, 5),
  'consent.ack.pairStrap': b('body', 3, 5),
  'consent.ack.linkGarmin': b('body', 3, 5),
  'consent.ack.enableEstimate': b('body', 3, 5),
  'consent.ack.renew': b('body', 3, 5),
  'consent.needsUpdate.clientOld.title': b('display', 2, 4),
  'consent.needsUpdate.clientOld.body': b('body', 4, 8),
  'consent.needsUpdate.serverOld.title': b('display', 2, 4),
  'consent.needsUpdate.serverOld.body': b('body', 3, 6),
  'consent.notice.unavailable': b('body', 5, 10),
  'consent.preview.marker': b('label', 1, 2),
  'consent.version.proposed': b('legal', 2, 3),
  'legal.reader.hint': b('caption', 1, 1),
};

/** The held document's room (spec §9: 7 sections or fewer; heading 3 lines, body 18 lines at 2.0). */
export const DOCUMENT_HELD_SECTIONS = 7;
export const DOCUMENT_HELD_HEADING = b('title', 2, 3);
export const DOCUMENT_HELD_BODY = b('body', 9, 18);
