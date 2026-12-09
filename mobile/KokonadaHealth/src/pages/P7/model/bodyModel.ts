// P7's model (charter §3, §4; spec §2, §3): a pure function from the BodyPort's view and the wall clock to what
// the page draws. No React, no copy: keys only. It fails closed: no number, row or headline leaves it unless the
// grant is current.

import type { BodyError, BodyView, LiveHrSource } from '../../../app/ports/body.ts';
import { labelKeyFor, type StateWordKey } from './labelKeys.ts';
import { isLastNight, nightDay } from './relativeTime.ts';

/**
 * Past this age a reading shows `body.lastUpdated` (spec §2 MetricRow, "stale past DEC-087"). DEC-087 is OPEN, so
 * this is a placeholder held for the owner's ruling; changing it changes only this line.
 */
export const BODY_STALE_AFTER_MS = 6 * 60 * 60 * 1000;

/** RA-83: the plausible range of each reading. Outside it a value is absent (honest-empty). */
const BOUNDS = {
  liveHr: [30, 220],
  restingHr: [25, 150],
  hrv: [1, 300],
  sleepStage: [0, 960],
  bodyBattery: [0, 100],
} as const;
export type MetricKind = keyof typeof BOUNDS;

export function plausible(kind: MetricKind, v: number | null | undefined): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const [lo, hi] = BOUNDS[kind];
  return v >= lo && v <= hi ? v : null;
}

/** max(0, now − t); an absent or invalid time gives no age. */
export function ageMs(now: number, t: number | null | undefined): number | null {
  if (typeof t !== 'number' || !Number.isFinite(t) || !Number.isFinite(now)) return null;
  return Math.max(0, now - t);
}

export type ConfidenceKey = 'body.confidence.low' | 'body.confidence.medium' | 'body.confidence.high';

/** `affect.confidence` (0..1) as one R word; never a number on screen. */
export function confidenceKey(c: number | null): ConfidenceKey | null {
  if (c === null || !Number.isFinite(c)) return null;
  if (c < 0.4) return 'body.confidence.low';
  if (c < 0.7) return 'body.confidence.medium';
  return 'body.confidence.high';
}

export type BodyMode = 'loading' | 'noGrant' | 'staleGrant' | 'noSource' | 'readings';
export type RowId = 'now' | 'latest' | 'resting' | 'hrv' | 'deep' | 'light' | 'rem';
export type RowUnit = 'bpm' | 'ms' | 'min';

export interface RowModel {
  readonly id: RowId;
  readonly labelKey: `body.metric.${RowId}`;
  readonly value: number | null;
  readonly unit: RowUnit;
  /** The honest-empty sentence's key, drawn in the value slot when value is null. */
  readonly emptyKey: string;
  readonly source: LiveHrSource | null;
  readonly ageMs: number | null;
  readonly stale: boolean;
  /** A strap reading: never a live region, never "from Health Connect". */
  readonly live: boolean;
}

export type NoticeKey = 'body.error.network' | 'body.error.server' | 'body.error.malformed';

export interface BodyModel {
  readonly mode: BodyMode;
  readonly headline: { readonly wordKey: StateWordKey | 'state.fallback'; readonly confidenceKey: ConfidenceKey | null; readonly ageMs: number | null } | null;
  readonly heart: readonly RowModel[];
  readonly sleep: {
    readonly rows: readonly RowModel[];
    readonly night: string | null;
    /** The night as a calendar day (UTC midnight), or null when the server's date is absent or unreadable. */
    readonly nightDay: number | null;
    /** True only when the night is today's or yesterday's: the only time the section may say "Last night". */
    readonly lastNight: boolean;
    readonly ageMs: number | null;
  };
  readonly garmin: { readonly model: string | null; readonly bodyBattery: number | null } | null;
  readonly manageHc: boolean;
  readonly accessPartial: boolean;
  readonly notice: { readonly key: NoticeKey; readonly retry: boolean } | null;
  readonly refreshing: boolean;
  readonly updatedAgeMs: number | null;
  readonly updatedStale: boolean;
}

const NOTICE: Readonly<Record<BodyError, NoticeKey>> = {
  network: 'body.error.network',
  server: 'body.error.server',
  timeout: 'body.error.server',
  rateLimited: 'body.error.server',
  malformed: 'body.error.malformed',
};

