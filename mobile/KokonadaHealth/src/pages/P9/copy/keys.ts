// P9's copy keys (B3 P9 spec §6): the N keys the page reads as text, and the R keys it renders held
// (ReservedSlot) until the owner approves them at M4. The route's regulatedKeys derive from R_KEYS
// (B1·RA-158), never a hand list. Budgets are the spec's: characters, and lines at 1.0 and at 2.0.

import type { CopySpec } from '../../../design/v2/copy/CopyPort.ts';
import type { TypeRole } from '../../../design/v2/components/Text/Text.tsx';

export const N_KEYS = [
  'you.title',
  'you.identity.loading.a11y',
  'you.identity.error',
  'you.retry',
  'you.section.health',
  'you.section.yourData',
  'you.section.settings',
  'you.section.about',
  'you.health.turnOn',
  'you.health.review',
  'you.health.unknown',
  'you.manageAccess',
  'you.withdrawing',
  'you.export.preparing',
  'you.export.saved',
  'you.export.failed.network',
  'you.export.failed.write',
  'you.export.failed.tooLarge',
  'you.export.failed.busy',
  'you.deleting',
  'you.busy.reason',
  'you.needsReach',
  'you.mail.none',
  'you.connections.label',
  'you.connections.none',
  'you.connections.unavailable',
  'you.connections.list',
  'you.livingBackground.label',
  'you.about.label',
  'you.logout',
  'common.cancel',
  'shell.notice.dismiss',
  'shell.back',
] as const;

export type YouNKey = (typeof N_KEYS)[number];

export interface HeldBudget {
  readonly chars: number;
  readonly lines: number;
  readonly lines2x: number;
  readonly role: TypeRole;
}

/** The R keys with their spec budgets (§6 "R keys"). */
export const R_BUDGETS = {
  'you.health.status.on': { chars: 28, lines: 2, lines2x: 2, role: 'body' },
  'you.health.status.off': { chars: 28, lines: 2, lines2x: 2, role: 'body' },
  'you.health.status.stale': { chars: 28, lines: 2, lines2x: 2, role: 'body' },
  'you.health.desc.on': { chars: 140, lines: 8, lines2x: 9, role: 'body' },
  'you.health.desc.off': { chars: 130, lines: 8, lines2x: 8, role: 'body' },
  'you.health.desc.stale': { chars: 140, lines: 8, lines2x: 9, role: 'body' },
  'you.withdraw.label': { chars: 24, lines: 2, lines2x: 2, role: 'label' },
  'you.withdraw.confirm.title': { chars: 32, lines: 3, lines2x: 3, role: 'title' },
  'you.withdraw.confirm.body': { chars: 280, lines: 19, lines2x: 20, role: 'body' },
  'you.withdraw.confirm.action': { chars: 16, lines: 1, lines2x: 2, role: 'label' },
  'you.withdraw.done': { chars: 200, lines: 15, lines2x: 16, role: 'body' },
  'you.withdraw.failed': { chars: 110, lines: 8, lines2x: 9, role: 'body' },
  'you.export.label': { chars: 28, lines: 2, lines2x: 2, role: 'body' },
  'you.export.desc': { chars: 130, lines: 8, lines2x: 9, role: 'body' },
  'you.rights.label': { chars: 36, lines: 3, lines2x: 3, role: 'body' },
  'you.rights.desc': { chars: 120, lines: 8, lines2x: 8, role: 'body' },
  'you.ageConsent.label': { chars: 32, lines: 3, lines2x: 3, role: 'body' },
  'you.ageConsent.desc': { chars: 60, lines: 4, lines2x: 4, role: 'body' },
  'you.ageConsent.confirm.title': { chars: 40, lines: 3, lines2x: 4, role: 'title' },
  'you.ageConsent.confirm.lead': { chars: 100, lines: 7, lines2x: 8, role: 'body' },
  'you.ageConsent.confirm.action': { chars: 20, lines: 2, lines2x: 2, role: 'label' },
  'you.delete.label': { chars: 24, lines: 2, lines2x: 2, role: 'body' },
  'you.delete.desc': { chars: 110, lines: 7, lines2x: 8, role: 'body' },
  'you.delete.confirm.title': { chars: 32, lines: 3, lines2x: 3, role: 'title' },
  'you.delete.confirm.body': { chars: 240, lines: 16, lines2x: 18, role: 'body' },
  'you.delete.confirm.action': { chars: 20, lines: 2, lines2x: 2, role: 'label' },
  'you.delete.failed': { chars: 110, lines: 8, lines2x: 9, role: 'body' },
  'you.livingBackground.disclosure': { chars: 180, lines: 11, lines2x: 12, role: 'body' },
} as const satisfies Readonly<Record<string, HeldBudget>>;

export type YouRKey = keyof typeof R_BUDGETS;

export const R_KEYS: readonly YouRKey[] = Object.keys(R_BUDGETS) as YouRKey[];

/**
 * (R2, item 113; RR-B3W1-16) The age Dialog's body: its lead, then the delete confirm's body, one key in two
 * places, so the two confirms can never differ.
 */
export const AGE_DIALOG_BODY = ['you.ageConsent.confirm.lead', 'you.delete.confirm.body'] as const satisfies readonly YouRKey[];
export const DELETE_DIALOG_BODY = ['you.delete.confirm.body'] as const satisfies readonly YouRKey[];

/** P9's copy spec, for the composition root's port and for tests. */
export const P9_COPY_SPEC: CopySpec = {
  ...Object.fromEntries(N_KEYS.map((k) => [k, { class: 'N' as const }])),
  ...Object.fromEntries(R_KEYS.map((k) => [k, { class: 'R' as const, budget: { chars: R_BUDGETS[k].chars, lines: R_BUDGETS[k].lines } }])),
};
