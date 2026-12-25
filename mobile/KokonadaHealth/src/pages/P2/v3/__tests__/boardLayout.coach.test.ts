// UI-1000 (LOOK-1 finding 1): the first run's coach (prototype COACHPOS :1412-1418) lies under the plate, 10 below it, arrow up,
// and pushes the context row to 8 under itself; only when the row would then run into the button does the row stay and the
// coach go 12 under the head (the AI notice and the list actions), arrow down. Never over the notice or an action.
import { boardLayout, type BoardInput } from '../boardLayout';

const base: BoardInput = { width: 390, height: 844, insetTop: 0, pebble: { cx: 195, cy: 400, r: 124 }, mini: false, ctxHeight: 48, ctaHeight: 50, headBottom: 250 };
// The plate is 236 (the pebble's 248 clamped to layout.plateMax): its bottom is 400 + 118.
const PLATE_BOTTOM = 518;

describe('the coach under the plate', () => {
  it('fits: 10 under the plate, arrow up, the context row 8 under it', () => {
    const l = boardLayout({ ...base, coach: { height: 96, cta: true } });
    expect(l.coach).toEqual({ top: PLATE_BOTTOM + 10, arrow: 'up' });
    expect(l.ctxTop).toBe(PLATE_BOTTOM + 10 + 96 + 8);
  });
  it('a row that already starts lower is not moved up', () => {
    const l = boardLayout({ ...base, coach: { height: 20, cta: true } });
    expect(l.ctxTop).toBe(580);
  });
  it('no coach: nothing moves', () => {
    expect(boardLayout(base).coach).toBeUndefined();
    expect(boardLayout(base).ctxTop).toBe(580);
  });
  it('does not fit (a tall card at large text): 12 under the head, arrow down, the row where it was', () => {
    const l = boardLayout({ ...base, coach: { height: 160, cta: true } });
    expect(l.coach).toEqual({ top: 250 + 12, arrow: 'down' });
    expect(l.ctxTop).toBe(580);
  });
  it('with no button under it the tall card still fits under the plate', () => {
    const l = boardLayout({ ...base, coach: { height: 160, cta: false } });
    expect(l.coach).toEqual({ top: PLATE_BOTTOM + 10, arrow: 'up' });
  });
  it('the row in the top row (three buttons with a set on): the coach is checked against the button itself', () => {
    const l = boardLayout({ ...base, mini: true, navBottom: 48, coach: { height: 96, cta: true } });
    expect(l.ctxInTop).toBe(true);
    // The button's top: 844 - (100 + 62 + 48) - 50 = 584; 528 + 96 + 4 > 584, so the card goes up under the head.
    expect(l.coach).toEqual({ top: 262, arrow: 'down' });
  });
  it('the S22+ (384 x 832, gesture bar): the first step fits under the plate, and the second with its button', () => {
    const s22: BoardInput = { ...base, width: 384, height: 832, insetTop: 35, pebble: { cx: 192, cy: 394.3, r: 122.1 }, navBottom: 24 };
    expect(boardLayout({ ...s22, coach: { height: 96, cta: false } }).coach?.arrow).toBe('up');
    expect(boardLayout({ ...s22, coach: { height: 96, cta: true } }).coach?.arrow).toBe('up');
  });
  it('the place over the head never starts above the head\'s bottom, whatever the head measured', () => {
    const l = boardLayout({ ...base, headBottom: 300, coach: { height: 160, cta: true } });
    expect(l.coach?.top).toBe(312);
  });
});
