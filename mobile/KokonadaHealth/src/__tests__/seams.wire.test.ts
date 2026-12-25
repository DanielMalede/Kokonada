// Seam SM-7 — src/net/wire.ts (S- and H-01…H-26) and src/auth/wire.ts (H-30…H-53): TypeScript types only.
// The runtime checks prove both modules emit nothing; the typed fixtures and @ts-expect-error lines are the
// contract checks, and tsc --noEmit enforces them. backend/tests/seams.wireParity.test.js holds the
// vocabularies in step with backend/app/contracts/wire.js.

import type {
  SetStartPayload, SetStartAck, PlanSnapshot, SetPlayingAck, SteerSetPayload, SteerSetAck, SetEndPayload,
  SetEndedEvent, OfferCandidateEvent, OfferShownPayload, OfferAnswerPayload, OfferAnswerAck, OfferWithdrawnEvent,
  BiometricPushPayload, BodyStateEvent, AuthRevokedEvent, WireErrorEvent, SocketAuth, NextPlan, PutNextPlanBody,
  SetState, MomentSummary, MomentDetail, MomentRowView, PutAnswersBody, Learned, Features, WithdrawConsentBody,
  WithdrawConsentResponse, PulseStateV3, ServerToClientV3, ClientToServerV3, ClientAcksV3, ApiError, NextPlanError, ConsentWithdrawnEvent,
} from '../net/wire';
import type {
  Installation, Session, SignupBody, VerifyBody, LoginBody, StepUpAction, StepUpCodeBody, DeleteAccountBody,
  DeletionStatus, AuthErrorCode, RevokeOthersBody, EraseTokenResponse,
} from '../auth/wire';

describe('SM-7 wire modules are types only', () => {
  it('src/net/wire.ts exports no runtime value', () => {
    expect(Object.keys(require('../net/wire'))).toEqual([]);
  });

  it('src/auth/wire.ts exports no runtime value', () => {
    expect(Object.keys(require('../auth/wire'))).toEqual([]);
  });
});

