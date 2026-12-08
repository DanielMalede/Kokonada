import { buildReceipt, type ReceiptInput, type ReceiptSet } from '../model/receiptModel.ts';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { REGULATED_KEYS, N_KEYS } from '../copy/keys.ts';

// P4's receiptModel (B2 P4 charter §3 "Display rule", spec §2–§3): a pure table from the current set, its aims, the
// grant and the playing track to what the page may draw. Every block fails closed.

const WHY = new Map([['calm_lift', 'receipt.why.calm_lift']]);

const TRACK = {
  id: 't1',
  title: 'Song',
  artist: 'Artist',
  uri: 'spotify:track:abc',
  codes: { kind: 'discovery', basis: 'mood', targetBpm: 96, whyKey: 'calm_lift', activitySource: null },
};

const MUSIC_AIMS = {
  tempoBand: null, cadenceLocked: false, activityDriven: false, confidenceWord: null, shapedByReadings: false, liveSource: null,
  energyCeiling: 0.7, energyFloor: 0.2, acousticnessBias: 0.3, instrumentalBias: 0.1,
};
const ESTIMATE_AIMS = { ...MUSIC_AIMS, confidenceWord: 'medium' };
const HEART_AIMS = {
  tempoBand: 'active', cadenceLocked: false, activityDriven: false, confidenceWord: null, shapedByReadings: true, liveSource: 'sensor',
  energyCeiling: 0.9,
};

function input(over: Partial<ReceiptInput> = {}, set: Partial<ReceiptSet> = {}): ReceiptInput {
  return {
    trackId: 't1',
    set: { tracks: [TRACK], aims: MUSIC_AIMS, ...set },
    grant: 'current',
    playingTrackId: null,
    cover: 'none',
    whyKeys: WHY,
    ...over,
  };
}

const receipt = (i: ReceiptInput) => {
  const v = buildReceipt(i);
  if (v.kind !== 'receipt') throw new Error(`expected a receipt, got ${v.kind}`);
  return v;
};

describe('receiptModel · stale and malformed', () => {
  it('a trackId not in the current set is stale', () => {
    expect(buildReceipt(input({ trackId: 'other' })).kind).toBe('stale');
  });
  it('no set at all is stale', () => {
    expect(buildReceipt(input({ set: null })).kind).toBe('stale');
  });
  it.each([undefined, null, 7, '', '__proto__', 'constructor'])('a malformed trackId %p is stale, never a crash', (id) => {
    expect(buildReceipt(input({ trackId: id as unknown as string })).kind).toBe('stale');
  });
  it('prototype keys and junk codes drop every block they touch, never a crash', () => {
    const codes = { kind: 'constructor', basis: '__proto__', targetBpm: 'x', whyKey: 'toString', activitySource: 'hasOwnProperty' };
    const v = receipt(input({}, { tracks: [{ ...TRACK, codes }] }));
    expect(v.why).toBeNull();
    expect(v.basis).toEqual({ basisKey: null, kindKey: null, activityKey: null, readingsKeys: [], manageHc: false });
    expect(v.aims.mode).toBe('music');
    if (v.aims.mode === 'music') expect(v.aims.tempoBpm).toBeNull();
  });
  it('a payload from before C-P4-1 (no codes, no aims) reads as partial', () => {
    const v = receipt(input({}, { tracks: [{ ...TRACK, codes: null }], aims: null }));
    expect(v.why).toBeNull();
    expect(v.basis.basisKey).toBeNull();
    expect(v.aims).toEqual({ mode: 'none' });
  });
});

describe('receiptModel · the item', () => {
  it('the cover shows only for the playing track with resolved art', () => {
    expect(receipt(input({ playingTrackId: 't1', cover: { uri: 'file:///c.jpg' } })).item.cover).toEqual({ uri: 'file:///c.jpg' });
    expect(receipt(input({ playingTrackId: 't2', cover: { uri: 'file:///c.jpg' } })).item.cover).toBeNull();
    expect(receipt(input({ playingTrackId: 't1', cover: 'retrying' })).item.cover).toBeNull();
  });
  it('carries the title, the artist and the uri', () => {
    expect(receipt(input()).item).toMatchObject({ trackId: 't1', title: 'Song', artist: 'Artist', uri: 'spotify:track:abc' });
  });
});

