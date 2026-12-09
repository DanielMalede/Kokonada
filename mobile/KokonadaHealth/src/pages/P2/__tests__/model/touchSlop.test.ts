import { exceedsSlop, TOUCH_SLOP } from '../../model/touchSlop';

describe('P2 · touchSlop (mirrors P10: a swipe over the plate is no tap)', () => {
  it('stays a tap up to the slop and is a drag past it, in any direction', () => {
    expect(TOUCH_SLOP).toBe(8);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 105, y: 106 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 108, y: 100 })).toBe(false);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 108.5, y: 100 })).toBe(true);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 106, y: 106 })).toBe(true);
    expect(exceedsSlop({ x: 100, y: 100 }, { x: 100, y: 40 })).toBe(true);
  });

  it('a point that is not a number is no tap', () => {
    expect(exceedsSlop({ x: 0, y: 0 }, { x: Number.NaN, y: 0 })).toBe(true);
  });
});
