// Wire v3 payload types (seam SM-7): the socket events S-01…S-20 (docs/contracts/socket.md) and the HTTP routes
// H-01…H-26 (docs/contracts/http.md). TypeScript types only — this module emits nothing at runtime.
// The vocabulary unions mirror backend/app/contracts/wire.js; backend/tests/seams.wireParity.test.js reads this
// file and holds every union equal to its runtime list, so keep each one a single-line union.

// ── Vocabularies (README § Vocabularies) ────────────────────────────────────────────────────────────────────
export type PlanDir = 'auto' | 'stay' | 'down' | 'up';
export type SetLenMin = 20 | 40 | 60;
export type Variety = 'very_close' | 'close' | 'middle' | 'varied' | 'very_varied';
export type SteerDir = 'softer' | 'livelier';
export type OfferDir = 'softer' | 'livelier' | 'slower_rise';
export type OfferKind = 'mid' | 'start';
export type OfferSurface = 'card' | 'notif' | 'lock';
export type ContextKey = 'resting' | 'walking' | 'running' | 'workout' | 'commuting';
export type StyleKey = 'pop' | 'rock' | 'indie' | 'elec' | 'hiphop' | 'rnb' | 'jazz' | 'class' | 'amb' | 'folk' | 'isr' | 'mizr' | 'latin' | 'metal' | 'world';
export type Fit = 'yes' | 'partial' | 'no';
export type Reason = 'too_soft' | 'too_lively' | 'not_style';
export type BodyState = 'quiet' | 'active' | 'slowed' | 'brisk' | 'steady';
export type HrSource = 'ble_strap' | 'health_connect';
export type BaselineCompare = 'near' | 'slightly_above' | 'above' | 'below';
export type Playback = 'playing' | 'paused' | 'ext_paused';
export type BoundaryCause = 'natural' | 'skip' | 'previous';
export type SetEndReasonPhone = 'completed' | 'user_stopped' | 'pause_timeout';
export type SetEndReasonServer = 'other_phone' | 'session_revoked' | 'account_deleted';
export type SetEndReason = SetEndReasonPhone | SetEndReasonServer;
export type MomentRowKindUser = 'steer';
export type MomentRowKindHr = 'offer_accepted' | 'offer_declined' | 'offer_unanswered' | 'start_offer_accepted' | 'start_offer_declined' | 'source_lost' | 'strap_settled' | 'body_state';
export type MomentRowKind = MomentRowKindUser | MomentRowKindHr;
export type OutboxKind = 'consent_withdraw' | 'moment_delete' | 'account_delete';
export type TokenTyp = 'access' | 'connect' | 'oauth_state' | 'reset' | 'stepup' | 'offer' | 'erase';

// ── Shared shapes ───────────────────────────────────────────────────────────────────────────────────────────
export type WireVersion = 3;
export type Lang = 'he' | 'en';
export type IsoTime = string;
/** One tap on the mood plate; x and y in [-1, 1]. */
export type Tap = { x: number; y: number };
export type LineShape = 'flat' | 'ease_down' | 'ease_up' | 'auto';
export type AppliesFrom = 'next' | 'after_next';

/** D-02 as the phone sees it (S-02, H-03): without `consentGrantId` and `source`. */
export type PlanSnapshot = {
  v: 1;
  setLenMin: SetLenMin;
  dir: PlanDir;
  /** "כמה גיוון", frozen at set_start. Absent from an older server; read as 'middle'. */
  variety?: Variety;
  line: { start: number; end: number; shape: LineShape };
  styles: StyleKey[];
  excludeStyles: StyleKey[];
  noLearn: boolean;
  fitAskDrawn: boolean;
  lang: Lang;
};