// The display rule (charter §3; DEC-201): {grant current, none, unknown} x {estimate-shaped, heart-shaped, music-only}.
describe('receiptModel · the display rule table', () => {
  const sets = {
    estimate: ESTIMATE_AIMS,
    heart: HEART_AIMS,
    music: MUSIC_AIMS,
  } as const;
  const cases: Array<[ReceiptInput['grant'], keyof typeof sets, boolean, boolean]> = [
    // grant, set, why shows, readings show
    ['current', 'estimate', true, false],
    ['current', 'heart', false, true],
    ['current', 'music', false, false],
    ['none', 'estimate', false, false],
    ['none', 'heart', false, false],
    ['none', 'music', false, false],
    ['unknown', 'estimate', false, false],
    ['unknown', 'heart', false, false],
    ['unknown', 'music', false, false],
  ];
  it.each(cases)('grant %s, %s-shaped: why %p, readings %p', (grant, set, why, readings) => {
    const v = receipt(input({ grant }, { aims: sets[set] }));
    expect(v.why !== null).toBe(why);
    expect(v.basis.readingsKeys.length > 0).toBe(readings);
  });
  it('why needs whyKey in the closed map', () => {
    const v = receipt(input({ whyKeys: new Map() }, { aims: ESTIMATE_AIMS }));
    expect(v.why).toBeNull();
  });
  it('why carries the why key and the confidence key', () => {
    expect(receipt(input({}, { aims: ESTIMATE_AIMS })).why).toEqual({ whyKey: 'receipt.why.calm_lift', confidenceKey: 'receipt.confidence.medium' });
  });
  it('an unknown confidence word fails closed', () => {
    expect(receipt(input({}, { aims: { ...ESTIMATE_AIMS, confidenceWord: 'certain' } })).why).toBeNull();
  });
  it('a grant flip mid-view: the same set re-read with none drops why and readings', () => {
    const before = receipt(input({ grant: 'current' }, { aims: { ...ESTIMATE_AIMS, shapedByReadings: true, liveSource: 'sensor' } }));
    const after = receipt(input({ grant: 'none' }, { aims: { ...ESTIMATE_AIMS, shapedByReadings: true, liveSource: 'sensor' } }));
    expect([before.why !== null, before.basis.readingsKeys.length]).toEqual([true, 1]);
    expect([after.why, after.basis.readingsKeys]).toEqual([null, []]);
  });
});

describe('receiptModel · where it came from', () => {
  it('basis and kind come from the closed maps', () => {
    expect(receipt(input()).basis).toMatchObject({ basisKey: 'receipt.basis.mood', kindKey: 'receipt.kind.discovery' });
  });
  it('favorites and familiar are never drawn', () => {
    const v = receipt(input({}, { tracks: [{ ...TRACK, codes: { ...TRACK.codes, basis: 'favorites', kind: 'familiar' } }] }));
    expect([v.basis.basisKey, v.basis.kindKey]).toEqual([null, null]);
  });
  it.each([
    ['chip', 'receipt.activity.driven'],
    ['watch', null],
    ['note', null],
    [null, null],
  ])('activitySource %p gives the activity line %p', (src, key) => {
    const v = receipt(input({}, { tracks: [{ ...TRACK, codes: { ...TRACK.codes, activitySource: src } }] }));
    expect(v.basis.activityKey).toBe(key);
  });
  it('a watch activity shows only as a reading, under a current grant', () => {
    const aims = { ...MUSIC_AIMS, shapedByReadings: true };
    const tracks = [{ ...TRACK, codes: { ...TRACK.codes, activitySource: 'watch' } }];
    expect(receipt(input({}, { tracks, aims })).basis.readingsKeys).toEqual(['receipt.readings.activityWatch']);
    expect(receipt(input({ grant: 'none' }, { tracks, aims })).basis.readingsKeys).toEqual([]);
  });
  it('the Health Connect readings line brings the manage link', () => {
    const v = receipt(input({}, { aims: { ...HEART_AIMS, liveSource: 'healthConnect' } }));
    expect(v.basis.readingsKeys).toEqual(['receipt.readings.healthConnect']);
    expect(v.basis.manageHc).toBe(true);
  });
});

