// P4's receipt model (B2 P4 charter §3, spec §2–§3). Pure: from the current set (its tracks' receipt codes and the
// set's aims, C-P4-1 through C-P4-2), the health grant and the playing track, it decides what the page may draw.
//
//   · Every input is re-read defensively, own keys only (RA-80), and every block fails closed: a code it cannot
//     prove gives no line, never a guess and never a crash (malformed, prototype keys, a pre-C-P4-1 payload).
//   · The display rule (DEC-201, RA-113): Why (the why line and the confidence word) only with a current grant ∧ an
//     estimate-shaped set (confidenceWord !== null) ∧ a known confidence word ∧ whyKey in the closed Map. The
//     readings lines only with a current grant ∧ shapedByReadings. `unknown` is never current.
//   · The aims (RA-56): a set that does not literally say shapedByReadings:false is readings-shaped, and shows only
//     the coarse band. Scalars only on a music-only set, each checked against its domain (RA-81); an invalid one
//     drops its row. Tempo only 40–220 and never on a heart basis; brightness only from taps, never on a heart basis.

import type { HealthGrant } from '../../../app/ports/healthState.ts';
import {
  BASIS_KEYS,
  CONFIDENCE_KEYS,
  N_KEYS,
  READINGS_ACTIVITY_WATCH,
  READINGS_KEYS,
  TEMPO_BAND_KEYS,
  WHY_KEYS,
} from '../copy/keys.ts';

/** The cover the playback side resolved for the playing track (PlaybackPort's CoverView shape). */
export type ReceiptCover = { readonly uri: string } | 'retrying' | 'none';

/** One track of the current set, as the queue holds it. `codes` is C-P4-1's per-track receipt codes, unchecked. */
export interface ReceiptTrackInput {
  readonly id: string;
  readonly title: string | null;
  readonly artist: string | null;
  readonly uri: string | null;
  readonly codes: unknown;
}

/** The current set: its tracks and its aims (C-P4-1's per-set `aims`, unchecked; null on a fallback path). */
export interface ReceiptSet {
  readonly tracks: readonly ReceiptTrackInput[];
  readonly aims: unknown;
}

export interface ReceiptInput {
  readonly trackId: string;
  readonly set: ReceiptSet | null;
  readonly grant: HealthGrant;
  readonly playingTrackId: string | null;
  readonly cover: ReceiptCover;
  /** The closed why Map; the page passes WHY_KEYS, a test its own. */
  readonly whyKeys?: ReadonlyMap<string, string>;
}

export interface ReceiptItem {
  readonly trackId: string;
  readonly title: string | null;
  readonly artist: string | null;
  readonly uri: string | null;
  /** Only for the playing track with resolved art. */
  readonly cover: { readonly uri: string } | null;
}

export interface ReceiptWhy {
  readonly whyKey: string;
  readonly confidenceKey: string;
}

export interface ReceiptBasis {
  readonly basisKey: string | null;
  readonly kindKey: string | null;
  /** Only for an activity the person chose (activitySource chip). */
  readonly activityKey: string | null;
  readonly readingsKeys: readonly string[];
  readonly manageHc: boolean;
}

export type ReceiptAims =
  | { readonly mode: 'none' }
  | {
      readonly mode: 'music';
      readonly tempoBpm: number | null;
      readonly energy: { readonly floor: number; readonly ceiling: number } | null;
      readonly acoustic: number | null;
      readonly instrumental: number | null;
      readonly brightness: number | null;
      readonly cadence: boolean;
    }
  | { readonly mode: 'readings'; readonly tempoBandKey: string | null; readonly cadence: boolean };

export type ReceiptView =
  | { readonly kind: 'stale' }
  | {
      readonly kind: 'receipt';
      readonly item: ReceiptItem;
      readonly why: ReceiptWhy | null;
      readonly basis: ReceiptBasis;
      readonly aims: ReceiptAims;
    };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o: Obj, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
/** A Map lookup on a string only; a Map never answers for a prototype key. */
const look = (map: ReadonlyMap<string, string>, v: unknown): string | null => (typeof v === 'string' ? map.get(v) ?? null : null);
const unit = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

const TEMPO_MIN = 40;
const TEMPO_MAX = 220;

function findTrack(set: ReceiptSet, trackId: unknown): ReceiptTrackInput | null {
  if (typeof trackId !== 'string' || trackId === '' || !Array.isArray(set.tracks)) return null;
  for (const t of set.tracks as readonly unknown[]) if (isObj(t) && own(t, 'id') === trackId) return t as unknown as ReceiptTrackInput;
  return null;
}

