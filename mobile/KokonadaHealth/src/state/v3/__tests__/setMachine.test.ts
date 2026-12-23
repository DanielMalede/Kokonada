import { initialSetState, setReducer, offerBlocked, type SetState, type SetEvent } from '../setMachine';
import type { PlanSnapshot } from '../../../net/wire';

const PLAN: PlanSnapshot = {
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.4, end: 0.4, shape: 'auto' },
  styles: ['jazz'], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he',
};

const run = (events: SetEvent[], from: SetState = initialSetState()) => events.reduce(setReducer, from);
const playing = (plan: PlanSnapshot = PLAN) => run([
  { type: 'build_requested', reqId: 1, source: { kind: 'next' } },
  { type: 'ready', reqId: 1, setId: 's1', plan },
  { type: 'playing_ack', setId: 's1', momentId: 'm1' },
]);

describe('setMachine — build', () => {
  it('a build moves idle → building → ready → playing and keeps the server plan frozen', () => {
    const s = playing();
    expect(s.phase).toBe('playing');
    expect(s.setId).toBe('s1');
    expect(s.momentId).toBe('m1');
    expect(s.plan).toEqual(PLAN);
    expect(Object.isFrozen(s.plan)).toBe(true);
  });

  it('a playlist_ready for another reqId (a stale build) is ignored', () => {
    const s = run([
      { type: 'build_requested', reqId: 2, source: { kind: 'next' } },
      { type: 'ready', reqId: 1, setId: 'old', plan: PLAN },
    ]);
    expect(s.phase).toBe('building');
    expect(s.setId).toBeNull();
  });

  it('a failure keeps what the retry needs: the same source', () => {
    const s = run([
      { type: 'build_requested', reqId: 3, source: { kind: 'repeat', momentId: 'm0' } },
      { type: 'build_failed', reqId: 3, failure: 'server' },
    ]);
    expect(s.phase).toBe('failed');
    expect(s.failure).toBe('server');
    expect(s.source).toEqual({ kind: 'repeat', momentId: 'm0' });
  });

  it('build progress records the server code only for the current build', () => {
    const s = run([
      { type: 'build_requested', reqId: 4, source: { kind: 'next' } },
      { type: 'build_progress', reqId: 4, code: 'selecting' },
      { type: 'build_progress', reqId: 9, code: 'other' },
    ]);
    expect(s.buildCode).toBe('selecting');
  });

  it('a new set starts clean: no steer, shifts, trail, offers or end answers leak from the last one', () => {
    let s = playing();
    s = run([
      { type: 'steer_applied', dir: -1, appliesFrom: 'next' },
      { type: 'offer_candidate', offer: { offerId: 'o1', kind: 'mid', dir: 'softer', isLast: false } },
      { type: 'offer_shown', offerId: 'o1', isLast: false },
      { type: 'ended', fitAsk: true },
      { type: 'fit', fit: 'no', volunteered: false },
      { type: 'build_requested', reqId: 7, source: { kind: 'next' } },
      { type: 'ready', reqId: 7, setId: 's2', plan: PLAN },
    ], s);
    expect(s.steer).toEqual({ waiting: null, now: 0 });
    expect(s.shifts).toEqual([]);
    expect(s.trail).toEqual([]);
    expect(s.offer).toBeNull();
    expect(s.offersShown).toBe(0);
    expect(s.blockedDirs).toEqual([]);
    expect(s.end).toBeNull();
  });
});

describe('setMachine — steer ("רך יותר / חי יותר")', () => {
  it('a steer waits for the next track, then becomes "now" at the boundary', () => {
    let s = run([{ type: 'steer_applied', dir: -1, appliesFrom: 'next' }], playing());
    expect(s.steer).toEqual({ waiting: -1, now: 0 });
    expect(s.shifts).toEqual([{ d: -1, src: 'user', atTrack: 0 }]);
    expect(s.trail.map((r) => r.kind)).toEqual(['steer']);
    s = setReducer(s, { type: 'boundary', toIndex: 1 });
    expect(s.steer).toEqual({ waiting: null, now: -1 });
    expect(s.trackIndex).toBe(1);
    s = setReducer(s, { type: 'boundary', toIndex: 2 });
    expect(s.steer.now).toBe(0);
  });

  it('the opposite steer before the boundary replaces the waiting one (one row, one line)', () => {
    const s = run([
      { type: 'steer_applied', dir: -1, appliesFrom: 'next' },
      { type: 'steer_applied', dir: 1, appliesFrom: 'next' },
    ], playing());
    expect(s.shifts).toEqual([{ d: 1, src: 'user', atTrack: 0 }]);
    expect(s.trail.filter((r) => r.kind === 'steer').map((r) => r.d)).toEqual([1]);
    expect(s.steer.waiting).toBe(1);
  });

  it('a steer while an offer is shown withdraws it: counted, direction not blocked (OPEN-28)', () => {
    const s = run([
      { type: 'offer_candidate', offer: { offerId: 'o1', kind: 'mid', dir: 'softer', isLast: false } },
      { type: 'offer_shown', offerId: 'o1', isLast: false },
      { type: 'steer_applied', dir: 1, appliesFrom: 'next' },
    ], playing());
    expect(s.offer).toBeNull();
    expect(s.offersShown).toBe(1);
    expect(s.blockedDirs).toEqual([]);
  });

  it('a steer is ignored outside a playing set', () => {
    const s = setReducer(initialSetState(), { type: 'steer_applied', dir: 1, appliesFrom: 'next' });
    expect(s.shifts).toEqual([]);
  });
});

