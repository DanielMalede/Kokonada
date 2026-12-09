// The app's one copy port, over the frozen catalogs (src/i18n, read only): every catalog N key is N, every
// held key is R at its budget (P1's own budgets from keys.ts; any other page's held key at a one-line
// budget until its page's copy/keys.ts hands one in). English only until the held branch (CopyPort's
// SUPPORTED_LOCALES). The composition root builds it once; the lab and the tests build their own.

import { createCopyPort, type CopyMode, type CopyPort, type CopySpec, type KeySpec } from '../../../design/v2/copy/CopyPort.ts';
import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en.ts';
import { P1_R_KEYS } from './keys.ts';

export interface AppCopyOptions {
  readonly mode?: CopyMode;
  readonly locale?: string;
  /** Other pages' R budgets, by key (their copy/keys.ts). */
  readonly budgets?: Readonly<Record<string, { readonly chars: number; readonly lines: number }>>;
}

/** The app's copy spec: catalog N keys as N, held keys as R. */
export function appCopySpec(budgets: AppCopyOptions['budgets'] = {}): CopySpec {
  const spec: Record<string, KeySpec> = {};
  for (const key of Object.keys(CATALOG_EN)) spec[key] = { class: 'N' };
  for (const key of Object.keys(HELD_EN)) {
    const own = (P1_R_KEYS as Record<string, { chars: number; lines: number }>)[key] ?? budgets[key];
    spec[key] = { class: 'R', budget: own ? { chars: own.chars, lines: own.lines } : { chars: 1, lines: 1 } };
  }
  return spec;
}

export function createAppCopyPort(options: AppCopyOptions = {}): CopyPort {
  return createCopyPort({
    spec: appCopySpec(options.budgets),
    catalogs: { en: CATALOG_EN },
    ...(options.locale !== undefined ? { locale: options.locale } : {}),
    ...(options.mode !== undefined ? { mode: options.mode } : {}),
  });
}

/** A held key's status (RA-121): `proposed` until the owner approves it at M4; `unknown` for a key no catalog lists. */
export function heldKeyStatus(key: string): 'approved' | 'proposed' | 'unknown' {
  if (Object.prototype.hasOwnProperty.call(HELD_EN, key)) {
    // The held branch turns an entry approved with its text; this tree holds only proposals.
    const entry = HELD_EN[key] as { readonly status: string; readonly text: string | null };
    return entry.status === 'approved' && entry.text !== null ? 'approved' : 'proposed';
  }
  return 'unknown';
}