describe('SM-7 the contract shapes type-check (tsc)', () => {
  it('socket payloads', () => {
    const plan: PlanSnapshot = {
      v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.42, end: 0.42, shape: 'auto' },
      styles: ['jazz'], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he',
    };
    const start: SetStartPayload = { v: 3, reqId: 17, from: { kind: 'next', planVersion: 12 }, taps: [{ x: 0.4, y: -0.3 }], contextKey: 'walking', lang: 'he' };
    const repeat: SetStartPayload = { v: 3, reqId: 18, from: { kind: 'repeat', momentId: 'm' }, contextKey: null, lang: 'en' };
    const ok: SetStartAck = { ok: true, setId: 's' };
    const refused: SetStartAck = { ok: false, code: 'PLAN_VERSION_CONFLICT' };
    const common: SetStartAck = { ok: false, code: 'UNSUPPORTED_VERSION' };
    const playing: SetPlayingAck = { ok: true, momentId: 'm', planVersion: 13, consumed: { styles: true, noLearn: true }, offerToken: null, offerTokenExp: null };
    const steer: SteerSetPayload = { v: 3, setId: 's', dir: 'softer', reqId: 'uuid', msToTrackEnd: 41000 };
    const steerAck: SteerSetAck = { ok: true, appliesFrom: 'after_next', shift: -1 };
    const end: SetEndPayload = { v: 3, setId: 's', reason: 'pause_timeout' };
    const ended: SetEndedEvent = { v: 3, setId: 's', reason: 'other_phone' };
    const cand: OfferCandidateEvent = { v: 3, setId: 's', offerId: 'o', kind: 'start', dir: 'slower_rise', isLast: false };
    const shown: OfferShownPayload = { v: 3, setId: 's', offerId: 'o', surface: 'card' };
    const answer: OfferAnswerPayload = { v: 3, setId: 's', offerId: 'o', accept: true, surface: 'card', idemKey: 'k' };
    const answerAck: OfferAnswerAck = { ok: true, accept: false, appliesFrom: null, duplicate: true };
    const withdrawn: OfferWithdrawnEvent = { v: 3, setId: 's', offerId: 'o', reason: 'steer' };
    const push: BiometricPushPayload = { source: 'ble_strap', raw: { bpm: 72, sampleAt: 't', settled: true } };
    const body: BodyStateEvent = { v: 3, bodyState: null, estimate: true, source: null, sampleAt: null };
    const revoked: AuthRevokedEvent = { v: 3, reason: 'password_reset' };
    const wireErr: WireErrorEvent = { v: 3, event: 'set_playback', code: 'SET_NOT_PLAYING' };
    const auth: SocketAuth = { token: 't', wire: 3 };
    const s2c: ServerToClientV3['offer_candidate'] = cand;
    const c2s: ClientToServerV3['set_end'] = end;
    expect([plan, start, repeat, ok, refused, common, playing, steer, steerAck, end, ended, cand, shown, answer, answerAck,
      withdrawn, push, body, revoked, wireErr, auth, s2c, c2s]).toHaveLength(23);

    // @ts-expect-error a next-plan start needs its taps
    const noTaps: SetStartPayload = { v: 3, reqId: 1, from: { kind: 'next', planVersion: 1 }, contextKey: null, lang: 'he' };
    // @ts-expect-error no textPrompt, ever (DEC-215)
    const prompt: SetStartPayload = { ...start, textPrompt: 'x' };
    // @ts-expect-error 'winding down' left the closed list (OPEN-25)
    const winding: SetStartPayload = { ...start, contextKey: 'winding down' };
    // @ts-expect-error a phone ends a set only for its own reasons
    const phoneEnd: SetEndPayload = { v: 3, setId: 's', reason: 'other_phone' };
    // @ts-expect-error only wire v3 payloads
    const v2: SteerSetPayload = { ...steer, v: 2 };
    // @ts-expect-error setLenMin is closed
    const len: PlanSnapshot = { ...plan, setLenMin: 30 };
    // @ts-expect-error an ack code outside the closed list
    const badCode: SetStartAck = { ok: false, code: 'Something broke' };
    expect([noTaps, prompt, winding, phoneEnd, v2, len, badCode]).toHaveLength(7);
  });

  it('S-19 body_match, and the refusals the server sends', () => {
    const ask: ClientToServerV3['body_match'] = { v: 3, setId: 's', surface: 'lock', idemKey: 'k' };
    const did: ClientAcksV3['body_match'] = { ok: true, applied: true, dir: 'softer', bodyState: 'brisk', appliesFrom: 'next', duplicate: false };
    const no: ClientAcksV3['body_match'] = { ok: false, code: 'NO_LIVE_SOURCE' };
    const ev: ServerToClientV3['body_matched'] = { v: 3, setId: 's', dir: 'livelier', appliesFrom: 'after_next' };
    const gone: SetStartAck = { ok: false, code: 'NOT_FOUND' };
    const offers: [ClientAcksV3['offer_shown'], ClientAcksV3['offer_answer']] = [{ ok: false, code: 'FEATURE_OFF' }, { ok: false, code: 'OFFER_UNKNOWN' }];
    // @ts-expect-error the server never matches towards a slower rise
    const slow: ServerToClientV3['body_matched'] = { ...ev, dir: 'slower_rise' };
    // @ts-expect-error every other event has an ack
    const acked: WireErrorEvent = { v: 3, event: 'steer_set', code: 'BAD_PAYLOAD' };
    expect([ask, did, no, ev, gone, slow, acked, ...offers]).toHaveLength(9);
  });

  it('HTTP H-01…H-26', () => {
    const next: NextPlan = { planVersion: 12, persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } };
    const put: PutNextPlanBody = { persistent: next.persistent, oneShot: next.oneShot };
    const conflict: ApiError<NextPlanError> = { code: 'PLAN_VERSION_CONFLICT' };
    const set: SetState = { setId: 's', status: 'playing', plan: { v: 1, setLenMin: 20, dir: 'up', line: { start: 0, end: 1, shape: 'ease_up' }, styles: [], excludeStyles: [], noLearn: true, fitAskDrawn: false, lang: 'he' }, trackIndex: 3, shifts: [{ src: 'user', kind: 'steer', d: -1, atTrack: 2, at: 't' }], offers: { shownCount: 1, pendingOfferId: null } };
    // The server's nulls: a set no longer live has no position (H-03), a withdrawal may name no grant (S-16).
    const over: SetState = { ...set, status: 'ended', trackIndex: null };
    const withdrawn: ConsentWithdrawnEvent = { v: 3, grantId: null, at: null };
    expect([over.trackIndex, withdrawn.grantId, withdrawn.at]).toEqual([null, null, null]);
    const summary: MomentSummary = { momentId: 'm', kind: 'note', createdAt: 't', endedAt: null, taps: [{ x: 0, y: 0 }], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null } };
    const withHeart: MomentSummary = { ...summary, tz: 'Asia/Jerusalem', hrSource: 'ble_strap', hrUsed: true };
    // @ts-expect-error Garmin Connect is never the source of a set's heart rate (DEC-211)
    const garmin: MomentSummary = { ...summary, hrSource: 'garmin_connect' };
    const settledRow: MomentRowView = { src: 'hr', kind: 'strap_settled', d: null, bodyState: null, at: 't', atTrack: 0 };
    const baseline: NonNullable<PulseStateV3['baseline']> = { bpm: 58, days: 9, compare: 'slightly_above' };
    expect([withHeart, garmin, settledRow, baseline]).toHaveLength(4);
    const detail: MomentDetail = { ...summary, plan: null, trail: [], tracks: null, tracksExpired: true };
    const answers: PutAnswersBody = { fit: 'partial', reasons: ['too_soft'], howNow: { x: 0.2, y: 0.1 }, mode: 'asked' };
    // BE-583 (owner D, 2026-12-22): a facet a heart-rate row informs says so.
    const learned: Learned = { facets: [{ facetKey: 'ctx.walking.tempo', copyKey: 'learned.ctx.walking.tempo.steadier', fromMoments: 4, fromAnswers: 0, fromHeart: true }], resetAt: null };
    // @ts-expect-error fromHeart is required on every facet
    const noHeartFlag: Learned = { facets: [{ facetKey: 'ctx.walking.tempo', copyKey: 'learned.ctx.walking.tempo.steadier', fromMoments: 4, fromAnswers: 0 }], resetAt: null };
    expect(noHeartFlag.facets).toHaveLength(1);
    const features: Features = { hrOffers: false };
    const wd: WithdrawConsentBody = { purpose: 'health_biometric_processing', grantId: 'g', clientAt: 't', deviceId: 'd' };
    const wdRes: WithdrawConsentResponse = { status: 'withdrawn', grantId: 'g', newerGrantKept: false, erasure: 'pending' };
    const pulse: PulseStateV3 = { body: { bodyState: 'steady', estimate: true, source: 'health_connect', sampleAt: 't' }, restingHr: { bpm: 58, source: 'garmin_connect', at: 't' } };
    expect([next, put, conflict, set, summary, detail, answers, learned, features, wd, wdRes, pulse]).toHaveLength(12);

    // @ts-expect-error not_style is a reason, too_slow is not
    const badReason: PutAnswersBody = { ...answers, reasons: ['too_slow'] };
    // @ts-expect-error Garmin Connect is never a live body source (DEC-211)
    const garminBody: PulseStateV3 = { ...pulse, body: { ...pulse.body, source: 'garmin_connect' } };
    // BE-571 (owner ruling 2026-12-22): a moment keeps Spotify track IDs only; the app fetches title and artist by ID.
    const ids: MomentDetail = { ...detail, tracks: [{ id: 'spotify:track:1' }], tracksExpired: false };
    // @ts-expect-error H-06 serves no title or artist
    const titled: MomentDetail = { ...detail, tracks: [{ id: 'spotify:track:1', title: 'T', artist: 'A' }], tracksExpired: false };
    expect([badReason, garminBody, ids, titled]).toHaveLength(4);
  });

  it('HTTP H-30…H-53', () => {
    const inst: Installation = { installationId: 'i', model: 'Pixel', nonce: 'n', sig: 's' };
    const session: Session = { token: 'a', refreshToken: 'r', eraseToken: 'e', user: { id: 'u', displayName: 'D', email: 'e@x' } };
    const signup: SignupBody = { email: 'e@x', password: 'p', lang: 'he' };
    const verify: VerifyBody = { email: 'e@x', code: '123456', password: 'p', purpose: 'signup', installation: inst };
    const login: LoginBody = { email: 'e@x', password: 'p', installation: { ...inst, publicKey: 'k' } };
    const action: StepUpAction = 'google_unlink';
    const stepUp: StepUpCodeBody = { action };
    const del: DeleteAccountBody = { clientAt: 't' };
    const status: DeletionStatus = { state: 'done' };
    const code: AuthErrorCode = 'CODE_STALE';
    const revokeOthers: RevokeOthersBody = { reason: 'not_me', installation: inst };
    const erase: EraseTokenResponse = { eraseToken: 'e', expiresAt: 't' };
    expect([inst, session, signup, verify, login, stepUp, del, status, code, revokeOthers, erase]).toHaveLength(11);

    // @ts-expect-error Apple sign-in is removed (H-52)
    const apple: StepUpAction = 'apple_link';
    // @ts-expect-error a deletion status says nothing else
    const leaky: DeletionStatus = { state: 'done', email: 'e@x' };
    expect([apple, leaky]).toHaveLength(2);
  });
});
