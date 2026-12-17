import { MAX_TAPS, addTap, toggleTap, undoTap, clearTaps, tapsToWire } from '../plate';

describe('plate taps (prototype A.plate / A.pickm / A.undo / A.clear)', () => {
  it('adds a tap inside the plate, rounded to 3 decimals', () => {
    expect(addTap([], { x: 0.12345, y: -0.5 })).toEqual([{ x: 0.123, y: -0.5 }]);
  });

  it('ignores a touch outside the unit circle', () => {
    const taps = [{ x: 0, y: 0 }];
    expect(addTap(taps, { x: 0.9, y: 0.9 })).toBe(taps);
  });

  it('keeps at most MAX_TAPS: the fourth tap evicts the first', () => {
    expect(MAX_TAPS).toBe(3);
    let t = addTap([], { x: 0.1, y: 0 });
    t = addTap(t, { x: 0.2, y: 0 });
    t = addTap(t, { x: 0.3, y: 0 });
    t = addTap(t, { x: 0.4, y: 0 });
    expect(t.map((p) => p.x)).toEqual([0.2, 0.3, 0.4]);
  });

  it('never mutates the array it was given', () => {
    const t = [{ x: 0.1, y: 0 }];
    addTap(t, { x: 0.2, y: 0 });
    undoTap(t);
    expect(t).toEqual([{ x: 0.1, y: 0 }]);
  });

  it('toggleTap (the list alternative) removes a tap within 0.02 of an existing one, else adds', () => {
    const t = toggleTap([{ x: 0.5, y: 0.5 }], { x: 0.51, y: 0.505 });
    expect(t).toEqual([]);
    expect(toggleTap([], { x: 0.5, y: 0.5 })).toEqual([{ x: 0.5, y: 0.5 }]);
  });

  it('undo removes the last tap; clear removes all', () => {
    expect(undoTap([{ x: 0.1, y: 0 }, { x: 0.2, y: 0 }])).toEqual([{ x: 0.1, y: 0 }]);
    expect(clearTaps()).toEqual([]);
  });

  it('tapsToWire clamps to [-1,1] and sends only x and y', () => {
    expect(tapsToWire([{ x: 1.4, y: -2 }])).toEqual([{ x: 1, y: -1 }]);
  });
});
