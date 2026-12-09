// P4's lab fixtures (B2 P4 charter §1 lab): synthetic receipt sources in C-P4-1's wire shape (per track
// `receipt.codes`, per set `aims`), one per state the spec captures. Synthetic titles and artists, no real data.
// The grant pair uses the lab fake only (ruling 114).

import type { HealthGrant } from '../../../../app/ports/healthState';
import type { ReceiptSourceView } from '../../../../pages/P4/model/receiptSource';

const TRACK = { id: 'lab-1', title: 'Lab track title', artist: 'Lab artist', uri: 'spotify:track:0000000000000000000000' };
const CODES = { kind: 'discovery', basis: 'mood', targetBpm: 96, whyKey: 'lab_calm_lift', activitySource: 'chip' };
const MUSIC = { shapedByReadings: false, confidenceWord: null, cadenceLocked: true, energyCeiling: 0.7, energyFloor: 0.2, acousticnessBias: 0.3, instrumentalBias: 0.1, valenceTarget: 0.6 };
const READINGS = { shapedByReadings: true, confidenceWord: 'medium', tempoBand: 'active', liveSource: 'healthConnect' };

/** The lab's closed why Map: one synthetic key, so the Why block can be drawn as a held slot. */
export const LAB_WHY_KEYS: ReadonlyMap<string, string> = new Map([['lab_calm_lift', 'receipt.why.lab_calm_lift']]);

export interface P4Fixture {
  readonly view: ReceiptSourceView;
  readonly grant: HealthGrant;
}

const base = (codes: unknown, aims: unknown, over: Partial<ReceiptSourceView> = {}): ReceiptSourceView => ({
  set: { tracks: [{ ...TRACK, codes }], aims },
  playingTrackId: null,
  cover: 'none',
  spotifyInstalled: true,
  ...over,
});

export const P4_FIXTURES = {
  full: { view: base(CODES, MUSIC), grant: 'current' },
  readings: { view: base({ ...CODES, basis: 'heart', targetBpm: null, activitySource: 'watch' }, READINGS), grant: 'current' },
  nogrant: { view: base({ ...CODES, basis: 'heart', targetBpm: null, activitySource: 'watch' }, READINGS), grant: 'none' },
  partial: { view: base(null, null), grant: 'current' },
  stale: { view: { set: null, playingTrackId: null, cover: 'none', spotifyInstalled: null }, grant: 'current' },
  malformed: { view: base({ kind: 'constructor', basis: '__proto__', targetBpm: 'x', whyKey: 'toString' }, { shapedByReadings: false, energyCeiling: Number.NaN, acousticnessBias: 7 }), grant: 'unknown' },
  notInstalled: { view: base(CODES, MUSIC, { spotifyInstalled: false }), grant: 'current' },
} as const satisfies Record<string, P4Fixture>;

export type P4State = keyof typeof P4_FIXTURES;
export const P4_STATES = Object.keys(P4_FIXTURES) as P4State[];
