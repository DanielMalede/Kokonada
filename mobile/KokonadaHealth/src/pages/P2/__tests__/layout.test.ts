import { sessionLayout, STRIP_MIN_HEIGHT, type SessionLayoutInput } from '../layout/useSessionLayout';

// Spec §2 "P2 plate law": D = clamp(min(W − 2·16, H_free − R), 264, 340), computed at font 1.0; font scale, strip,
// notice and well modes never move D or the plate's centre; under 264 the region scrolls and the Well stays pinned.

const at = (over: Partial<SessionLayoutInput> = {}): SessionLayoutInput => ({ width: 360, height: 800, insets: { top: 24, bottom: 24 }, fontScale: 1, script: 'latin', ...over });

describe('sessionLayout', () => {
  it('predicts the spec table within a few dp', () => {
    expect(sessionLayout(at()).diameter).toBeGreaterThanOrEqual(288);
    expect(sessionLayout(at()).diameter).toBeLessThanOrEqual(300);
    expect(sessionLayout(at({ width: 412, height: 915 })).diameter).toBe(340);
    expect(sessionLayout(at({ width: 320, height: 640 })).diameter).toBe(264);
    expect(sessionLayout(at({ width: 320, height: 640 })).scrolls).toBe(true);
    expect(sessionLayout(at()).scrolls).toBe(false);
  });

  it('the plate centre and D never move with the font scale', () => {
    const one = sessionLayout(at());
    const two = sessionLayout(at({ fontScale: 2 }));
    expect(two.diameter).toBe(one.diameter);
    expect(two.centre).toEqual(one.centre);
  });

  it('at 1.5 and above the voice box moves below the plate', () => {
    const l = sessionLayout(at({ fontScale: 1.5 }));
    expect(l.voiceBox.y).toBeGreaterThan(l.centre[1] + l.diameter / 2);
    const m = sessionLayout(at({ fontScale: 1.3 }));
    expect(m.voiceBox.y + m.voiceBox.height).toBeLessThan(m.centre[1] - m.diameter / 2);
  });

  it('the Well is pinned directly above the reserved strip band, and nothing overlaps the plate', () => {
    const l = sessionLayout(at());
    expect(l.stripBand.height).toBe(STRIP_MIN_HEIGHT);
    expect(l.well.y + l.well.height).toBeLessThanOrEqual(l.stripBand.y);
    expect(l.centre[1] + l.diameter / 2).toBeLessThanOrEqual(l.well.y);
    expect(l.aiLine.y + l.aiLine.height).toBeLessThanOrEqual(l.voiceBox.y);
  });

  // E2E (B2 designer, 078/088): at 2.0 the AI line grew past its 1.0 reserve into the plate. It now has a ceiling: the
  // reserve at least, at most up to spacing.3 above the plate (or the voice box when it sits above), then it scrolls.
  it('the AI line ceiling keeps spacing.3 clear of the plate (or the voice box above it) at every font scale', () => {
    for (const fontScale of [1, 1.5, 2]) {
      const l = sessionLayout(at({ fontScale }));
      const plateTop = l.centre[1] - l.diameter / 2;
      const below = fontScale >= 1.5;
      const next = below ? plateTop : l.voiceBox.y;
      expect(l.aiLine.y + l.aiMaxHeight).toBeLessThanOrEqual(next - 8 + 0.001);
      expect(l.aiMaxHeight).toBeGreaterThanOrEqual(l.aiLine.height);
    }
  });

  it('the layout carries the font scale it laid out for', () => {
    expect(sessionLayout(at({ fontScale: 2 })).fontScale).toBe(2);
  });

  it('Hebrew reserves five AI lines', () => {
    expect(sessionLayout(at({ script: 'hebrew' })).aiLine.height).toBeGreaterThan(sessionLayout(at()).aiLine.height);
  });
});
