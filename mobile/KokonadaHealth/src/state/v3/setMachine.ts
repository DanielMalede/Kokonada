// The set's state on the phone (DEC-209, A-05): a pure reducer over the server's answers. The phone keeps no
// plan of its own: `plan` is the frozen snapshot S-02 sent for this set, and edits to the next set live in the
// server's NextPlan (planDraft.ts), never here. One-shot choices are consumed by the server on set_playing.
// Prototype source: STARTSET / RESETSET / TB / PURGEHR / A.steer / A.offerok / A.offerno (prototype.html
// L1294-L1365); the server owns the counts (S-09…S-13), this reducer mirrors what it said.
import type {
  AppliesFrom, Fit, OfferDir, OfferKind, OfferWithdrawnReason, PlanSnapshot, Reason, SetEndReasonServer, Tap,
} from '../../net/wire';

export type SetPhase = 'idle' | 'building' | 'failed' | 'ready' | 'playing' | 'ended';
export type BuildFailure = 'offline' | 'busy' | 'server' | 'timeout' | 'no_provider' | 'provider_down' | 'plan_conflict' | 'already_playing';
export type SetSource = { kind: 'next' } | { kind: 'repeat'; momentId: string };
export type Shift = { d: -1 | 1; src: 'user' | 'hr'; atTrack: number };
export type TrailKind =
  | 'steer' | 'offer_accepted' | 'offer_declined' | 'offer_unanswered'
  | 'start_offer_accepted' | 'start_offer_declined' | 'offer_cap';
export type TrailRow = { kind: TrailKind; src: 'user' | 'hr'; d: -1 | 1 | null; atTrack: number };
/** An accepted offer and what it drew, so a later "not applied" (S-13) can take exactly that back (BE-805). */
export type AcceptedOffer = { offerId: string; row: TrailRow; shift: Shift | null };
export type PendingOffer = { offerId: string; kind: OfferKind; dir: OfferDir; isLast: boolean; shown: boolean };
export type EndState = {
  fitAsk: boolean;
  noLearn: boolean;
  fit: Fit | null;
  volunteered: boolean;
  reasons: Reason[];
  reasonsDone: boolean;
  afterTaps: Tap[] | null;
  /** H-07's outcome for the answers last sent (designer round 2, item 4): null before any was sent; the card claims
   *  "saved" only on ok. */
  saved: 'pending' | 'ok' | 'failed' | null;
};

export type SetState = {
  phase: SetPhase;
  reqId: number | null;
  source: SetSource | null;
  buildCode: string | null;
  failure: BuildFailure | null;
  setId: string | null;
  plan: Readonly<PlanSnapshot> | null;
  momentId: string | null;
  /** When the set began (ISO), as the server was told; kept after the end. */
  startedAt: string | null;
  trackIndex: number;
  steer: { waiting: -1 | 1 | null; now: -1 | 0 | 1 };
  /** The place in the set where the waiting press lands (S-06 `fromIndex`); null when none waits. */
  steerAt: number | null;
  shifts: Shift[];
  trail: TrailRow[];
  offer: PendingOffer | null;
  offersShown: number;
  accepted: AcceptedOffer[];
  blockedDirs: OfferDir[];
  end: EndState | null;
  endedBy: SetEndReasonServer | null;
};

