import {
  applyConsumed, withSetLen, withDir, toggleOneShotStyle, toggleLike, toggleNo, toggleNoLearn, toPutBody,
  endAgainChoice, MAX_STYLES,
} from '../planDraft';
import type { NextPlan, PlanSnapshot } from '../../../net/wire';

const NEXT: NextPlan = {
  planVersion: 5,
  persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] },
  oneShot: { styles: null, noLearn: false },
};
const FROZEN: PlanSnapshot = {
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.4, end: 0.4, shape: 'auto' },
  styles: [], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he',
};

describe('planDraft — the next set (H-01/H-02, DEC-209)', () => {
  it('one-shots clear only from the set_playing ack, and only the consumed ones', () => {
    const p = { ...NEXT, oneShot: { styles: ['jazz' as const], noLearn: true } };
    expect(applyConsumed(p, { planVersion: 6, consumed: { styles: true, noLearn: false } })).toEqual({
      ...p, planVersion: 6, oneShot: { styles: null, noLearn: true },
    });
    expect(applyConsumed(p, { planVersion: 7, consumed: { styles: true, noLearn: true } }).oneShot).toEqual({ styles: null, noLearn: false });
  });

  it('edits never mutate the draft they were given', () => {
    const p = structuredClone(NEXT);
    withSetLen(p, 20); withDir(p, 'up'); toggleLike(p, 'rock'); toggleNo(p, 'pop'); toggleOneShotStyle(p, 'jazz'); toggleNoLearn(p);
    expect(p).toEqual(NEXT);
  });

  it('set length and direction', () => {
    expect(withSetLen(NEXT, 60).persistent.setLenMin).toBe(60);
    expect(withDir(NEXT, 'down').persistent.dir).toBe('down');
  });

  it('one-shot styles: at most 3, empty is null, an excluded style cannot be picked (STYLE_OVERLAP)', () => {
    expect(MAX_STYLES).toBe(3);
    let p = toggleOneShotStyle(NEXT, 'jazz');
    expect(p.oneShot.styles).toEqual(['jazz']);
    p = toggleOneShotStyle(toggleOneShotStyle(toggleOneShotStyle(p, 'rock'), 'pop'), 'folk');
    expect(p.oneShot.styles).toEqual(['jazz', 'rock', 'pop']);
    expect(toggleOneShotStyle(toggleOneShotStyle(toggleOneShotStyle(p, 'jazz'), 'rock'), 'pop').oneShot.styles).toBeNull();
    const ex = toggleNo(NEXT, 'metal');
    expect(toggleOneShotStyle(ex, 'metal')).toBe(ex);
  });

  it('liking and blocking a style are exclusive; blocking removes it from the one-shot too', () => {
    let p = toggleLike(NEXT, 'rock');
    expect(p.persistent.styles).toEqual(['rock']);
    p = toggleOneShotStyle(p, 'rock');
    p = toggleNo(p, 'rock');
    expect(p.persistent).toMatchObject({ styles: [], excludeStyles: ['rock'] });
    expect(p.oneShot.styles).toBeNull();
    p = toggleLike(p, 'rock');
    expect(p.persistent).toMatchObject({ styles: ['rock'], excludeStyles: [] });
  });

  it('likes and blocks are capped at 3 each', () => {
    let p = NEXT;
    for (const k of ['pop', 'rock', 'indie', 'jazz'] as const) p = toggleLike(p, k);
    expect(p.persistent.styles).toEqual(['pop', 'rock', 'indie']);
  });

  it('toPutBody drops the version (it travels in If-Match)', () => {
    expect(toPutBody(NEXT)).toEqual({ persistent: NEXT.persistent, oneShot: NEXT.oneShot });
  });

  it('the end-of-set "again" button: same plan → repeat "כאלה"; a new direction names it; anything else → next set', () => {
    expect(endAgainChoice(NEXT, FROZEN)).toEqual({ kind: 'same', minutes: 40 });
    expect(endAgainChoice(withDir(NEXT, 'up'), FROZEN)).toEqual({ kind: 'dir', minutes: 40, dir: 'up' });
    expect(endAgainChoice(withSetLen(NEXT, 20), FROZEN)).toEqual({ kind: 'next', minutes: 20 });
    expect(endAgainChoice(toggleOneShotStyle(NEXT, 'jazz'), FROZEN)).toEqual({ kind: 'next', minutes: 40 });
    expect(endAgainChoice(toggleNoLearn(NEXT), FROZEN)).toEqual({ kind: 'next', minutes: 40 });
    expect(endAgainChoice(NEXT, { ...FROZEN, styles: ['jazz'] })).toEqual({ kind: 'next', minutes: 40 });
  });
});
