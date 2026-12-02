import { createStore, type StoreApi } from 'zustand/vanilla';

// (C-P4-2, B2 P4 charter §2) The current set's aims (C-P4-1's per-set `aims`), for P4's "The set's aims".
// Memory only, never written to disk. Replaced when the conductor loads a set (orchestrator onSet), cleared on
// Spotify disconnect (the conductor's clear()) and on logout (C-B2-T, RA-95). A refused push never reaches
// it (RA-54): the conductor reports only the sets it loads.
//
// A closed shape, failing closed. A set shaped by readings carries only the coarse codes (RA-56), so every
// scalar on such a set is dropped, and a set that does not say it was music-only is read as shaped. The
// value domains (RA-81) are the page's check against the committed fixture.

export type TempoBand = 'resting' | 'active' | 'peak';

export interface SetAims {
  tempoBand: TempoBand | null;
  cadenceLocked: boolean;
  activityDriven: boolean;
  confidenceWord: string | null;
  shapedByReadings: boolean;
  liveSource: string | null;
  // Scalars, only on a set no reading shaped.
  energyCeiling?: number;
  energyFloor?: number;
  acousticnessBias?: number;
  instrumentalBias?: number;
  valenceTarget?: number;
}

const SCALARS = ['energyCeiling', 'energyFloor', 'acousticnessBias', 'instrumentalBias', 'valenceTarget'] as const;
const BANDS: readonly string[] = ['resting', 'active', 'peak'];
const WORD = /^[A-Za-z][A-Za-z0-9.]{0,63}$/;

const own = (o: object, k: string): unknown =>
  (Object.prototype.hasOwnProperty.call(o, k) ? (o as Record<string, unknown>)[k] : undefined);
// (#336 audit, RA-5) The pattern admits Object.prototype members, so those are refused by name.
const word = (v: unknown): string | null => (typeof v === 'string' && WORD.test(v) && !(v in Object.prototype) ? v : null);

export function sanitizeSetAims(raw: unknown): SetAims | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const band = own(raw, 'tempoBand');
  const aims: SetAims = {
    tempoBand: typeof band === 'string' && BANDS.includes(band) ? (band as TempoBand) : null,
    cadenceLocked: own(raw, 'cadenceLocked') === true,
    activityDriven: own(raw, 'activityDriven') === true,
    confidenceWord: word(own(raw, 'confidenceWord')),
    shapedByReadings: own(raw, 'shapedByReadings') !== false,
    liveSource: word(own(raw, 'liveSource')),
  };
  if (!aims.shapedByReadings) {
    for (const k of SCALARS) {
      const v = own(raw, k);
      if (typeof v === 'number' && Number.isFinite(v)) aims[k] = v;
    }
  }
  return aims;
}

export interface SetAimsState {
  aims: SetAims | null;
  /** A new set: its aims, or null for a set that carries none (a fallback path sends aims:null). */
  replace(raw: unknown): void;
  clear(): void;
}

export type SetAimsStore = StoreApi<SetAimsState>;

export function createSetAimsStore(): SetAimsStore {
  return createStore<SetAimsState>((set) => ({
    aims: null,
    replace: (raw) => set({ aims: sanitizeSetAims(raw) }),
    clear: () => set({ aims: null }),
  }));
}

// App-level singleton, registered in APP_STORE_SINGLETONS (testing/stores.ts).
export const setAimsStore = createSetAimsStore();