// ── Socket acks (socket.md § Versioning) ────────────────────────────────────────────────────────────────────
export type CommonRefusal = 'BAD_PAYLOAD' | 'UNSUPPORTED_VERSION' | 'SET_NOT_FOUND' | 'SET_NOT_PLAYING' | 'RATE_LIMITED' | 'SERVER_ERROR';
export type AckRefusal<C extends string = never> = { ok: false; code: CommonRefusal | C };
/** A repeat of an idempotent request returns the first ack with `duplicate: true`. */
type Dup = { duplicate?: boolean };

/** Handshake: `io(url, { auth: { token, wire: 3 } })`. */
export type SocketAuth = { token: string; wire: WireVersion };

// S-01 set_start (client → server, acked)
/** `tz`: the IANA zone the phone is in (D-01); absent when it cannot tell. */
type SetStartBase = { v: WireVersion; reqId: number; contextKey: ContextKey | null; lang: Lang; tz?: string };
export type SetStartPayload =
  | (SetStartBase & { from: { kind: 'next'; planVersion: number }; taps: Tap[] })
  | (SetStartBase & { from: { kind: 'repeat'; momentId: string }; taps?: Tap[] });
export type SetStartRefusal = 'PLAN_VERSION_CONFLICT' | 'NO_PROVIDER' | 'PROVIDER_DOWN' | 'SET_ALREADY_PLAYING' | 'NOT_FOUND';
export type SetStartAck = ({ ok: true; setId: string } & Dup) | (AckRefusal<SetStartRefusal> & { /** With PROVIDER_DOWN (BE-860). */ retryAfterSec?: number });

// S-02 playlist_ready (server → client): the v2 payload plus these, for a set started by set_start.
export type PlaylistReadyV3Fields = { setId: string; plan: PlanSnapshot };

// S-03 set_playing (client → server, acked)
export type SetPlayingPayload = { v: WireVersion; setId: string; startedAt: IsoTime };
export type SetPlayingAck =
  | ({ ok: true; momentId: string; planVersion: number; consumed: { styles: boolean; noLearn: boolean }; offerToken: string | null; offerTokenExp: IsoTime | null } & Dup)
  | AckRefusal<'SET_EXPIRED' | 'SET_ALREADY_PLAYING'>; // the second from setEngine.js playing(): another set holds the live claim

// S-04 set_playback (client → server, no ack)
export type SetPlaybackPayload = { v: WireVersion; setId: string; state: Playback; at: IsoTime };

// S-05 set_boundary (client → server, acked)
export type SetBoundaryPayload = { v: WireVersion; setId: string; toIndex: number; cause: BoundaryCause; /** The provider id of the song really playing at `toIndex` (BE-417). */ trackId?: string };
export type SetBoundaryAck = { ok: true; appliedShifts: number } | AckRefusal;

// S-06 steer_set (client → server, acked)
export type SteerSetPayload = { v: WireVersion; setId: string; dir: SteerDir; reqId: string; msToTrackEnd: number };
/** BE-417, absent from an older server. `fromIndex`: the position the press lands on; `changed: false`: the songs are, for now, the same. */
export type SteerTailFields = { rev?: number; fromIndex?: number; changed?: boolean };
export type SteerSetAck = ({ ok: true; appliesFrom: AppliesFrom; shift: -1 | 1 } & SteerTailFields & Dup) | AckRefusal<'STEER_LIMIT'>;

// S-20 set_tail (server → client): the songs from `fromIndex` to the end of the set; a missed `rev` does no harm.
export type TailTrack = { id: string | null; uri: string; title: string | null; artist: string | null; art: string | null };
export type SetTail = { rev: number; fromIndex: number; tracks: TailTrack[] };
export type SetTailEvent = { v: WireVersion; setId: string } & SetTail;

// S-07 set_end (client → server, acked)
/** `at`: when the set ended, on an end that is sent late (MB-707). */
export type SetEndPayload = { v: WireVersion; setId: string; reason: SetEndReasonPhone; at?: IsoTime };
export type SetEndAck = ({ ok: true; momentId: string; fitAsk: boolean } & Dup) | AckRefusal;