const isStale = (age: number | null): boolean => age !== null && age > BODY_STALE_AFTER_MS;

function row(id: RowId, value: number | null, unit: RowUnit, emptyKey: string, source: LiveHrSource | null, age: number | null, live = false): RowModel {
  return { id, labelKey: `body.metric.${id}`, value, unit, emptyKey, source, ageMs: age, stale: !live && isStale(age), live };
}

export function deriveBodyModel(v: BodyView, now: number): BodyModel {
  const notice = v.error === null ? null : { key: NOTICE[v.error.kind], retry: !(v.error.retryAfterMs !== null && v.error.retryAfterMs > 0) };
  const updatedAgeMs = ageMs(now, v.updatedAt);
  const closed = (mode: BodyMode): BodyModel => ({
    mode,
    headline: null,
    heart: [],
    sleep: { rows: [], night: null, nightDay: null, lastNight: false, ageMs: null },
    garmin: null,
    manageHc: false,
    accessPartial: false,
    notice: mode === 'loading' ? notice : null,
    refreshing: v.refreshing,
    updatedAgeMs: null,
    updatedStale: false,
  });

  if (v.grant === 'none') return closed('noGrant');
  if (v.grant === 'stale') return closed('staleGrant');
  if (v.grant !== 'current') return closed('loading');

  const resting = plausible('restingHr', v.restingHr);
  const hrv = plausible('hrv', v.hrv);
  const live = v.liveHr === null ? null : { value: plausible('liveHr', v.liveHr.value), source: v.liveHr.source };
  const deep = plausible('sleepStage', v.sleep.deep);
  const light = plausible('sleepStage', v.sleep.light);
  const rem = plausible('sleepStage', v.sleep.rem);
  const anyReading = [resting, hrv, live?.value ?? null, deep, light, rem].some((x) => x !== null);

  if (v.updatedAt === null && !anyReading) return closed('loading');
  if (!anyReading && !v.hcLinked && !v.garmin.linked) return { ...closed('noSource'), notice, updatedAgeMs, updatedStale: isStale(updatedAgeMs) };

  const headline = v.affect === null
    ? null
    : { wordKey: labelKeyFor(v.affect.domain, v.affect.band) ?? ('state.fallback' as const), confidenceKey: confidenceKey(v.affect.confidence), ageMs: ageMs(now, v.computedAt) };

  const vitalsAge = ageMs(now, v.vitalsAt);
  const vitalsSource: LiveHrSource | null = v.vitalsFromHc ? 'healthConnect' : null;
  const nowRow = live !== null && live.source === 'healthConnect'
    ? row('latest', live.value, 'bpm', 'body.empty.latest', 'healthConnect', null)
    : row('now', live?.value ?? null, 'bpm', 'body.empty.now', live === null ? null : 'sensor', null, live !== null);
  const heart = [
    nowRow,
    row('resting', resting, 'bpm', 'body.empty.resting', vitalsSource, vitalsAge),
    row('hrv', hrv, 'ms', 'body.empty.hrv', vitalsSource, vitalsAge),
  ];
  const sleepAge = ageMs(now, v.sleep.at);
  const sleepNight = nightDay(v.sleep.night);
  const sleepRows = [
    row('deep', deep, 'min', 'body.empty.sleep', vitalsSource, sleepAge),
    row('light', light, 'min', 'body.empty.sleep', vitalsSource, sleepAge),
    row('rem', rem, 'min', 'body.empty.sleep', vitalsSource, sleepAge),
  ];

  return {
    mode: 'readings',
    headline,
    heart,
    sleep: { rows: sleepRows, night: v.sleep.night, nightDay: sleepNight, lastNight: isLastNight(sleepNight, now), ageMs: sleepAge },
    garmin: v.garmin.linked ? { model: v.garmin.model, bodyBattery: plausible('bodyBattery', v.garmin.bodyBattery) } : null,
    manageHc: v.hcLinked,
    accessPartial: v.access === 'partial',
    notice,
    refreshing: v.refreshing,
    updatedAgeMs,
    updatedStale: isStale(updatedAgeMs),
  };
}