export type SetEvent =
  | { type: 'build_requested'; reqId: number; source: SetSource }
  | { type: 'build_progress'; reqId: number; code: string }
  /** The build in progress goes on under a new request (`was`: the one it had). */
  | { type: 'build_again'; was: number; reqId: number }
  | { type: 'build_failed'; reqId: number; failure: BuildFailure }
  | { type: 'ready'; reqId: number; setId: string; plan: PlanSnapshot }
  | { type: 'playing_ack'; setId: string; momentId: string; startedAt?: string }
  /** RA-1: the set was ready but the player could not start it (Spotify did not play). */
  | { type: 'play_failed'; setId: string; failure?: BuildFailure }
  | { type: 'boundary'; toIndex: number }
  /** `fromIndex` and `changed`: absent from an older server. `changed: false`: the songs are, for now, the same. */
  | { type: 'steer_applied'; dir: -1 | 1; appliesFrom: AppliesFrom; fromIndex?: number; changed?: boolean }
  | { type: 'offer_candidate'; offer: Omit<PendingOffer, 'shown'> }
  | { type: 'offer_shown'; offerId: string; isLast: boolean }
  /** `applied: false` (S-11, S-13, H-21): accepted, and the set did not take the change. */
  /** `changed` (S-11, S-13, H-21; BE-869): the accepted change brought other songs. Only `true` draws the change on the line; false or absent claims nothing of the songs. */
  | { type: 'offer_answered'; offerId: string; accept: boolean; applied?: boolean; changed?: boolean }
  | { type: 'offer_withdrawn'; offerId: string; reason: OfferWithdrawnReason }
  /** RA-19: the phone's own clearing of an offer the server refused (OFFER_EXPIRED); not one of S-12's reasons. */
  | { type: 'offer_cleared'; offerId: string }
  | { type: 'consent_withdrawn' }
  | { type: 'ended'; fitAsk: boolean }
  | { type: 'ended_by_server'; reason: SetEndReasonServer }
  /** RA-A1: the end's own answer came late (its first send was lost): the question it carries is asked now. */
  | { type: 'fit_due'; setId: string }
  | { type: 'fit_volunteer' }
  | { type: 'fit'; fit: Fit; volunteered: boolean }
  | { type: 'reason_toggle'; reason: Reason }
  | { type: 'reasons_done' }
  | { type: 'reasons_skip' }
  | { type: 'after_saved'; taps: Tap[] }
  | { type: 'answers_sending' }
  | { type: 'answers_result'; ok: boolean }
  | { type: 'reset' };

/** The per-set fields RESETSET zeroes (prototype L1362). */
const perSet = () => ({
  startedAt: null as string | null,
  trackIndex: 0,
  steer: { waiting: null, now: 0 } as SetState['steer'],
  steerAt: null as number | null,
  shifts: [] as Shift[],
  trail: [] as TrailRow[],
  offer: null,
  offersShown: 0,
  accepted: [] as AcceptedOffer[],
  blockedDirs: [] as OfferDir[],
  end: null,
  endedBy: null,
});

export function initialSetState(): SetState {
  return { phase: 'idle', reqId: null, source: null, buildCode: null, failure: null, setId: null, plan: null, momentId: null, ...perSet() };
}

/** "לעלות לאט יותר" declined also blocks "softer" (spec r18; prototype A.offerno). */
const blocksOf = (dir: OfferDir): OfferDir[] => (dir === 'slower_rise' ? ['slower_rise', 'softer'] : [dir]);

export function offerBlocked(s: SetState, dir: OfferDir): boolean {
  return s.blockedDirs.includes(dir);
}

/** Whether this offer, open or accepted, is the start's "rise more slowly" (it moves no line). */
export const isStartOffer = (s: SetState, offerId: string): boolean =>
  s.offer?.offerId === offerId ? s.offer.dir === 'slower_rise' : s.accepted.some((a) => a.offerId === offerId && a.shift === null);

const capRow = (s: SetState, rows: TrailRow[]): TrailRow[] =>
  s.offersShown >= 2 && !rows.some((r) => r.kind === 'offer_cap')
    ? rows.concat({ kind: 'offer_cap', src: 'hr', d: null, atTrack: s.trackIndex })
    : rows;

const addBlock = (have: OfferDir[], dir: OfferDir) => Array.from(new Set(have.concat(blocksOf(dir))));

/** The waiting press lands after the next song, not on it. */
export const landsLater = (s: Pick<SetState, 'steer' | 'steerAt' | 'trackIndex'>): boolean =>
  s.steer.waiting !== null && s.steerAt !== null && s.steerAt > s.trackIndex + 1;