function energyOf(aims: Obj): { floor: number; ceiling: number } | null {
  const rawCeiling = own(aims, 'energyCeiling');
  const rawFloor = own(aims, 'energyFloor');
  if (rawCeiling === undefined && rawFloor === undefined) return null;
  // An absent bound is the domain's end; a present one out of its domain drops the row (RA-81), never a guess.
  const ceiling = rawCeiling === undefined ? 1 : unit(rawCeiling);
  const floor = rawFloor === undefined ? 0 : unit(rawFloor);
  if (ceiling === null || floor === null || floor > ceiling) return null;
  if (floor === 0 && ceiling === 1) return null; // nothing was left out: no ceiling to draw
  return { floor, ceiling };
}

/** What the page may draw for `trackId`, or stale when it is not in the current set. */
export function buildReceipt(input: ReceiptInput): ReceiptView {
  const set = input.set;
  if (!isObj(set)) return { kind: 'stale' };
  const track = findTrack(set, input.trackId);
  if (!track) return { kind: 'stale' };

  const codes = isObj(track.codes) ? track.codes : {};
  const aims = isObj(set.aims) ? set.aims : null;
  const grantCurrent = input.grant === 'current';
  const whyKeys = input.whyKeys ?? WHY_KEYS;

  const basisCode = own(codes, 'basis');
  const heartBasis = basisCode === 'heart';
  const activitySource = own(codes, 'activitySource');
  const chip = activitySource === 'chip';

  const item: ReceiptItem = {
    trackId: track.id,
    title: str(own(track as unknown as Obj, 'title')),
    artist: str(own(track as unknown as Obj, 'artist')),
    uri: str(own(track as unknown as Obj, 'uri')),
    cover: input.playingTrackId === track.id && isObj(input.cover) && typeof input.cover.uri === 'string' ? { uri: input.cover.uri } : null,
  };

  // Why: grant ∧ estimate-shaped (confidenceWord !== null) ∧ a known word ∧ whyKey in the closed Map.
  let why: ReceiptWhy | null = null;
  if (grantCurrent && aims) {
    const confidenceKey = look(CONFIDENCE_KEYS, own(aims, 'confidenceWord'));
    const whyKey = look(whyKeys, own(codes, 'whyKey'));
    if (confidenceKey && whyKey) why = { whyKey, confidenceKey };
  }

  const shaped = aims !== null && own(aims, 'shapedByReadings') !== false;

  // Readings: grant ∧ shapedByReadings, with where the set came from.
  const readingsKeys: string[] = [];
  let manageHc = false;
  if (grantCurrent && aims && shaped) {
    const liveSource = own(aims, 'liveSource');
    const readings = look(READINGS_KEYS, liveSource);
    if (readings) readingsKeys.push(readings);
    if (liveSource === 'healthConnect') manageHc = true;
    if (activitySource === 'watch') readingsKeys.push(READINGS_ACTIVITY_WATCH);
  }

  const basis: ReceiptBasis = {
    basisKey: look(BASIS_KEYS, basisCode),
    kindKey: own(codes, 'kind') === 'discovery' ? N_KEYS.kindDiscovery : null,
    activityKey: chip ? N_KEYS.activityDriven : null,
    readingsKeys,
    manageHc,
  };

  const cadence = chip && aims !== null && own(aims, 'cadenceLocked') === true;
  let aimsView: ReceiptAims;
  if (!aims) {
    aimsView = { mode: 'none' };
  } else if (shaped) {
    aimsView = { mode: 'readings', tempoBandKey: look(TEMPO_BAND_KEYS, own(aims, 'tempoBand')), cadence };
  } else {
    const bpm = own(codes, 'targetBpm');
    const tempoBpm = !heartBasis && typeof bpm === 'number' && Number.isFinite(bpm) && bpm >= TEMPO_MIN && bpm <= TEMPO_MAX ? Math.round(bpm) : null;
    aimsView = {
      mode: 'music',
      tempoBpm,
      energy: energyOf(aims),
      acoustic: unit(own(aims, 'acousticnessBias')),
      instrumental: unit(own(aims, 'instrumentalBias')),
      brightness: heartBasis ? null : unit(own(aims, 'valenceTarget')),
      cadence,
    };
  }

  return { kind: 'receipt', item, why, basis, aims: aimsView };
}