// S-08 set_ended (server → client)
export type SetEndedEvent = { v: WireVersion; setId: string; reason: SetEndReasonServer };

// S-09 offer_candidate (server → client)
export type OfferCandidateEvent = { v: WireVersion; setId: string; offerId: string; kind: OfferKind; dir: OfferDir; isLast: boolean };

// S-10 offer_shown (client → server, acked): the card surface only; notif and lock go over H-20.
export type OfferShownPayload = { v: WireVersion; setId: string; offerId: string; surface: 'card' };
export type OfferShownAck = { ok: true; counted: true; isLast: boolean; duplicate: boolean } | AckRefusal<'OFFER_EXPIRED' | 'OFFER_UNKNOWN' | 'FEATURE_OFF'>;

// S-11 offer_answer (client → server, acked): JS answers from the card; the other surfaces answer over H-21.
export type OfferAnswerPayload = { v: WireVersion; setId: string; offerId: string; accept: boolean; surface: 'card'; idemKey: string; msToTrackEnd?: number };
/**
 * On an accept only. `applied: false`: the set did not take the change (the line's limit, no song can answer it, or the set
 * ended). `changed` (BE-869): the change was taken, and the songs that follow are other songs, or for now the same. Absent
 * when not known: claim nothing about the songs.
 */
export type NotApplied = { applied?: false; changed?: boolean };
export type OfferAnswerAck =
  | ({ ok: true; accept: boolean; appliesFrom: AppliesFrom | null; duplicate: boolean } & NotApplied)
  | AckRefusal<'OFFER_EXPIRED' | 'OFFER_UNKNOWN' | 'CONSENT_WITHDRAWN' | 'FEATURE_OFF'>;

// S-12 offer_withdrawn (server → client)
export type OfferWithdrawnReason = 'boundary' | 'source_lost' | 'steer' | 'consent' | 'set_ended' | 'gate';
export type OfferWithdrawnEvent = { v: WireVersion; setId: string; offerId: string; reason: OfferWithdrawnReason };

// S-13 offer_answered (server → client)
export type OfferAnsweredEvent = { v: WireVersion; setId: string; offerId: string; accept: boolean; appliesFrom: AppliesFrom | null } & NotApplied;

// S-14 biometric_push (client → server) — unversioned, as today.
export type BiometricPushPayload = { source: HrSource; raw: { bpm: number; sampleAt: IsoTime; settled: boolean } };

// S-15 body_state (server → client). `source` and `sampleAt` are null together with `bodyState` when there is no
// fresh sample or no grant.
export type BodyStateEvent = { v: WireVersion; bodyState: BodyState | null; estimate: true; source: HrSource | null; sampleAt: IsoTime | null };

// S-16 consent_withdrawn (server → client)
/** `grantId` and `at` are null when the withdrawal reached the server's channel without them (offerEngine.js onConsentMessage). */
export type ConsentWithdrawnEvent = { v: WireVersion; grantId: string | null; at: IsoTime | null };

// S-17 auth_revoked (server → client), then the server disconnects the socket.
export type AuthRevokedReason = 'other_phone' | 'signed_out_everywhere' | 'password_reset' | 'email_changed' | 'account_deleted';
export type AuthRevokedEvent = { v: WireVersion; reason: AuthRevokedReason };

// S-18 wire_error (server → client) for the one un-acked event, when it was refused.
export type WireErrorEvent = { v: WireVersion; event: 'set_playback'; code: 'BAD_PAYLOAD' | 'UNSUPPORTED_VERSION' | 'SET_NOT_FOUND' | 'SET_NOT_PLAYING' | 'RATE_LIMITED' | 'SERVER_ERROR' };