describe('setMachine — heart-rate offers (DEC-210)', () => {
  const cand = (offerId: string, dir: 'softer' | 'livelier' | 'slower_rise', kind: 'mid' | 'start' = 'mid') =>
    ({ type: 'offer_candidate', offer: { offerId, kind, dir, isLast: false } }) as SetEvent;

  it('a candidate is not counted until it is shown; shown twice counts once', () => {
    let s = run([cand('o1', 'softer')], playing());
    expect(s.offersShown).toBe(0);
    s = run([{ type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'offer_shown', offerId: 'o1', isLast: false }], s);
    expect(s.offersShown).toBe(1);
    expect(s.offer?.shown).toBe(true);
  });

  it('an unshown candidate is dropped silently at the boundary (no count, no row, no block)', () => {
    const s = run([cand('o1', 'softer'), { type: 'boundary', toIndex: 1 }], playing());
    expect(s.offer).toBeNull();
    expect(s.offersShown).toBe(0);
    expect(s.trail).toEqual([]);
    expect(s.blockedDirs).toEqual([]);
  });

  it('a shown, unanswered offer expires at the boundary: blocked direction and an "unanswered" row', () => {
    const s = run([cand('o1', 'softer'), { type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'boundary', toIndex: 1 }], playing());
    expect(s.offer).toBeNull();
    expect(s.blockedDirs).toEqual(['softer']);
    expect(s.trail.map((r) => r.kind)).toEqual(['offer_unanswered']);
  });

  it('accepting moves the line like a press (an hr shift) and writes an hr row', () => {
    const s = run([cand('o1', 'livelier'), { type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'offer_answered', offerId: 'o1', accept: true }], playing());
    expect(s.offer).toBeNull();
    expect(s.shifts).toEqual([{ d: 1, src: 'hr', atTrack: 0 }]);
    expect(s.trail.map((r) => [r.kind, r.src])).toEqual([['offer_accepted', 'hr']]);
  });

  it('declining blocks that direction; declining "slower_rise" also blocks "softer" (spec r18)', () => {
    let s = run([cand('o1', 'slower_rise', 'start'), { type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'offer_answered', offerId: 'o1', accept: false }], playing());
    expect(s.blockedDirs.sort()).toEqual(['slower_rise', 'softer']);
    expect(s.trail.map((r) => r.kind)).toEqual(['start_offer_declined']);
    expect(offerBlocked(s, 'softer')).toBe(true);
    s = setReducer(s, cand('o2', 'softer'));
    expect(s.offer).toBeNull();
  });

  it('accepting "slower_rise" adds no line shift, only its row', () => {
    const s = run([cand('o1', 'slower_rise', 'start'), { type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'offer_answered', offerId: 'o1', accept: true }], playing());
    expect(s.shifts).toEqual([]);
    expect(s.trail.map((r) => r.kind)).toEqual(['start_offer_accepted']);
  });

  it('after the second shown offer resolves, a cap row is written once', () => {
    const s = run([
      cand('o1', 'softer'), { type: 'offer_shown', offerId: 'o1', isLast: false }, { type: 'offer_answered', offerId: 'o1', accept: false },
      cand('o2', 'livelier'), { type: 'offer_shown', offerId: 'o2', isLast: true }, { type: 'offer_answered', offerId: 'o2', accept: false },
    ], playing());
    expect(s.offersShown).toBe(2);
    expect(s.trail.map((r) => r.kind)).toEqual(['offer_declined', 'offer_declined', 'offer_cap']);
  });

  it('an answer or withdrawal for another offer id changes nothing', () => {
    const s0 = run([cand('o1', 'softer'), { type: 'offer_shown', offerId: 'o1', isLast: false }], playing());
    expect(setReducer(s0, { type: 'offer_answered', offerId: 'zz', accept: true })).toBe(s0);
    expect(setReducer(s0, { type: 'offer_withdrawn', offerId: 'zz', reason: 'gate' })).toBe(s0);
    expect(setReducer(s0, { type: 'offer_withdrawn', offerId: 'o1', reason: 'source_lost' }).offer).toBeNull();
  });

  it('a candidate while a steer waits is dropped (the card never covers a pending steer)', () => {
    const s = run([{ type: 'steer_applied', dir: -1, appliesFrom: 'next' }, cand('o1', 'livelier')], playing());
    expect(s.offer).toBeNull();
  });
});

