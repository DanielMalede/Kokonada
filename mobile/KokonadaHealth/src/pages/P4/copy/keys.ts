// P4's copy keys (B2 P4 spec §5, charter §6). The page never holds a string: it asks the copy port for these keys.
// N keys render as text; R keys are held (no text in this tree) and render as a ReservedSlot at their budget.
// The route's regulatedKeys are derived from REGULATED_KEYS below, never hand-listed elsewhere.
//
// The closed Maps (RA-80) turn a server code into a key by a Map lookup, so a prototype key (`constructor`,
// `__proto__`) never resolves to anything.

export const N_KEYS = {
  title: 'receipt.title',
  close: 'receipt.close',
  sectionWhy: 'receipt.section.why',
  sectionBasis: 'receipt.section.basis',
  sectionAims: 'receipt.section.aims',
  kindDiscovery: 'receipt.kind.discovery',
  activityDriven: 'receipt.activity.driven',
  activityCadence: 'receipt.activity.cadence',
  aimEnergy: 'receipt.aim.energy',
  aimEnergyLow: 'receipt.aim.energy.low',
  aimEnergyHigh: 'receipt.aim.energy.high',
  aimAcoustic: 'receipt.aim.acoustic',
  aimAcousticLow: 'receipt.aim.acoustic.low',
  aimAcousticHigh: 'receipt.aim.acoustic.high',
  aimInstrumental: 'receipt.aim.instrumental',
  aimInstrumentalLow: 'receipt.aim.instrumental.low',
  aimInstrumentalHigh: 'receipt.aim.instrumental.high',
  aimBrightness: 'receipt.aim.brightness.fromPoints',
  legendCeiling: 'receipt.legend.ceiling',
  manageHc: 'receipt.manageHc',
  manageHcHint: 'receipt.manageHc.hint',
  stale: 'receipt.stale',
  partialAims: 'receipt.partial.aims',
  unknownTitle: 'track.unknownTitle',
  unknownArtist: 'track.unknownArtist',
  linkBackHintApp: 'linkBack.hint.app',
  linkBackHintStore: 'linkBack.hint.store',
  titleHint: 'playing.title.hint',
} as const;

export type ReceiptNKey = (typeof N_KEYS)[keyof typeof N_KEYS];

/** The three held legal keys P4 renders (shared with P2, P10, P11). */
export const LEGAL_KEYS = ['legal.aiDisclosure.short', 'legal.medical.disclaimer', 'legal.medical.consult'] as const;

/** basis code -> R key. `favorites` is never drawn (DEC-194 items 137 and 143; the parser drops it). */
export const BASIS_KEYS: ReadonlyMap<string, string> = new Map([
  ['mood', 'receipt.basis.mood'],
  ['heart', 'receipt.basis.heart'],
]);

/** aims.confidenceWord -> R key (never a number, DEC-059). */
export const CONFIDENCE_KEYS: ReadonlyMap<string, string> = new Map([
  ['low', 'receipt.confidence.low'],
  ['medium', 'receipt.confidence.medium'],
  ['high', 'receipt.confidence.high'],
]);

/** aims.liveSource -> R readings key. Health Connect is never "live"; it still names where the set came from. */
export const READINGS_KEYS: ReadonlyMap<string, string> = new Map([
  ['sensor', 'receipt.readings.sensor'],
  ['healthConnect', 'receipt.readings.healthConnect'],
]);

/** The watch-detected activity, a reading under the readings rule (RB2-P4-1). */
export const READINGS_ACTIVITY_WATCH = 'receipt.readings.activityWatch';

/**
 * aims.tempoBand -> R key. The server's bands (ServeEvent.tempoBand: resting | active | peak) are named in the
 * music's terms (slow | moderate | brisk), never the body's (P4-M7). ASSUMPTION for the integrator: the copy keys
 * say slow|moderate|brisk while the wire says resting|active|peak; this map is the one place they meet.
 */
export const TEMPO_BAND_KEYS: ReadonlyMap<string, string> = new Map([
  ['resting', 'receipt.aim.tempoBand.slow'],
  ['active', 'receipt.aim.tempoBand.moderate'],
  ['peak', 'receipt.aim.tempoBand.brisk'],
]);

/**
 * whyKey -> R key `receipt.why.<key>`. A closed Map written new for M4 (REG-082: the music only). No why text is
 * written yet and no key is in the catalogs, so it is empty and the Why block never renders: fail closed.
 */
export const WHY_KEYS: ReadonlyMap<string, string> = new Map();

export const TEMPO_KEY = 'receipt.aim.tempo';
export const TRUST_KEY = 'receipt.trust';

/** Brand words, never translated (LinkBack, AttributionSlot). */
export const LOCKED = { openApp: 'OPEN SPOTIFY', getApp: 'GET SPOTIFY FREE', spotify: 'Spotify' } as const;

/**
 * The held budgets (spec §5 "chars · lines EN/HE"): the line count at 1.0 by script; 2.0 holds twice that (UI-433).
 * `receipt.aim.tempo` and `receipt.aim.tempoBand.*` have no budget in the spec; they hold the basis line's 2/3.
 */
export type HeldBudget = { readonly latin: number; readonly hebrew: number };
const B23: HeldBudget = { latin: 2, hebrew: 3 };
export const HELD_BUDGET = {
  basis: B23,
  why: { latin: 3, hebrew: 5 },
  confidence: B23,
  readings: { latin: 3, hebrew: 6 },
  activityWatch: B23,
  tempo: B23,
  tempoBand: B23,
  trust: { latin: 7, hebrew: 13 },
} as const satisfies Record<string, HeldBudget>;

/** Every R key the page can render: the route's regulatedKeys. */
export const REGULATED_KEYS: readonly string[] = [
  ...LEGAL_KEYS,
  ...BASIS_KEYS.values(),
  ...CONFIDENCE_KEYS.values(),
  ...READINGS_KEYS.values(),
  READINGS_ACTIVITY_WATCH,
  ...TEMPO_BAND_KEYS.values(),
  ...WHY_KEYS.values(),
  TEMPO_KEY,
  TRUST_KEY,
];