// S-19 body_match (client → server, acked) and body_matched (server → client). Typed only: no screen of the design uses it.
export type BodyMatchPayload = { v: WireVersion; setId: string; surface: OfferSurface; idemKey: string; msToTrackEnd?: number };
export type BodyMatchResult = { applied: boolean; dir: SteerDir | null; bodyState: BodyState; appliesFrom: AppliesFrom | null; duplicate: boolean };
export type BodyMatchRefusal = 'FEATURE_OFF' | 'CONSENT_WITHDRAWN' | 'NOT_PLAYING' | 'NO_LIVE_SOURCE';
export type BodyMatchAck = ({ ok: true } & BodyMatchResult) | AckRefusal<BodyMatchRefusal>;
export type BodyMatchedEvent = { v: WireVersion; setId: string; dir: SteerDir; appliesFrom: AppliesFrom };

/** Server-initiated v3 events, by name. */
export type ServerToClientV3 = {
  set_tail: SetTailEvent;
  set_ended: SetEndedEvent;
  offer_candidate: OfferCandidateEvent;
  offer_withdrawn: OfferWithdrawnEvent;
  offer_answered: OfferAnsweredEvent;
  body_state: BodyStateEvent;
  consent_withdrawn: ConsentWithdrawnEvent;
  auth_revoked: AuthRevokedEvent;
  wire_error: WireErrorEvent;
  body_matched: BodyMatchedEvent;
};

/** Client-sent v3 events, by name: the payload and, for an acked event, the ack. */
export type ClientToServerV3 = {
  set_start: SetStartPayload;
  set_playing: SetPlayingPayload;
  set_playback: SetPlaybackPayload;
  set_boundary: SetBoundaryPayload;
  steer_set: SteerSetPayload;
  set_end: SetEndPayload;
  offer_shown: OfferShownPayload;
  offer_answer: OfferAnswerPayload;
  body_match: BodyMatchPayload;
  biometric_push: BiometricPushPayload;
};
export type ClientAcksV3 = {
  set_start: SetStartAck;
  set_playing: SetPlayingAck;
  set_boundary: SetBoundaryAck;
  steer_set: SteerSetAck;
  set_end: SetEndAck;
  offer_shown: OfferShownAck;
  offer_answer: OfferAnswerAck;
  body_match: BodyMatchAck;
};

// ── HTTP (http.md § Conventions) ────────────────────────────────────────────────────────────────────────────
export type CommonHttpError = 'BAD_REQUEST' | 'UNAUTHENTICATED' | 'SESSION_REVOKED' | 'WRONG_TOKEN_TYPE' | 'NOT_FOUND' | 'CONFLICT' | 'RATE_LIMITED';
/** The error body of a new route; `retryAfterSec` on 429 and 503. */
export type ApiError<C extends string = never> = { code: CommonHttpError | C; retryAfterSec?: number };

// H-01 GET /api/plan/next · H-02 PUT /api/plan/next (If-Match: planVersion)
export type NextPlan = {
  planVersion: number;
  persistent: { setLenMin: SetLenMin; dir: PlanDir; /** Absent from an older server: hide the control and never send the key (A-09). */ variety?: Variety; styles: StyleKey[]; excludeStyles: StyleKey[] };
  oneShot: { styles: StyleKey[] | null; noLearn: boolean };
};
export type PutNextPlanBody = Omit<NextPlan, 'planVersion'>;
export type NextPlanError = 'PLAN_VERSION_CONFLICT' | 'STYLE_OVERLAP' | 'TOO_MANY_STYLES';

// H-03 GET /api/sets/:setId
export type SetShift = { src: 'user' | 'hr'; kind: MomentRowKind; d: -1 | 1 | null; atTrack: number; at: IsoTime; /** MB-763, BE-889: true when the change brought other songs; else absent. */ changed?: boolean };
export type SetState = {
  setId: string;
  status: 'pending' | 'playing' | 'ended';
  plan: PlanSnapshot;
  /** Null when the set is no longer live on the server (setEngine.js getSetView): the position went with it. */
  trackIndex: number | null;
  shifts: SetShift[];
  offers: { shownCount: number; pendingOfferId: string | null };
  /** BE-417: the changed songs of a playing set (S-20); null when none changed, absent from an older server. */
  tail?: SetTail | null;
};

