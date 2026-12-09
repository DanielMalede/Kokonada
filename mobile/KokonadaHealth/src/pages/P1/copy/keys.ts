// P1's copy keys (B1 P1 charter §8; spec §7), each classed N or R. The words live in the catalogs
// (src/i18n/catalog.*.ts, read only); an R key has no text in this tree and renders as a ReservedSlot at
// its budget. Each route's regulatedKeys are derived from the R class here, never hand-listed (RA-158).

/** P1's neutral keys (spec §7 N table). */
export const P1_N_KEYS = [
  'shell.nav.session',
  'shell.nav.body',
  'shell.nav.archive',
  'shell.nav.you',
  'shell.unreachable.title',
  'shell.unreachable.still',
  'shell.offline.body',
  'shell.offline.retry',
  'shell.reconnecting',
  'shell.backOnline',
  'shell.ending',
  'shell.notice.readingsRejected',
  'shell.notice.dismiss',
  'shell.notice.sessionEnded',
  'shell.notice.signInIncomplete',
  'shell.error.title',
  'shell.error.retry',
  'shell.error.close',
  'shell.link.notConnected',
  'shell.back',
  'shell.modal.close',
  'age.field.month',
  'age.field.year',
  'age.continue',
  'age.hint',
  'age.invalid.month',
  'age.invalid.year',
  'age.invalid.future',
  'age.blocked.close',
  'legal.reader.close',
  'legal.reader.version',
] as const;

/** An R key's budget: characters of English, and lines at 1.0 and at 2.0 (spec §7 R table, EN column). */
export interface P1Budget {
  readonly chars: number;
  readonly lines: number;
  readonly lines2x: number;
}

/** P1's regulated keys with their budgets (spec §7 R table). */
export const P1_R_KEYS = {
  'shell.notice.accountDeleted': { chars: 96, lines: 4, lines2x: 7 },
  'shell.notice.policyChanged': { chars: 110, lines: 4, lines2x: 8 },
  'age.title': { chars: 32, lines: 2, lines2x: 3 },
  'age.notice': { chars: 320, lines: 9, lines2x: 16 },
  'age.controller': { chars: 110, lines: 3, lines2x: 6 },
  'age.consent.label': { chars: 120, lines: 4, lines2x: 8 },
  'age.blocked.title': { chars: 40, lines: 2, lines2x: 4 },
  'age.blocked.body': { chars: 60, lines: 2, lines2x: 4 },
  'age.blocked.mistake': { chars: 100, lines: 3, lines2x: 6 },
  'legal.reader.hint': { chars: 40, lines: 1, lines2x: 1 },
  'legal.reader.online': { chars: 80, lines: 2, lines2x: 4 },
  // (R2b, DEC-194 item 88) Each bundled document counts as an R key under the same gate. Not a catalog
  // key: the documents arrive with the held branch (src/legal/documents/**).
  'legal.document.privacy': { chars: 1, lines: 1, lines2x: 1 },
  'legal.document.terms': { chars: 1, lines: 1, lines2x: 1 },
} as const satisfies Record<string, P1Budget>;

export type P1NKey = (typeof P1_N_KEYS)[number];
export type P1RKey = keyof typeof P1_R_KEYS;

/** The R keys each P1 route renders: its regulatedKeys (RA-158). */
export const P1_ROUTE_R_KEYS = {
  'P1.age': ['age.title', 'age.notice', 'age.controller', 'age.consent.label', 'shell.notice.accountDeleted', 'legal.reader.hint'],
  'P1.ageBlocked': ['age.blocked.title', 'age.blocked.body', 'age.blocked.mistake'],
  'P1.legalDoc': ['legal.reader.online', 'legal.document.privacy', 'legal.document.terms'],
} as const satisfies Record<string, readonly P1RKey[]>;

/** (R3, item 92) The shell's own R key on the main tab roots: it joins every tabs route's regulatedKeys at the gate. */
export const SHELL_MAIN_R_KEYS = ['shell.notice.policyChanged'] as const satisfies readonly P1RKey[];
