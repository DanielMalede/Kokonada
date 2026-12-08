import type { BodyView } from '../../../app/ports/body.ts';
import { BODY_STALE_AFTER_MS, ageMs, confidenceKey, deriveBodyModel, plausible } from '../model/bodyModel.ts';
import { STATE_WORD_KEYS, labelKeyFor } from '../model/labelKeys.ts';

// P7's model (charter §3, §4; spec §2, §3): a pure function from the BodyPort's view and the wall clock to what
// the page draws. Every grant state, every honest-empty and every error row is pinned here.

const NOW = Date.UTC(2026, 11, 8, 9, 0, 0);
const MIN = 60_000;

const base: BodyView = {
  grant: 'current',
  affect: { domain: 'rest', band: 'mid', confidence: 0.8 },
  computedAt: NOW - 5 * MIN,
  updatedAt: NOW - 1 * MIN,
  restingHr: 58,
  hrv: 42,
  vitalsAt: NOW - 10 * MIN,
  vitalsFromHc: true,
  sleep: { deep: 70, light: 220, rem: 90, night: '2026-12-07', at: NOW - 3 * 60 * MIN },
  liveHr: { value: 72, source: 'sensor' },
  hcSources: [],
  hcLinked: true,
  access: 'full',
  garmin: { linked: false, model: null, bodyBattery: null },
  refreshing: false,
  error: null,
};
const view = (over: Partial<BodyView>): BodyView => ({ ...base, ...over });

describe('labelKeys (P7-B option B: a closed Map keyed from affect only)', () => {
  it('maps each listed domain/band to its state.word key, and never the emotional domain', () => {
    expect(labelKeyFor('rest', 'mid')).toBe('state.word.rest.mid');
    expect(labelKeyFor('focus', 'peak')).toBe('state.word.focus.peak');
    expect(labelKeyFor('emotional', 'mid')).toBeNull();
    expect(STATE_WORD_KEYS.some((k) => k.includes('emotional'))).toBe(false);
    expect(STATE_WORD_KEYS).toHaveLength(25);
  });

  it('refuses off-list and inherited names (a Map, never an object lookup)', () => {
    for (const [d, b] of [['rest', 'n/a'], ['calm', 'mid'], ['__proto__', 'mid'], ['constructor', 'low'], ['rest', 'toString']]) {
      expect(labelKeyFor(d, b)).toBeNull();
    }
  });
});

describe('bodyModel helpers', () => {
  it('age is max(0, now − t); an invalid or absent time gives no age', () => {
    expect(ageMs(NOW, NOW - 5 * MIN)).toBe(5 * MIN);
    expect(ageMs(NOW, NOW + 5 * MIN)).toBe(0);
    expect(ageMs(NOW, null)).toBeNull();
    expect(ageMs(NOW, Number.NaN)).toBeNull();
  });

  it('a value outside its plausible range is absent (RA-83)', () => {
    expect(plausible('restingHr', 58)).toBe(58);
    expect(plausible('restingHr', 0)).toBeNull();
    expect(plausible('restingHr', 400)).toBeNull();
    expect(plausible('liveHr', 250)).toBeNull();
    expect(plausible('hrv', -3)).toBeNull();
    expect(plausible('sleepStage', 0)).toBe(0);
    expect(plausible('sleepStage', 2000)).toBeNull();
    expect(plausible('hrv', null)).toBeNull();
  });

  it('confidence becomes one R word key, never a number', () => {
    expect(confidenceKey(0.2)).toBe('body.confidence.low');
    expect(confidenceKey(0.5)).toBe('body.confidence.medium');
    expect(confidenceKey(0.9)).toBe('body.confidence.high');
    expect(confidenceKey(null)).toBeNull();
  });
});

describe('deriveBodyModel: grant states (no number without a current grant)', () => {
  it.each([['none', 'noGrant'], ['stale', 'staleGrant']] as const)('grant %s -> %s, no headline and no rows', (grant, mode) => {
    const m = deriveBodyModel(view({ grant }), NOW);
    expect(m.mode).toBe(mode);
    expect(m.headline).toBeNull();
    expect(m.heart).toEqual([]);
    expect(m.sleep.rows).toEqual([]);
    expect(m.manageHc).toBe(false);
  });

  it('an unknown grant draws no number either (fail closed)', () => {
    const m = deriveBodyModel(view({ grant: 'unknown' }), NOW);
    expect(m.mode).toBe('loading');
    expect([m.headline, m.heart.length, m.sleep.rows.length]).toEqual([null, 0, 0]);
  });

  it('grant current and no data yet: loading', () => {
    const m = deriveBodyModel(view({ updatedAt: null, affect: null, restingHr: null, hrv: null, liveHr: null, sleep: { deep: null, light: null, rem: null, night: null, at: null } }), NOW);
    expect(m.mode).toBe('loading');
  });

  it('grant current, data read and no source at all: the mood-only empty state', () => {
    const m = deriveBodyModel(view({ restingHr: null, hrv: null, liveHr: null, hcLinked: false, sleep: { deep: null, light: null, rem: null, night: null, at: null } }), NOW);
    expect(m.mode).toBe('noSource');
  });
});