// H-04 POST /api/moments — no journal words, ever.
export type PostMomentBody = { clientId: string; clientAt: IsoTime; taps: Tap[]; contextKey: ContextKey | null; tz?: string };
export type PostMomentResponse = { momentId: string };

// H-05 GET /api/moments · H-06 GET /api/moments/:momentId
export type MomentKind = 'set' | 'note';
export type MomentAnswers = { fit: Fit | null; reasons: Reason[]; howNow: Tap | null };
export type MomentSummary = {
  momentId: string;
  kind: MomentKind;
  createdAt: IsoTime;
  endedAt: IsoTime | null;
  taps: Tap[];
  contextKey: ContextKey | null;
  plan: { setLenMin: SetLenMin; dir: PlanDir; styles: StyleKey[] } | null;
  answers: MomentAnswers;
  /** The IANA zone the moment was made in; null when unknown. Absent (like the two below) from an older server. */
  tz?: string | null;
  /** The device its heart rate came from; null with none, after 30 days, or without a current health grant. */
  hrSource?: HrSource | null;
  /** `hrSource !== null`: the archive's "taps and heart rate". */
  hrUsed?: boolean;
};
export type MomentsPage = { items: MomentSummary[]; next: IsoTime | null };
/** A D-03 row as the trail shows it. `src:'hr'` rows appear only while they exist. */
export type MomentRowView = { src: 'user' | 'hr'; kind: MomentRowKind; d: -1 | 1 | null; bodyState: BodyState | null; at: IsoTime; atTrack: number; /** MB-763: as SetShift.changed. */ changed?: boolean };
export type MomentDetail = Omit<MomentSummary, 'plan'> & {
  plan: PlanSnapshot | null;
  trail: MomentRowView[];
  /** Spotify track IDs only (BE-571): the app fetches each title and artist from Spotify by ID (MB-487). */
  tracks: Array<{ id: string }> | null;
  tracksExpired: boolean;
};

// H-12 GET /api/moments/:momentId/tracks?offset=&limit= (BE-722): what played, with titles. The server keeps ids only and asks
// Spotify when someone looks; nothing is stored on either side beyond the open sheet. `title: null` is a track Spotify no
// longer has (or one it did not answer for, see `complete`). `art` is an https://i.scdn.co URL or null.
export type MomentTrackTitle = { id: string; title: string | null; artists: string[]; uri: string | null; art: string | null };
export type MomentTracksPage = {
  tracks: MomentTrackTitle[];
  total: number;
  offset: number;
  /** The offset of the next page, or null on the last. */
  next: number | null;
  /** False when some track went unasked or unanswered (a 429, a 5xx, a 403 after some answers). */
  complete: boolean;
  retryAfterSec: number | null;
  tracksExpired: boolean;
};
/** The closed codes of a refusal: the screens render from these alone. */
export type MomentTracksFailure = 'SPOTIFY_NOT_CONNECTED' | 'RECONNECT_REQUIRED' | 'SPOTIFY_REFUSED' | 'SPOTIFY_BUSY' | 'SPOTIFY_UNAVAILABLE' | 'NOT_FOUND' | 'RATE_LIMITED';

// H-07 PUT /api/moments/:momentId/answers (+ Idempotency-Key)
export type PutAnswersBody = { fit: Fit; reasons: Reason[]; howNow: Tap | null; mode: 'asked' | 'volunteered' };
export type PutAnswersResponse = { momentId: string; answers: MomentAnswers & { mode: PutAnswersBody['mode'] } };
export type PutAnswersError = 'NO_LEARN_SET';

