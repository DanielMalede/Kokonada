/// <reference types="node" />
// C-P4-2 (B2 P4 charter §2; RA-54, RA-56, RA-95): setAimsStore holds the current set's `aims` (C-P4-1), in
// memory only. It is replaced on a new set, cleared on Spotify disconnect (the conductor's clear()) and on
// logout (through C-B2-T), and a refused push leaves it unchanged (the conductor never reports one). The
// aims are kept in a closed shape: a set shaped by readings carries only the coarse codes (RA-56), so any
// scalar on such a set is dropped here, failing closed. Value domains are the page's check against the
// committed fixture (RA-81).
import * as fs from 'fs';
import * as path from 'path';

import { createSetAimsStore, sanitizeSetAims } from '../setAimsStore';

const MUSIC_ONLY = { energyCeiling: 0.7, energyFloor: 0.2, acousticnessBias: 0.15, instrumentalBias: 0, valenceTarget: 0.6,
  tempoBand: null, cadenceLocked: false, activityDriven: false, confidenceWord: null, shapedByReadings: false, liveSource: null };
const READINGS = { tempoBand: 'active', cadenceLocked: true, activityDriven: true, confidenceWord: 'likely', shapedByReadings: true, liveSource: 'watch' };

describe('C-P4-2 · setAimsStore', () => {
  it('starts null', () => {
    expect(createSetAimsStore().getState().aims).toBeNull();
  });

  it('a new set replaces the aims; a set with aims:null (a fallback path) clears them', () => {
    const s = createSetAimsStore();
    s.getState().replace(MUSIC_ONLY);
    expect(s.getState().aims).toEqual(MUSIC_ONLY);
    s.getState().replace(null);
    expect(s.getState().aims).toBeNull();
  });

  it('clear() empties it', () => {
    const s = createSetAimsStore();
    s.getState().replace(READINGS);
    s.getState().clear();
    expect(s.getState().aims).toBeNull();
  });

  it('memory only: the module imports no storage', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'setAimsStore.ts'), 'utf8');
    expect(src).not.toMatch(/AsyncStorage|mmkv|Keychain|persist|EncryptedStorage|SecureStore/i);
  });
});

describe('C-P4-2 · sanitizeSetAims (closed shape, fail closed)', () => {
  it('a readings-shaped set keeps only the coarse codes, even when the payload carries scalars (RA-56)', () => {
    expect(sanitizeSetAims({ ...READINGS, energyCeiling: 0.9, valenceTarget: 0.1 })).toEqual(READINGS);
  });

  it('a music-only set keeps its scalars', () => {
    expect(sanitizeSetAims(MUSIC_ONLY)).toEqual(MUSIC_ONLY);
  });

  it.each<[string, Record<string, unknown>, Record<string, unknown>]>([
    ['a NaN scalar is dropped', { energyCeiling: NaN }, { energyCeiling: undefined }],
    ['a string scalar is dropped', { energyFloor: '0.2' }, { energyFloor: undefined }],
    ['an unknown tempoBand is null', { tempoBand: 'fast' }, { tempoBand: null }],
    ['a non-boolean flag is false', { cadenceLocked: 'yes' }, { cadenceLocked: false }],
    ['a confidenceWord outside the key alphabet is null', { confidenceWord: '<b>' }, { confidenceWord: null }],
    ['(audit RA-5) a confidenceWord naming an Object.prototype member is null', { confidenceWord: 'toString' }, { confidenceWord: null }],
    ['(audit RA-5) a liveSource of constructor is null', { liveSource: 'constructor' }, { liveSource: null }],
  ])('%s', (_l, over, want) => {
    const got = sanitizeSetAims({ ...MUSIC_ONLY, ...over }) as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(want)) expect(got[k]).toBe(v);
  });

  it('a missing shapedByReadings is read as shaped (fail closed): no scalar survives', () => {
    const rest: Record<string, unknown> = { ...MUSIC_ONLY };
    delete rest.shapedByReadings;
    const got = sanitizeSetAims(rest)!;
    expect(got.shapedByReadings).toBe(true);
    expect(got).not.toHaveProperty('energyCeiling');
  });

  it('extra and prototype keys are dropped', () => {
    const got = sanitizeSetAims(JSON.parse('{"shapedByReadings":false,"energyCeiling":0.5,"__proto__":{"x":1},"bpmCenter":117,"hr":137}'))!;
    expect(got).not.toHaveProperty('bpmCenter');
    expect(got).not.toHaveProperty('hr');
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it.each([null, undefined, 'aims', 7, [1, 2]])('%p is no aims (null)', (v) => {
    expect(sanitizeSetAims(v)).toBeNull();
  });
});