describe('deriveBodyModel: readings', () => {
  it('full: the headline from affect, the heart rows and the sleep rows with source and age', () => {
    const m = deriveBodyModel(base, NOW);
    expect(m.mode).toBe('readings');
    expect(m.headline).toEqual({ wordKey: 'state.word.rest.mid', confidenceKey: 'body.confidence.high', ageMs: 5 * MIN });
    expect(m.heart.map((r) => [r.id, r.labelKey, r.value, r.unit, r.source, r.live])).toEqual([
      ['now', 'body.metric.now', 72, 'bpm', 'sensor', true],
      ['resting', 'body.metric.resting', 58, 'bpm', 'healthConnect', false],
      ['hrv', 'body.metric.hrv', 42, 'ms', 'healthConnect', false],
    ]);
    expect(m.sleep.rows.map((r) => [r.id, r.value, r.unit])).toEqual([['deep', 70, 'min'], ['light', 220, 'min'], ['rem', 90, 'min']]);
    expect(m.sleep.night).toBe('2026-12-07');
    expect(m.manageHc).toBe(true);
    expect(m.notice).toBeNull();
    expect(m.updatedAgeMs).toBe(MIN);
  });

  it('a Health Connect heart rate is Latest, never Now or live', () => {
    const m = deriveBodyModel(view({ liveHr: { value: 64, source: 'healthConnect' } }), NOW);
    expect([m.heart[0].id, m.heart[0].labelKey, m.heart[0].live, m.heart[0].source]).toEqual(['latest', 'body.metric.latest', false, 'healthConnect']);
  });

  it('honest-empty per null or implausible field: the row stays with no value', () => {
    const m = deriveBodyModel(view({ liveHr: null, restingHr: 999, hrv: null }), NOW);
    expect(m.heart.map((r) => r.value)).toEqual([null, null, null]);
    expect(m.heart.every((r) => r.emptyKey.startsWith('body.empty.'))).toBe(true);
  });

  it('the vitals carry no Health Connect source when this phone is not their source', () => {
    const m = deriveBodyModel(view({ vitalsFromHc: false }), NOW);
    expect(m.heart.slice(1).map((r) => r.source)).toEqual([null, null]);
  });

  it('the emotional domain or an off-list value gives the neutral fallback; no affect gives no headline', () => {
    expect(deriveBodyModel(view({ affect: { domain: 'emotional', band: 'high', confidence: 0.4 } }), NOW).headline?.wordKey).toBe('state.fallback');
    expect(deriveBodyModel(view({ affect: { domain: 'rest', band: 'weird', confidence: null } }), NOW).headline).toEqual({ wordKey: 'state.fallback', confidenceKey: null, ageMs: 5 * MIN });
    expect(deriveBodyModel(view({ affect: null }), NOW).headline).toBeNull();
  });

  it('stale data past the limit is marked per row', () => {
    const old = NOW - BODY_STALE_AFTER_MS - MIN;
    const m = deriveBodyModel(view({ vitalsAt: old, updatedAt: old }), NOW);
    expect(m.heart[1].stale).toBe(true);
    expect(m.heart[0].stale).toBe(false);
    expect(m.updatedStale).toBe(true);
  });

  it('insufficient access reads the rows plus the partial notice', () => {
    expect(deriveBodyModel(view({ access: 'partial' }), NOW).accessPartial).toBe(true);
    expect(deriveBodyModel(base, NOW).accessPartial).toBe(false);
  });

  it('the Garmin section only when linked, never Readiness', () => {
    expect(deriveBodyModel(base, NOW).garmin).toBeNull();
    const m = deriveBodyModel(view({ garmin: { linked: true, model: 'Venu 3', bodyBattery: 61 } }), NOW);
    expect(m.garmin).toEqual({ model: 'Venu 3', bodyBattery: 61 });
    expect(JSON.stringify(m)).not.toMatch(/readiness/i);
  });
});

describe('deriveBodyModel: errors keep the last data (RA-114, DEC-201)', () => {
  it.each([
    ['network', 'body.error.network'],
    ['server', 'body.error.server'],
    ['timeout', 'body.error.server'],
    ['rateLimited', 'body.error.server'],
    ['malformed', 'body.error.malformed'],
  ] as const)('%s -> %s with retry, and the rows stay', (kind, key) => {
    const m = deriveBodyModel(view({ error: { kind, retryAfterMs: null } }), NOW);
    expect(m.notice).toEqual({ key, retry: true });
    expect(m.heart[1].value).toBe(58);
  });

  it('Retry-After hides the retry until it passes', () => {
    expect(deriveBodyModel(view({ error: { kind: 'rateLimited', retryAfterMs: 30_000 } }), NOW).notice).toEqual({ key: 'body.error.server', retry: false });
  });

  it('an error with no grant known yet still shows its notice', () => {
    const m = deriveBodyModel(view({ grant: 'unknown', error: { kind: 'network', retryAfterMs: null } }), NOW);
    expect([m.mode, m.notice?.key]).toEqual(['loading', 'body.error.network']);
  });

  it('refreshing is carried; the data stays', () => {
    const m = deriveBodyModel(view({ refreshing: true }), NOW);
    expect([m.refreshing, m.heart[1].value]).toEqual([true, 58]);
  });
});