// H-13 POST /api/moments/:momentId/report (BE-843) → 201 {} first, 200 {} for a repeat. The sentence by its key, never its text.
export type SentenceKey = 'rcpt.head.auto' | 'rcpt.head.autoNone' | 'rcpt.head.bleWarm' | 'rcpt.head.stay' | 'rcpt.head.down' | 'rcpt.head.up';
export type ReportReason = 'offensive' | 'untrue' | 'other';
export type SentenceReportBody = { sentenceKey: SentenceKey; reason: ReportReason; lang: 'he' | 'en' };

// H-08 DELETE /api/moments/:momentId?forget=true|false → 204 (also when not found)
export type DeleteMomentQuery = { forget?: boolean };

// H-09 GET /api/learned · H-10 DELETE /api/learned/facets/:facetKey → 204 · H-11 POST /api/learned/reset → 204
// BE-583 (owner D, 2026-12-22): fromHeart says a heart-rate learning row informs the facet; the screen then shows the
// held note `learned.fromHeart.note` (owner (c) words it).
export type LearnedFacet = { facetKey: string; copyKey: string; fromMoments: number; fromAnswers: number; fromHeart: boolean };
export type Learned = { facets: LearnedFacet[]; resetAt: IsoTime | null };
export type ResetLearnedBody = Record<string, never>;

// H-20 POST /api/sets/:setId/offers/:offerId/shown (offer or access token)
export type OfferShownHttpBody = { surface: 'notif' | 'lock' };
export type OfferShownHttpResponse = { counted: true; isLast: boolean; duplicate: boolean };
// H-21 POST /api/sets/:setId/offers/:offerId/answer (offer or access token)
export type OfferAnswerHttpBody = { accept: boolean; surface: OfferSurface; idemKey: string; msToTrackEnd?: number };
export type OfferAnswerHttpResponse = { accept: boolean; appliesFrom: AppliesFrom | null; duplicate: boolean } & NotApplied;
export type OfferHttpError = 'OFFER_EXPIRED' | 'OFFER_UNKNOWN' | 'CONSENT_WITHDRAWN' | 'SET_NOT_FOUND' | 'SET_NOT_PLAYING' | 'FEATURE_OFF';
// H-27 POST /api/sets/:setId/body-match (offer or access token): S-19 over HTTP
export type BodyMatchHttpBody = Omit<BodyMatchPayload, 'v' | 'setId'>;
export type BodyMatchHttpResponse = BodyMatchResult;
export type BodyMatchHttpError = OfferHttpError | 'NOT_PLAYING' | 'NO_LIVE_SOURCE';

// H-22 GET /api/features
export type Features = { hrOffers: boolean };

// H-23 POST /api/consent (CHANGED, additive) · H-24 GET /api/consent/status (CHANGED, additive)
export type ConsentGrantV3Fields = { grantId: string };
/** `staleVersion`: a consent is held, given under an older wording; the server does not count it, so `grantId` is null. */
export type ConsentRecordState = 'none' | 'granted' | 'withdrawn';
/** `record`: the latest consent record, whatever its version; left out by a server that does not send it yet (MB-799). */
export type ConsentStatusV3Fields = { grantId: string | null; staleVersion?: boolean; record?: ConsentRecordState };

// H-25 POST /api/consent/withdraw (access or erase token; + Idempotency-Key)
export type WithdrawConsentBody = { purpose: 'health_biometric_processing'; grantId: string; clientAt: IsoTime; deviceId: string };
export type WithdrawConsentResponse = { status: 'withdrawn'; grantId: string; newerGrantKept: boolean; erasure: 'done' | 'pending' };

// H-26 GET /api/pulse/state (CHANGED): the body block. Garmin Connect appears only as a resting-HR source.
export type PulseStateV3 = {
  body: { bodyState: BodyState | null; estimate: true; source: HrSource | null; sampleAt: IsoTime | null };
  restingHr: { bpm: number; source: 'garmin_connect' | 'health_connect'; at: IsoTime | null } | null;
  /** The person's own resting baseline; null until there are readings on 5 days. `compare` is null with no fresh sample. */
  baseline?: { bpm: number; days: number; compare: BaselineCompare | null } | null;
};