describe('receiptModel · the set aims (RA-56, RA-81)', () => {
  it('a music-only set draws the tempo, the energy ceiling and the two attainments', () => {
    expect(receipt(input()).aims).toEqual({
      mode: 'music', tempoBpm: 96, energy: { floor: 0.2, ceiling: 0.7 }, acoustic: 0.3, instrumental: 0.1, brightness: null, cadence: false,
    });
  });
  it('tempo outside 40-220 drops its row; a heart basis never shows tempo or brightness', () => {
    const at = (bpm: number) => receipt(input({}, { tracks: [{ ...TRACK, codes: { ...TRACK.codes, targetBpm: bpm } }] })).aims;
    expect(at(39)).toMatchObject({ tempoBpm: null });
    expect(at(221)).toMatchObject({ tempoBpm: null });
    expect(at(40)).toMatchObject({ tempoBpm: 40 });
    const heart = receipt(input({}, { tracks: [{ ...TRACK, codes: { ...TRACK.codes, basis: 'heart' } }], aims: { ...MUSIC_AIMS, valenceTarget: 0.6 } })).aims;
    expect(heart).toMatchObject({ tempoBpm: null, brightness: null });
  });
  it('brightness shows only when the set had taps (valenceTarget present)', () => {
    expect(receipt(input({}, { aims: { ...MUSIC_AIMS, valenceTarget: 0.6 } })).aims).toMatchObject({ brightness: 0.6 });
  });
  it.each([
    [{ energyCeiling: Number.NaN }, { energy: null }],
    [{ energyCeiling: undefined }, { energy: { floor: 0.2, ceiling: 1 } }],
    [{ energyFloor: 0.8, energyCeiling: 0.3 }, { energy: null }],
    [{ energyCeiling: 1.5 }, { energy: null }],
    [{ energyCeiling: undefined, energyFloor: undefined }, { energy: null }],
    [{ acousticnessBias: -0.1 }, { acoustic: null }],
    [{ instrumentalBias: Infinity }, { instrumental: null }],
    [{ valenceTarget: 2 }, { brightness: null }],
  ])('an invalid aim %p drops its row: %p', (patch, expected) => {
    expect(receipt(input({}, { aims: { ...MUSIC_AIMS, ...patch } })).aims).toMatchObject(expected);
  });
  it('a readings-shaped set shows only coarse codes: no scalar, no tempo, no brightness', () => {
    const v = receipt(input({}, { aims: { ...HEART_AIMS, valenceTarget: 0.5, cadenceLocked: true } }));
    expect(v.aims).toEqual({ mode: 'readings', tempoBandKey: 'receipt.aim.tempoBand.moderate', cadence: false });
  });
  it('a set that does not say it was music-only is read as readings-shaped', () => {
    const rest: Record<string, unknown> = { ...MUSIC_AIMS };
    delete rest.shapedByReadings;
    expect(receipt(input({}, { aims: rest })).aims.mode).toBe('readings');
  });
  it('the cadence line shows only for a chip activity with cadence locked', () => {
    const tracks = [{ ...TRACK, codes: { ...TRACK.codes, activitySource: 'chip' } }];
    expect(receipt(input({}, { tracks, aims: { ...MUSIC_AIMS, cadenceLocked: true } })).aims).toMatchObject({ cadence: true });
    expect(receipt(input({}, { aims: { ...MUSIC_AIMS, cadenceLocked: true } })).aims).toMatchObject({ cadence: false });
  });
  it('no aims at all is partial', () => {
    expect(receipt(input({}, { aims: null })).aims).toEqual({ mode: 'none' });
  });
});

describe('copy keys', () => {
  it('every N key P4 asks for is in the English catalog as text', () => {
    for (const key of Object.values(N_KEYS)) expect([key, typeof CATALOG_EN[key]]).toEqual([key, 'string']);
  });
  it('no R key has text in the N catalog', () => {
    for (const key of REGULATED_KEYS) expect([key, CATALOG_EN[key]]).toEqual([key, undefined]);
  });
});
