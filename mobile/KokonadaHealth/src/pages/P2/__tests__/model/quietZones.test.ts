import { quietZones, QUIET_SLOT } from '../../model/quietZones';
import { QUIET_SLOTS, QUIET_ZONE } from '../../../../design/v2/field/fieldLaw';

// Charter §3 "Quiet zones" (RA-68) and invariant 10: one slot table, absent zones as zero rects with presence 0,
// presence clamped to [0, 1], lengths equal and ≤ 6, fixed slot indices. Chrome rects are translated by the field
// view's window origin; slot 2 takes the larger of the chrome rect and the reserved strip band.

const ZERO = { x: 0, y: 0, width: 0, height: 0 };

describe('quietZones', () => {
  it('keeps fixed slot indices that agree with the field law', () => {
    expect(QUIET_SLOT.avatar).toBe(QUIET_ZONE.avatar);
    expect(QUIET_SLOT.aiLine).toBe(QUIET_ZONE.aiLine);
    expect(QUIET_SLOT.navAndStrip).toBe(QUIET_ZONE.nav);
    expect(QUIET_SLOT.voiceBox).toBe(QUIET_ZONE.voiceBox);
    expect(QUIET_SLOT.well).toBe(QUIET_ZONE.cta);
    expect(QUIET_SLOT.notice).toBe(5);
  });

  it('absent everything gives six zero rects with presence 0', () => {
    const z = quietZones({ chrome: null, origin: { x: 0, y: 0 }, aiLine: null, voiceBox: null, well: null, stripBand: null });
    expect(z.rects).toHaveLength(QUIET_SLOTS);
    expect(z.presence).toHaveLength(QUIET_SLOTS);
    expect(z.rects.every((r) => r.width === 0 && r.height === 0)).toBe(true);
    expect(z.presence).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('translates the chrome by the origin and places page rects as given', () => {
    const z = quietZones({
      chrome: { avatar: { x: 24, y: 40, width: 36, height: 36 }, navAndStrip: null, notice: { x: 0, y: 500, width: 360, height: 40 }, strip: null },
      origin: { x: 0, y: 20 },
      aiLine: { x: 24, y: 100, width: 312, height: 80 },
      voiceBox: { x: 24, y: 200, width: 312, height: 32 },
      well: { x: 24, y: 600, width: 312, height: 56 },
      stripBand: null,
    });
    expect(z.rects[QUIET_SLOT.avatar]).toEqual({ x: 24, y: 20, width: 36, height: 36 });
    expect(z.rects[QUIET_SLOT.notice]).toEqual({ x: 0, y: 480, width: 360, height: 40 });
    expect(z.rects[QUIET_SLOT.aiLine]).toEqual({ x: 24, y: 100, width: 312, height: 80 });
    expect(z.rects[QUIET_SLOT.navAndStrip]).toEqual(ZERO);
    expect(z.presence).toEqual([1, 1, 0, 1, 1, 1]);
  });

  it('slot 2 takes the larger of the chrome rect and the reserved band', () => {
    const band = { x: 0, y: 600, width: 360, height: 200 };
    const small = quietZones({ chrome: { avatar: null, navAndStrip: { x: 0, y: 700, width: 360, height: 100 }, notice: null, strip: null }, origin: { x: 0, y: 0 }, aiLine: null, voiceBox: null, well: null, stripBand: band });
    expect(small.rects[QUIET_SLOT.navAndStrip]).toEqual(band);
    const big = quietZones({ chrome: { avatar: null, navAndStrip: { x: 0, y: 500, width: 360, height: 300 }, notice: null, strip: null }, origin: { x: 0, y: 0 }, aiLine: null, voiceBox: null, well: null, stripBand: band });
    expect(big.rects[QUIET_SLOT.navAndStrip]).toEqual({ x: 0, y: 500, width: 360, height: 300 });
  });

  it('a non-finite rect is absent, never a poisoned slot', () => {
    const z = quietZones({ chrome: null, origin: { x: 0, y: 0 }, aiLine: { x: Number.NaN, y: 0, width: 10, height: 10 }, voiceBox: null, well: null, stripBand: null });
    expect(z.rects[QUIET_SLOT.aiLine]).toEqual(ZERO);
    expect(z.presence[QUIET_SLOT.aiLine]).toBe(0);
  });
});