export function setReducer(s: SetState, e: SetEvent): SetState {
  switch (e.type) {
    case 'build_requested':
      if (s.phase === 'playing' || s.phase === 'building') return s;
      return { ...s, phase: 'building', reqId: e.reqId, source: e.source, buildCode: null, failure: null };
    case 'build_again':
      return s.phase === 'building' && e.was === s.reqId ? { ...s, reqId: e.reqId } : s;
    case 'build_progress':
      return s.phase === 'building' && e.reqId === s.reqId ? { ...s, buildCode: e.code } : s;
    case 'build_failed':
      return s.phase === 'building' && e.reqId === s.reqId ? { ...s, phase: 'failed', failure: e.failure } : s;
    case 'ready':
      if (s.phase !== 'building' || e.reqId !== s.reqId) return s;
      return { ...s, ...perSet(), phase: 'ready', setId: e.setId, plan: Object.freeze({ ...e.plan }), momentId: null };
    case 'play_failed':
      return s.phase === 'ready' && e.setId === s.setId ? { ...s, phase: 'failed', failure: e.failure ?? 'no_provider' } : s;
    case 'playing_ack':
      return s.phase === 'ready' && e.setId === s.setId ? { ...s, phase: 'playing', momentId: e.momentId, startedAt: e.startedAt ?? null } : s;
    case 'boundary': {
      if (s.phase !== 'playing') return s;
      // A press lands where the server said, which can be one song later than the next, or later still after "previous".
      const early = s.steerAt !== null && e.toIndex < s.steerAt;
      let next: SetState = {
        ...s, trackIndex: e.toIndex,
        steer: early ? { waiting: s.steer.waiting, now: 0 } : { waiting: null, now: s.steer.waiting ?? 0 }, steerAt: early ? s.steerAt : null,
      };
      if (s.offer) {
        if (s.offer.shown) {
          const rows = s.trail.concat({ kind: 'offer_unanswered', src: 'hr', d: null, atTrack: s.trackIndex });
          next = { ...next, offer: null, blockedDirs: addBlock(s.blockedDirs, s.offer.dir), trail: capRow(s, rows) };
        } else {
          next = { ...next, offer: null };
        }
      }
      return next;
    }
    case 'steer_applied': {
      if (s.phase !== 'playing') return s;
      let shifts = s.shifts;
      let trail = s.trail;
      if (s.steer.waiting !== null) {
        const j = shifts.map((x) => x.src).lastIndexOf('user');
        if (j >= 0) shifts = shifts.filter((_, i) => i !== j);
        const k = trail.map((r) => r.kind).lastIndexOf('steer');
        if (k >= 0) trail = trail.filter((_, i) => i !== k);
      }
      // The press is kept by the server, and nothing sounds different for it yet: nothing is claimed. The one it replaced is gone.
      if (e.changed === false) return { ...s, shifts, trail, steer: { waiting: null, now: s.steer.now }, steerAt: null, offer: null };
      // The song that plays never changes, so a press lands after it even when its answer came late.
      const at = Math.max(e.fromIndex ?? s.trackIndex + (e.appliesFrom === 'after_next' ? 2 : 1), s.trackIndex + 1);
      return {
        ...s,
        steerAt: at,
        shifts: shifts.concat({ d: e.dir, src: 'user', atTrack: s.trackIndex }),
        trail: trail.concat({ kind: 'steer', src: 'user', d: e.dir, atTrack: s.trackIndex }),
        steer: { waiting: e.dir, now: s.steer.now },
        // A steer withdraws a shown offer (counted, not blocked) and drops an unshown one (OPEN-28, S-06).
        offer: null,
      };
    }
    case 'offer_candidate':
      if (s.phase !== 'playing' || s.offer || s.steer.waiting !== null || offerBlocked(s, e.offer.dir)) return s;
      return { ...s, offer: { ...e.offer, shown: false } };
    case 'offer_shown':
      if (!s.offer || s.offer.offerId !== e.offerId) return s;
      if (s.offer.shown) return s;
      return { ...s, offer: { ...s.offer, shown: true, isLast: e.isLast }, offersShown: s.offersShown + 1 };
    case 'offer_answered': {
      const notApplied = e.accept && e.applied === false;
      if (!s.offer || s.offer.offerId !== e.offerId) {
        const was = notApplied ? s.accepted.find((a) => a.offerId === e.offerId) : undefined;
        if (!was) return s;
        return { ...s, accepted: s.accepted.filter((a) => a !== was), trail: s.trail.filter((r) => r !== was.row), shifts: s.shifts.filter((x) => x !== was.shift) };
      }
      const o = s.offer;
      const offersShown = o.shown ? s.offersShown : s.offersShown + 1; // an answer implies it was shown (S-11)
      const base = { ...s, offer: null, offersShown };
      if (notApplied) return { ...base, trail: capRow(base, s.trail) };
      const start = o.dir === 'slower_rise';
      const kind: TrailKind = e.accept ? (start ? 'start_offer_accepted' : 'offer_accepted') : (start ? 'start_offer_declined' : 'offer_declined');
      const d: -1 | 1 | null = start ? null : o.dir === 'softer' ? -1 : 1;
      const row: TrailRow = { kind, src: 'hr', d, atTrack: s.trackIndex };
      const rows = s.trail.concat(row);
      const trail = capRow(base, rows);
      if (e.accept) {
        const shift: Shift | null = d === null ? null : { d, src: 'hr', atTrack: s.trackIndex };
        return { ...base, shifts: shift && e.changed === true ? s.shifts.concat(shift) : s.shifts, trail, accepted: s.accepted.concat({ offerId: o.offerId, row, shift }) };
      }
      return { ...base, trail, blockedDirs: addBlock(s.blockedDirs, o.dir) };
    }
    case 'offer_cleared':
    case 'offer_withdrawn':
      if (!s.offer || s.offer.offerId !== e.offerId) return s;
      return { ...s, offer: null };
    case 'consent_withdrawn':
      return { ...s, offer: null, accepted: [], shifts: s.shifts.filter((x) => x.src === 'user'), trail: s.trail.filter((r) => r.src === 'user') };
    case 'ended': {
      if (s.phase !== 'playing' && s.phase !== 'ready') return s;
      const noLearn = !!s.plan?.noLearn;
      return {
        ...s, phase: 'ended', offer: null,
        end: { fitAsk: e.fitAsk && !noLearn, noLearn, fit: null, volunteered: false, reasons: [], reasonsDone: false, afterTaps: null, saved: null },
      };
    }
    case 'ended_by_server':
      if (s.phase !== 'playing' && s.phase !== 'ready') return s;
      return {
        ...s, phase: 'ended', offer: null, endedBy: e.reason,
        end: { fitAsk: false, noLearn: !!s.plan?.noLearn, fit: null, volunteered: false, reasons: [], reasonsDone: false, afterTaps: null, saved: null },
      };
    case 'fit_due':
      return s.phase === 'ended' && s.setId === e.setId && s.end && !s.end.noLearn && !s.end.fit && !s.endedBy ? { ...s, end: { ...s.end, fitAsk: true } } : s;
    case 'fit_volunteer':
      return s.end && !s.end.noLearn ? { ...s, end: { ...s.end, fitAsk: true, volunteered: true } } : s;
    case 'fit':
      return s.end ? { ...s, end: { ...s.end, fit: e.fit, volunteered: e.volunteered, reasons: [], reasonsDone: e.fit === 'yes' } } : s;
    case 'reason_toggle': {
      if (!s.end) return s;
      const has = s.end.reasons.includes(e.reason);
      return { ...s, end: { ...s.end, reasons: has ? s.end.reasons.filter((r) => r !== e.reason) : s.end.reasons.concat(e.reason) } };
    }
    case 'reasons_done':
      return s.end ? { ...s, end: { ...s.end, reasonsDone: true } } : s;
    case 'reasons_skip':
      return s.end ? { ...s, end: { ...s.end, reasonsDone: true, reasons: [] } } : s;
    case 'after_saved':
      return s.end ? { ...s, end: { ...s.end, afterTaps: e.taps.map((t) => ({ x: t.x, y: t.y })) } } : s;
    case 'answers_sending':
      return s.end ? { ...s, end: { ...s.end, saved: 'pending' } } : s;
    case 'answers_result':
      return s.end ? { ...s, end: { ...s.end, saved: e.ok ? 'ok' : 'failed' } } : s;
    case 'reset':
      return initialSetState();
    default:
      return s;
  }
}
