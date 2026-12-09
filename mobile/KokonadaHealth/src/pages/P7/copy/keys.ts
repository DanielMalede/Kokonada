// P7's copy keys (spec §5; charter §6). The page asks the copy port for these and holds no string.
//   · N: the keys the catalogs carry (C0, D7). Several still hold their ⟦key⟧ placeholder until the serial copy
//     owner words them "as v1" (TASKS UI-361).
//   · R: held. No text in this tree; each renders as a ReservedSlot at its budget (F3-B).
//   · Pending: N keys the spec names by wildcard (`body.empty.*`, `body.source.*`, the units) that no catalog
//     carries yet. They are declared held (R) until the copy owner adds them as N, so a strict port still builds and
//     whatever serves held keys (the test build's draft overlay) lights them up; the page resolves every key through
//     the port and draws the words as soon as it answers with text.

import type { CopyBudget, CopySpec } from '../../../design/v2/copy/CopyPort.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { STATE_WORD_KEYS } from '../model/labelKeys.ts';

export const P7_N_KEYS = [
  'body.access.partial',
  'body.error.server',
  'body.error.network',
  'body.error.malformed',
  'body.error.retry',
  'body.refresh',
  'body.refreshing',
  'body.age',
  'body.updated',
  'body.lastUpdated',
  'body.section.heartRate',
  'body.section.sleep',
  'body.section.garmin',
  'body.garmin.bodyBattery',
  'body.metric.now',
  'body.metric.latest',
  'body.metric.resting',
  'body.metric.hrv',
  'body.metric.deep',
  'body.metric.light',
  'body.metric.rem',
  'body.live',
  'body.sleep.night',
  'body.headline.meta',
  'body.manageHc',
] as const;

const R_BUDGETS: Readonly<Record<string, CopyBudget>> = {
  'legal.aiDisclosure.short': { chars: 160, lines: 4 },
  'legal.medical.disclaimer': { chars: 105, lines: 3 },
  'legal.medical.consult': { chars: 80, lines: 3 },
  'body.state.readAs': { chars: 32, lines: 2 },
  'state.fallback': { chars: 18, lines: 1 },
  ...Object.fromEntries(STATE_WORD_KEYS.map((k) => [k, { chars: 18, lines: 1 }])),
  'body.confidence.low': { chars: 14, lines: 1 },
  'body.confidence.medium': { chars: 14, lines: 1 },
  'body.confidence.high': { chars: 14, lines: 1 },
  'body.consent.required.title': { chars: 60, lines: 3 },
  'body.consent.stale.title': { chars: 60, lines: 3 },
};

/** Every R key the page renders, derived here and nowhere else (route.ts's regulatedKeys). */
export const P7_REGULATED_KEYS: readonly string[] = Object.keys(R_BUDGETS);

/** The spec's N keys no catalog carries yet (report them; never declare them until the catalogs do). */
export const P7_PENDING_KEYS = [
  'body.empty.now',
  'body.empty.latest',
  'body.empty.resting',
  'body.empty.hrv',
  'body.empty.sleep',
  'body.empty.noSource.title',
  'body.empty.noSource.body',
  'body.unit.bpm',
  'body.unit.ms',
  'body.unit.min',
  'body.source.sensor',
  'body.source.healthConnect',
  'body.source.healthConnectFrom',
  // The age families (model/relativeTime.ts): minutes keep body.age / body.lastUpdated; hours, days and the date step up.
  // body.checked is when the app last looked, not when the data is from (E2E #90).
  'body.age.hours',
  'body.age.days',
  'body.age.date',
  'body.lastUpdated.hours',
  'body.lastUpdated.days',
  'body.lastUpdated.date',
  'body.checked',
  'body.checked.hours',
  'body.checked.days',
  'body.checked.date',
  'body.section.sleep.latest',
] as const;

/** A pending key's held budget: one short phrase (an empty sentence, a unit, a source), two lines for the no-source body. */
const pendingBudget = (k: string): CopyBudget => (k === 'body.empty.noSource.body' ? { chars: 90, lines: 3 } : { chars: 40, lines: 2 });

export const P7_COPY_SPEC: CopySpec = {
  ...Object.fromEntries(P7_N_KEYS.map((k) => [k, { class: 'N' as const }])),
  ...Object.fromEntries(Object.entries(R_BUDGETS).map(([k, budget]) => [k, { class: 'R' as const, budget }])),
  ...Object.fromEntries(P7_PENDING_KEYS.map((k) => [k, { class: 'R' as const, budget: pendingBudget(k) }])),
};

/** The en catalog's slice for P7's N keys (tests and the lab build a port from it). */
export function p7CatalogEn(): Readonly<Record<string, string>> {
  return Object.fromEntries(P7_N_KEYS.map((k) => [k, CATALOG_EN[k]]));
}
