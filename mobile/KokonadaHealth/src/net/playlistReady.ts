// C-P3-4 (B2 P3 charter §2, R2): the v2 `playlist_ready` parser, part of the playback seam. Pure: it takes
// the payload and nothing else, emits nothing and holds nothing. It reads the wire C-P4-1 defines (per track
// `receipt.codes`, per set `aims`, null on the fallback paths), pinned against the committed fixture
// (RA-75). It fails closed: a body without a tracks array is malformed, and each field the server sent
// wrong is null (QA-146, QA-147, RA-81). Only the keys below are carried, and an inherited or `__proto__`
// key is never read (RA-80). The v1 receipt text, the counts and the generation params are not carried.
//
// Item 143 (DEC-194; DEC-202 FK-B2-2; DEC-204 point 1): from item 137 on nobody sees
// `receipt.basis.favorites` or `receipt.kind.familiar`, the owner included. Until OPS-587's PR the server
// can still send both codes, so the parser drops them for every account: `kind` is `discovery` or null,
// `basis` is `mood`, `heart` or null.

/** (RA-75) A 500-row payload is capped here; a set is never near this. */
export const PLAYLIST_READY_MAX_TRACKS = 100;
const WALK_FACTOR = 4;

export interface ReceiptCodes {
  readonly kind: 'discovery' | null;
  readonly basis: 'mood' | 'heart' | null;
  /** The music's tempo, 40–220; null on a heart basis, a readings-shaped set or a heart or Live push (RA-56). */
  readonly targetBpm: number | null;
  readonly whyKey: string | null;
  readonly activitySource: 'chip' | 'watch' | 'note' | null;
}

export interface ReadyTrack {
  readonly id: string | null;
  readonly uri: string;
  readonly recordingKey: string | null;
  readonly title: string | null;
  readonly artist: string | null;
  /** BE-717: the cover, one `https://i.scdn.co/...` URL string; null when the server sent none or anything else. */
  readonly art: string | null;
  readonly codes: ReceiptCodes | null;
}

export interface SetAims {
  readonly tempoBand: string | null;
  readonly cadenceLocked: boolean;
  readonly activityDriven: boolean;
  /** Estimate-shaped is `confidenceWord !== null` (DEC-201, E-P4-1). */
  readonly confidenceWord: string | null;
  readonly shapedByReadings: boolean;
  readonly liveSource: string | null;
  /** The scalar aims, in [0, 1]; always null on a readings-shaped set (RA-56). */
  readonly energyCeiling: number | null;
  readonly energyFloor: number | null;
  readonly valenceTarget: number | null;
}

export interface PlaylistReady {
  readonly trigger: string | null;
  readonly mode: string | null;
  readonly reqId: number | null;
  readonly fallback: boolean;
  readonly buffered: boolean;
  readonly contextUri: string | null;
  readonly aims: SetAims | null;
  readonly tracks: readonly ReadyTrack[];
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o: Obj, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const flag = (v: unknown): boolean => v === true;
const unit = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);
/** A code token: a short lowercase word, so nothing else reaches a closed Map lookup. */
const token = (v: unknown): string | null => (typeof v === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(v) ? v : null);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null);

const HR_TRIGGERS: readonly string[] = ['biometric', 'heart'];

/** BE-717: a cover is a Spotify image URL and nothing else: https, the exact host, a plain path (no user part, port, query or space). */
const ART_URL = /^https:\/\/i\.scdn\.co\/[A-Za-z0-9._~\-/%]{1,260}$/;
export const artUrlOf = (v: unknown): string | null => (typeof v === 'string' && ART_URL.test(v) ? v : null);

function aimsOf(v: unknown): SetAims | null {
  if (!isObj(v)) return null;
  // AR338-1: fails closed. Only a literal false says no reading shaped the set; absent or malformed is shaped.
  const shapedByReadings = own(v, 'shapedByReadings') !== false;
  let energyCeiling = shapedByReadings ? null : unit(own(v, 'energyCeiling'));
  let energyFloor = shapedByReadings ? null : unit(own(v, 'energyFloor'));
  if (energyCeiling !== null && energyFloor !== null && energyFloor > energyCeiling) { energyCeiling = null; energyFloor = null; }
  return {
    tempoBand: token(own(v, 'tempoBand')),
    cadenceLocked: flag(own(v, 'cadenceLocked')),
    activityDriven: flag(own(v, 'activityDriven')),
    confidenceWord: token(own(v, 'confidenceWord')),
    shapedByReadings,
    liveSource: token(own(v, 'liveSource')),
    energyCeiling,
    energyFloor,
    valenceTarget: shapedByReadings ? null : unit(own(v, 'valenceTarget')),
  };
}

function codesOf(receipt: unknown, hrSet: boolean): ReceiptCodes | null {
  const c = isObj(receipt) ? own(receipt, 'codes') : undefined;
  if (!isObj(c)) return null;
  const basis = oneOf(own(c, 'basis'), ['mood', 'heart'] as const);
  const bpm = own(c, 'targetBpm');
  const inRange = typeof bpm === 'number' && Number.isFinite(bpm) && bpm >= 40 && bpm <= 220;
  return {
    kind: oneOf(own(c, 'kind'), ['discovery'] as const),
    basis,
    targetBpm: inRange && !hrSet && basis !== 'heart' ? bpm : null,
    whyKey: token(own(c, 'whyKey')),
    activitySource: oneOf(own(c, 'activitySource'), ['chip', 'watch', 'note'] as const),
  };
}

function trackOf(v: unknown, hrSet: boolean): ReadyTrack | null {
  if (!isObj(v)) return null;
  const uri = str(own(v, 'uri'));
  if (!uri) return null;
  return {
    id: str(own(v, 'id')),
    uri,
    recordingKey: str(own(v, 'recordingKey')),
    title: str(own(v, 'title')),
    artist: str(own(v, 'artist')),
    art: artUrlOf(own(v, 'art')),
    codes: codesOf(own(v, 'receipt'), hrSet),
  };
}

/** One `playlist_ready` payload as a typed set, or null when it is malformed. */
export function parsePlaylistReady(raw: unknown): PlaylistReady | null {
  if (!isObj(raw)) return null;
  const list = own(raw, 'tracks');
  if (!Array.isArray(list)) return null;
  const trigger = token(own(raw, 'trigger'));
  const aims = aimsOf(own(raw, 'aims'));
  const hrSet = (trigger !== null && HR_TRIGGERS.includes(trigger)) || aims?.shapedByReadings === true;
  const tracks: ReadyTrack[] = [];
  // SA338-3: the walk itself is bounded, so a huge list of invalid rows is never read in full.
  for (const item of list.slice(0, PLAYLIST_READY_MAX_TRACKS * WALK_FACTOR)) {
    if (tracks.length >= PLAYLIST_READY_MAX_TRACKS) break;
    const t = trackOf(item, hrSet);
    if (t) tracks.push(t);
  }
  const reqId = own(raw, 'reqId');
  return {
    trigger,
    mode: token(own(raw, 'mode')),
    reqId: typeof reqId === 'number' && Number.isFinite(reqId) ? reqId : null,
    fallback: flag(own(raw, 'fallback')),
    buffered: flag(own(raw, 'buffered')),
    contextUri: str(own(raw, 'contextUri')),
    aims,
    tracks,
  };
}