describe('setMachine — consent withdrawn (S-16)', () => {
  it('erases hr rows and hr lines; steer rows and lines stay', () => {
    const s = run([
      { type: 'steer_applied', dir: -1, appliesFrom: 'next' },
      { type: 'boundary', toIndex: 1 },
      { type: 'offer_candidate', offer: { offerId: 'o1', kind: 'mid', dir: 'livelier', isLast: false } },
      { type: 'offer_shown', offerId: 'o1', isLast: false },
      { type: 'offer_answered', offerId: 'o1', accept: true },
      { type: 'offer_candidate', offer: { offerId: 'o2', kind: 'mid', dir: 'softer', isLast: true } },
      { type: 'consent_withdrawn' },
    ], playing());
    expect(s.shifts.every((x) => x.src === 'user')).toBe(true);
    expect(s.shifts).toHaveLength(1);
    expect(s.trail.map((r) => r.kind)).toEqual(['steer']);
    expect(s.offer).toBeNull();
  });
});

describe('setMachine — end of set', () => {
  it('ending stores whether to ask "did it fit?" and drops any pending offer', () => {
    const s = run([
      { type: 'offer_candidate', offer: { offerId: 'o1', kind: 'mid', dir: 'softer', isLast: false } },
      { type: 'ended', fitAsk: true },
    ], playing());
    expect(s.phase).toBe('ended');
    expect(s.offer).toBeNull();
    expect(s.end).toMatchObject({ fitAsk: true, noLearn: false, fit: null, reasons: [], reasonsDone: false });
  });

  it('a no-learn set never asks', () => {
    const s = run([{ type: 'ended', fitAsk: true }], playing({ ...PLAN, noLearn: true }));
    expect(s.end?.fitAsk).toBe(false);
    expect(s.end?.noLearn).toBe(true);
  });

  it('"להגיד אם התאים" opens the question when it was not drawn; the answer is marked volunteered', () => {
    let s = run([{ type: 'ended', fitAsk: false }, { type: 'fit_volunteer' }], playing());
    expect(s.end?.fitAsk).toBe(true);
    s = setReducer(s, { type: 'fit', fit: 'yes', volunteered: true });
    expect(s.end?.fit).toBe('yes');
    expect(s.end?.volunteered).toBe(true);
  });

  it('reasons toggle; "save" closes them, "skip" clears them', () => {
    let s = run([{ type: 'ended', fitAsk: true }, { type: 'fit', fit: 'partial', volunteered: false },
      { type: 'reason_toggle', reason: 'too_soft' }, { type: 'reason_toggle', reason: 'not_style' }, { type: 'reason_toggle', reason: 'not_style' }], playing());
    expect(s.end?.reasons).toEqual(['too_soft']);
    expect(setReducer(s, { type: 'reasons_done' }).end).toMatchObject({ reasonsDone: true, reasons: ['too_soft'] });
    s = setReducer(s, { type: 'reasons_skip' });
    expect(s.end).toMatchObject({ reasonsDone: true, reasons: [] });
  });

  it('"ואיך עכשיו?" stores its own taps with the set, never the board taps', () => {
    const s = run([{ type: 'ended', fitAsk: true }, { type: 'after_saved', taps: [{ x: 0.1, y: 0.2 }] }], playing());
    expect(s.end?.afterTaps).toEqual([{ x: 0.1, y: 0.2 }]);
  });

  it('a server-side end (S-08) ends the set without a question', () => {
    const s = setReducer(playing(), { type: 'ended_by_server', reason: 'other_phone' });
    expect(s.phase).toBe('ended');
    expect(s.end?.fitAsk).toBe(false);
    expect(s.endedBy).toBe('other_phone');
  });
});
