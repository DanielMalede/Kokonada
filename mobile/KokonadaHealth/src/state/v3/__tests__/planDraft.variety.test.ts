// "כמה גיוון" in the next set's draft (docs/contracts H-01, H-02, A-09): a pure edit of one field, and a reason
// for "עוד N דק׳" to say it is not the same set when the step is not the one the playing set was built with.
import { withVariety, endAgainChoice, toPutBody } from '../planDraft';
import type { NextPlan, PlanSnapshot } from '../../../net/wire';

const draft = (variety?: NextPlan['persistent']['variety']): NextPlan => ({
  planVersion: 3,
  persistent: { setLenMin: 40, dir: 'auto', ...(variety ? { variety } : {}), styles: ['jazz'], excludeStyles: ['metal'] },
  oneShot: { styles: null, noLearn: false },
});
const frozen = (variety?: PlanSnapshot['variety']): PlanSnapshot => ({
  v: 1, setLenMin: 40, dir: 'auto', ...(variety ? { variety } : {}), line: { start: 0.4, end: 0.4, shape: 'auto' },
  styles: ['jazz'], excludeStyles: ['metal'], noLearn: false, fitAskDrawn: false, lang: 'he',
});

describe('withVariety', () => {
  it('changes only variety', () => {
    const before = draft('middle');
    const after = withVariety(before, 'very_varied');
    expect(after).toEqual({ ...before, persistent: { ...before.persistent, variety: 'very_varied' } });
    expect(before.persistent.variety).toBe('middle'); // a new document, never a mutation
    expect(after.planVersion).toBe(before.planVersion);
    expect(after.oneShot).toBe(before.oneShot);
  });

  it('is carried by the PUT body', () => {
    expect(toPutBody(withVariety(draft('middle'), 'close')).persistent.variety).toBe('close');
  });
});

describe('endAgainChoice', () => {
  it('a different variety is not "the same set"', () => {
    expect(endAgainChoice(draft('middle'), frozen('middle')).kind).toBe('same');
    expect(endAgainChoice(draft('varied'), frozen('middle')).kind).toBe('next');
  });

  it('a plan from before the field reads middle on both sides, so it does not make the set "different"', () => {
    expect(endAgainChoice(draft(), frozen()).kind).toBe('same');
    expect(endAgainChoice(draft('middle'), frozen()).kind).toBe('same');
    expect(endAgainChoice(draft(), frozen('middle')).kind).toBe('same');
    expect(endAgainChoice(draft('very_close'), frozen()).kind).toBe('next');
  });

  it('a different direction still wins', () => {
    expect(endAgainChoice({ ...draft('varied'), persistent: { ...draft('varied').persistent, dir: 'up' } }, frozen('middle')).kind).toBe('dir');
  });
});
