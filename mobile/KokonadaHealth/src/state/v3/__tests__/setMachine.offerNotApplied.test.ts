// BE-805: an accepted offer whose change the set did not take (`applied: false`, S-11, S-13, H-21) draws no change and no
// "you confirmed" row; when that word comes after the change was drawn, the drawn one is taken back.
import { initialSetState, setReducer, type SetEvent, type SetState } from '../setMachine';
import type { OfferDir, PlanSnapshot } from '../../../net/wire';

const PLAN: PlanSnapshot = {
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.4, end: 0.4, shape: 'auto' },
  styles: ['jazz'], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he',
};
const run = (events: SetEvent[], from: SetState) => events.reduce(setReducer, from);
const playing = () => run([
  { type: 'build_requested', reqId: 1, source: { kind: 'next' } },
  { type: 'ready', reqId: 1, setId: 's1', plan: PLAN },
  { type: 'playing_ack', setId: 's1', momentId: 'm1' },
], initialSetState());
const offered = (offerId: string, dir: OfferDir): SetEvent[] => [
  { type: 'offer_candidate', offer: { offerId, kind: dir === 'slower_rise' ? 'start' : 'mid', dir, isLast: false } },
  { type: 'offer_shown', offerId, isLast: false },
];
const accepted = (offerId: string): SetEvent => ({ type: 'offer_answered', offerId, accept: true, changed: true });
const refused = (offerId: string): SetEvent => ({ type: 'offer_answered', offerId, accept: true, applied: false });

describe.each(['softer', 'livelier', 'slower_rise'] as const)('setMachine — "%s" accepted and not applied', (dir) => {
  it('closes the offer, counts it, and draws no shift, no row and no block', () => {
    const s = run([...offered('o1', dir), refused('o1')], playing());
    expect(s.offer).toBeNull();
    expect(s.offersShown).toBe(1);
    expect(s.shifts).toEqual([]);
    expect(s.trail).toEqual([]);
    expect(s.blockedDirs).toEqual([]);
  });

  it('told later, takes back what was drawn, once, and nothing else', () => {
    const before = run([{ type: 'steer_applied', dir: 1, appliesFrom: 'next' }, { type: 'boundary', toIndex: 1 }], playing());
    const drawn = run([...offered('o1', dir), accepted('o1')], before);
    expect(drawn.trail).toHaveLength(before.trail.length + 1);
    const s = run([{ type: 'boundary', toIndex: 2 }, refused('o1')], drawn);
    expect(s.shifts).toEqual(before.shifts);
    expect(s.trail).toEqual(before.trail);
    expect(setReducer(s, refused('o1'))).toBe(s);
  });
});

it('a late refusal takes back its own offer, not the other one of the same direction', () => {
  const s = run([...offered('o1', 'softer'), accepted('o1'), { type: 'boundary', toIndex: 1 }, ...offered('o2', 'softer'), accepted('o2'), refused('o1')], playing());
  expect(s.shifts).toEqual([{ d: -1, src: 'hr', atTrack: 1 }]);
  expect(s.trail.filter((r) => r.kind === 'offer_accepted')).toEqual([{ kind: 'offer_accepted', src: 'hr', d: -1, atTrack: 1 }]);
});

it('a refusal for an unknown or declined offer changes nothing; `applied: true` is an accept as always', () => {
  const s0 = run(offered('o1', 'softer'), playing());
  expect(setReducer(s0, refused('zz'))).toBe(s0);
  const kept = setReducer(s0, { type: 'offer_answered', offerId: 'o1', accept: false });
  expect(setReducer(kept, refused('o1'))).toBe(kept);
  expect(setReducer(s0, { type: 'offer_answered', offerId: 'o1', accept: true, applied: true, changed: true }).shifts).toHaveLength(1);
});

it('a consent withdrawal leaves no memory of the accepted offer', () => {
  const before = run([...offered('o1', 'softer'), accepted('o1')], playing());
  expect(JSON.stringify(before)).toMatch(/o1/);
  expect(JSON.stringify(before)).toMatch(/"hr"/);
  const s = setReducer(before, { type: 'consent_withdrawn' });
  expect(JSON.stringify(s)).not.toMatch(/o1|"hr"/);
});
