// The line under the body sentence (prototype data-bs, L716): how the heart rate stands against the person's own baseline, in the words
// of L715 only. No baseline yet keeps the placeholder; a stale source or an old reading says so first; a comparison the prototype has no
// words for ('below') and one with no fresh sample (compare null) draw no sentence rather than a made-up one.
import { lineUnder } from '../BodyScreen';

const base = { old: false, lost: false, hours: null as number | null };

describe('lineUnder', () => {
  it('no baseline yet: the placeholder; old and a lost source come first', () => {
    expect(lineUnder({ ...base, baseline: null })).toEqual({ key: 'bodyScr.base.none' });
    expect(lineUnder({ ...base, old: true, baseline: { compare: 'near' } })).toEqual({ key: 'bodyScr.base.old' });
    expect(lineUnder({ ...base, lost: true, hours: 3, baseline: null })).toEqual({ key: 'bodyScr.base.hcStale', n: 3 });
    expect(lineUnder({ ...base, lost: true, hours: 3, baseline: { compare: 'near' } })).toEqual({ key: 'bodyScr.base.hcStale', n: 3 });
  });

  it('a baseline: the three comparisons the prototype words (L715)', () => {
    expect(lineUnder({ ...base, baseline: { compare: 'near' } })).toEqual({ key: 'bodyScr.base.near' });
    expect(lineUnder({ ...base, baseline: { compare: 'above' } })).toEqual({ key: 'bodyScr.base.above' });
    expect(lineUnder({ ...base, baseline: { compare: 'slightly_above' } })).toEqual({ key: 'bodyScr.base.slightlyAbove' });
  });

  it('a baseline with no fresh sample, or below it (no prototype words): no sentence, and never the "no baseline" line', () => {
    expect(lineUnder({ ...base, baseline: { compare: null } })).toEqual({ key: null });
    expect(lineUnder({ ...base, baseline: { compare: 'below' } })).toEqual({ key: null });
  });
});
