// C-P4-2 (B2 P4 charter §2): the queue keeps the receipt's optional `codes` (C-P4-1's per-track
// `{kind, basis, targetBpm|null, whyKey|null, activitySource}`), sanitized into a closed shape, beside v1's
// label, detail and caption, which v2 does not render. Under DEC-194 items 137 and 143 (DEC-204 point 1) and
// the designer's ruling 5 (UI-400), neither `kind:'familiar'` nor `basis:'favorites'` may ever be drawn, so
// the queue keeps only a drawable value and fails closed on anything else: a malformed, unknown or
// prototype key never reaches a page.

import { PlaybackQueue } from '../playbackQueue';

const track = (receipt: unknown) => ({ id: 'a', uri: 'spotify:track:a', title: 't', artist: 'x', receipt, recordingKey: null });
const receiptOf = (receipt: unknown) => {
  const q = new PlaybackQueue();
  q.load([track(receipt)]);
  return q.current()!.receipt;
};
const FULL = { kind: 'discovery', basis: 'mood', targetBpm: 120, whyKey: 'calmEvening', activitySource: 'chip' };

describe('C-P4-2 · the receipt keeps its codes', () => {
  it('a full codes object is kept beside the v1 label', () => {
    expect(receiptOf({ label: 'New discovery', codes: FULL })).toEqual({ label: 'New discovery', codes: FULL });
  });

  it('no codes (a v1 or pre-C-P4-1 payload): the v1 receipt exactly as before, with no codes field', () => {
    expect(receiptOf({ label: 'Familiar', detail: 'd', caption: ' c ' })).toEqual({ label: 'Familiar', detail: 'd', caption: 'c' });
  });

  it.each<[string, Record<string, unknown>, Record<string, unknown>]>([
    ['kind familiar is never kept (item 143)', { kind: 'familiar' }, { kind: null }],
    ['an unknown kind fails closed, never defaulting to discovery (ruling 5)', { kind: 'new' }, { kind: null }],
    ['basis favorites is never kept (item 143)', { basis: 'favorites' }, { basis: null }],
    ['basis heart is kept', { basis: 'heart' }, { basis: 'heart' }],
    ['an unknown basis fails closed', { basis: 'taste' }, { basis: null }],
    ['a non-numeric targetBpm is null', { targetBpm: '120' }, { targetBpm: null }],
    ['a NaN targetBpm is null', { targetBpm: NaN }, { targetBpm: null }],
    ['a null targetBpm (heart or Live set) stays null', { targetBpm: null }, { targetBpm: null }],
    ['a whyKey with characters outside the key alphabet is null', { whyKey: '__proto__' }, { whyKey: null }],
    ['a whyKey that is not a string is null', { whyKey: 7 }, { whyKey: null }],
    ['(audit RA-5) a whyKey naming an Object.prototype member is null', { whyKey: 'constructor' }, { whyKey: null }],
    ['(audit RA-5) a whyKey of toString is null', { whyKey: 'toString' }, { whyKey: null }],
    ['a watch activity is kept', { activitySource: 'watch' }, { activitySource: 'watch' }],
    ['a note activity is kept', { activitySource: 'note' }, { activitySource: 'note' }],
    ['an unknown activity source is null', { activitySource: 'guess' }, { activitySource: null }],
  ])('%s', (_l, over, want) => {
    expect(receiptOf({ label: 'L', codes: { ...FULL, ...over } })?.codes).toEqual({ ...FULL, ...want });
  });

  it('extra and prototype keys are dropped; the codes object has only the five keys', () => {
    const codes = JSON.parse('{"kind":"discovery","basis":"mood","targetBpm":100,"whyKey":"x","activitySource":null,"__proto__":{"polluted":1},"extra":"y"}');
    const kept = receiptOf({ label: 'L', codes })!.codes!;
    expect(Object.keys(kept).sort()).toEqual(['activitySource', 'basis', 'kind', 'targetBpm', 'whyKey']);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('a codes value that is not an object leaves no codes field', () => {
    expect(receiptOf({ label: 'L', codes: 'discovery' })).toEqual({ label: 'L' });
    expect(receiptOf({ label: 'L', codes: null })).toEqual({ label: 'L' });
    expect(receiptOf({ label: 'L', codes: [1] })).toEqual({ label: 'L' });
  });
});
