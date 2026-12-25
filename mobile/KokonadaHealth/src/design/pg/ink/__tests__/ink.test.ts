// The ink (the field): where its colour blobs sit, that reduced motion freezes it on one frame (T-15), and that the
// brightest ink under text keeps the text at 4.5:1 (T-10, the render check done on the model).
import { PEBBLE } from '../../tokens/pebble.generated';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Theme } from '../../color/mood';
import { contrastOn, type Colour } from '../../color/colour';
import { INK_FRAME_MS, inkAlphaCap, inkBlobs, quietBands } from '../inkModel';

const THEMES: Theme[] = ['night', 'day'];
const SIZE = { width: PEBBLE.layout.baseScreen.widthDp, height: PEBBLE.layout.baseScreen.heightDp };

describe('the ink model', () => {
  it('runs at the contract frame rate: 30 fps', () => {
    expect(PEBBLE.layout.field.maxFps).toBe(30);
    expect(INK_FRAME_MS).toBeCloseTo(1000 / 30, 6);
  });

  it('three blobs, one per palette colour, inside the screen', () => {
    const blobs = inkBlobs({ palette: neutralPalette('night'), theme: 'night', ...SIZE, tMs: 1234, frozen: false });
    expect(blobs.map((b) => b.slot)).toEqual(['p', 's', 'a']);
    for (const b of blobs) {
      expect(b.cx).toBeGreaterThan(-SIZE.width * 0.5);
      expect(b.cx).toBeLessThan(SIZE.width * 1.5);
      expect(b.r).toBeGreaterThan(0);
    }
  });

  it('moves with time', () => {
    const a = inkBlobs({ palette: neutralPalette('night'), theme: 'night', ...SIZE, tMs: 0, frozen: false });
    const b = inkBlobs({ palette: neutralPalette('night'), theme: 'night', ...SIZE, tMs: 5000, frozen: false });
    expect(a).not.toEqual(b);
  });

  it('T-15 reduced motion: frozen on one frame whatever the time', () => {
    const frames = [0, 700, 2500, 9000].map((tMs) => inkBlobs({ palette: neutralPalette('night'), theme: 'night', ...SIZE, tMs, frozen: true }));
    for (const f of frames) expect(f).toEqual(frames[0]);
  });

  it('wears the palette it is given, and only that', () => {
    const palette = moodPalette(0.75, 0.25, 1, 'night');
    const blobs = inkBlobs({ palette, theme: 'night', ...SIZE, tMs: 0, frozen: true });
    // eslint-disable-next-line kokonada/no-color-literals -- asserts the output format of the colour string, not a colour
    for (const b of blobs) expect(b.color).toContain('rgba(');
    expect(blobs.map((b) => b.hex)).toEqual([palette.p, palette.s, palette.a]);
  });

  it('the quiet zones dim the top 30% and the bottom third, where text sits', () => {
    const bands = quietBands(SIZE.height);
    expect(bands[0]).toEqual({ from: 0, to: SIZE.height * PEBBLE.layout.quietZones.topFraction[1] });
    expect(bands[1].from).toBeCloseTo(SIZE.height * PEBBLE.layout.quietZones.bottomFractionFrom, 6);
    expect(bands[1].to).toBe(SIZE.height);
  });
});

describe('T-10 body text on the brightest ink under it', () => {
  const palettes = (theme: Theme) => [
    ...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)),
    ...BODY_WORDS.map((w) => bodyPalette(w, theme)),
    neutralPalette(theme),
  ];

  it.each(THEMES)('the cap keeps text.3 at 4.5:1 or better on every palette colour at full ink, %s', (theme) => {
    const cap = inkAlphaCap(theme);
    const t = PEBBLE.themes[theme];
    for (const palette of palettes(theme)) {
      for (const hex of [palette.p, palette.s, palette.a]) {
        const ink = compositeHex({ hex, alpha: cap }, t.ground);
        expect(contrastOn(t.text[3], { hex: ink })).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(THEMES)('the cap leaves the ink visible (not below a fifth), %s', (theme) => {
    expect(inkAlphaCap(theme)).toBeGreaterThan(0.2);
    expect(inkAlphaCap(theme)).toBeLessThanOrEqual(1);
  });

  it('the blobs are drawn at no more than the cap', () => {
    for (const theme of THEMES) {
      const blobs = inkBlobs({ palette: moodPalette(0, 0.75, 1, theme), theme, ...SIZE, tMs: 0, frozen: true });
      for (const b of blobs) expect(b.alpha).toBeLessThanOrEqual(inkAlphaCap(theme));
    }
  });
});

function compositeHex(top: Colour, under: Colour): string {
  const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = top.alpha ?? 1;
  const t = ch(top.hex);
  const u = ch(under.hex);
  // eslint-disable-next-line kokonada/no-color-literals -- the test's own reference blend, written independently of the code under test
  return `#${t.map((v, i) => Math.round(v * a + u[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
}
