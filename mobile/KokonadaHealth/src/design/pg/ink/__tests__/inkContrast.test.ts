// Text on the ink stays readable (T-10) because of the quiet zones, not because the whole field is capped: the field is drawn
// as bright as the prototype draws it, and the top and bottom bands, where text sits on the raw ink, are dimmed toward the
// ground by as much as the faintest text needs. Checked under each text box: the reference field is sampled over the title
// box and the footer box of the 390 by 844 frame, for every palette the ink can wear, both themes.
import { compositeOver, contrastOn, hexToRgb255, srgbToHex } from '../../color/colour';
import { glassLook } from '../../components/glassStyle';
import { glassSpec, saturateMatrix } from '../../glass/glassModel';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Theme } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { isEntryScreen } from '../../surface/screens';
import { INK_CELLS } from '../inkShader';
import { FIELD_PEAK_ALPHA, QUIET_FLOOR, brightestInk, inkPixel as shown, qaAt, quietAlpha } from '../inkModel';
import { inkCell, ramp } from './__fixtures__/inkFieldReference';

const MIN = 4.5;
const unit = (hex: string) => hexToRgb255(hex).map((v) => v / 255) as [number, number, number];
const palettes = (theme: Theme) => [
  ...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)),
  ...BODY_WORDS.map((w) => bodyPalette(w, theme)),
  neutralPalette(theme),
];
const W = 390;
const H = 844;
const boxes = { title: [24, W - 24, 40, 200], footer: [24, W - 24, 620, 800] } as const;
const pebbles = [{ cx: 195, cy: 400, r: 124 }, { cx: 195, cy: 128, r: 40 }, { cx: 195, cy: 330, r: 0 }];

describe('the quiet zone strength', () => {
  it.each(['night', 'day'] as Theme[])('%s: at least the prototype strength, no more than it takes, and enough for the faintest text on the brightest ink', (theme) => {
    const qa = quietAlpha(theme);
    expect(qa).toBeGreaterThanOrEqual(QUIET_FLOOR[theme]);
    expect(qa).toBeLessThan(1);
    const ink = brightestInk(theme);
    expect(contrastOn(PEBBLE.themes[theme].text[3], { hex: shown(theme, unit(ink), FIELD_PEAK_ALPHA[theme], qa) })).toBeGreaterThanOrEqual(MIN - 0.02);
  });
});

// The oracle is the drawn profile: the band the canvas draws holds the full strength across the text boxes, from the edge to
// y 200 at the top and from y 620 to the edge at the bottom, and fades to nothing over the next 105 dp, with no corner.
describe('the drawn quiet profile (qaAt)', () => {
  const qa = 0.5;
  it('holds the full strength across both text boxes, edge to edge', () => {
    for (let y = 0; y <= 200; y += 5) expect(qaAt(y, H, qa)).toBe(qa);
    for (let y = 620; y <= H; y += 5) expect(qaAt(y, H, qa)).toBe(qa);
  });
  it('is gone 105 dp past the text, and nothing dims the middle', () => {
    for (let y = 305; y <= 515; y += 5) expect(qaAt(y, H, qa)).toBeCloseTo(0, 12);
  });
  it('fades without a line across the ink: nothing steeper than 1.5 times an even fade, and flat where it leaves the text and where it ends', () => {
    const topEnd = 305;
    expect(qaAt((200 + topEnd) / 2, H, qa)).toBeCloseTo(qa / 2, 8);
    const botStart = 515;
    expect(qaAt((botStart + 620) / 2, H, qa)).toBeCloseTo(qa / 2, 8);
    let prev = qa;
    for (let y = 200; y <= topEnd; y += 1) { const v = qaAt(y, H, qa); expect(v).toBeLessThanOrEqual(prev + 1e-12); expect(prev - v).toBeLessThanOrEqual((1.5 * qa) / 105 + 1e-12); prev = v; }
    for (const y of [200, topEnd - 10, botStart, 610]) expect(Math.abs(qaAt(y + 10, H, qa) - qaAt(y, H, qa))).toBeLessThan((0.5 * qa * 10) / 105);
  });
  it('never exceeds the strength it was given, on a short phone too (the ramp cannot start after it ends)', () => {
    for (const h of [568, 640, 760, 844, 932]) for (let y = 0; y <= h; y += 4) { const v = qaAt(y, h, qa); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(qa); }
  });
});

describe.each(['night', 'day'] as Theme[])('%s: the text boxes over the raw ink', (theme) => {
  const t = PEBBLE.themes[theme];
  const qa = quietAlpha(theme);

  it.each(Object.keys(boxes))('every text role holds 4.5:1 under the %s box, on every cell, palette, pebble and phase sampled', (name) => {
    const [x0, x1, y0, y1] = boxes[name as keyof typeof boxes];
    const sx = W / INK_CELLS.width;
    const sy = H / INK_CELLS.height;
    let worst = Infinity;
    for (const pebble of pebbles) {
      for (const tt of [0, 61]) {
        const cells: { ph: number; al: number; y: number }[] = [];
        for (let j = 0; j < INK_CELLS.height; j += 2) {
          for (let i = 0; i < INK_CELLS.width; i += 2) {
            const X = (i + 0.5) * sx;
            const Y = (j + 0.5) * sy;
            if (X < x0 || X > x1 || Y < y0 || Y > y1) continue;
            const c = inkCell(X, Y, { cx: pebble.cx, cy: pebble.cy, tt, ro: pebble.r > 3 ? pebble.r + 18 : -40, floor: pebble.r > 3 ? 0.62 : 0.8, dark: theme === 'night', p: [0, 0, 0], s: [0, 0, 0], a: [0, 0, 0] });
            cells.push({ ph: c.phase, al: c.alpha, y: Y });
          }
        }
        for (const p of palettes(theme)) {
          const cols = { p: unit(p.p), s: unit(p.s), a: unit(p.a) };
          for (const c of cells) {
            const bg = { hex: shown(theme, ramp(cols, c.ph), c.al, qaAt(c.y, H, qa)) };
            for (const k of [1, 2, 3] as const) worst = Math.min(worst, contrastOn(t.text[k], bg));
          }
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(MIN - 0.02);
  });
});

describe('the entry screens, which the prototype leaves undimmed', () => {
  it.each(['night', 'day'] as Theme[])('%s: the neutral ink they wear holds 4.5:1 for every text role under the least dimming that is needed', (theme) => {
    const n = neutralPalette(theme);
    const t = PEBBLE.themes[theme];
    const qa = quietAlpha(theme, 'entry');
    expect(qa).toBeLessThan(quietAlpha(theme));
    for (const hex of [n.p, n.s, n.a]) {
      for (const k of [1, 2, 3] as const) expect(contrastOn(t.text[k], { hex: shown(theme, unit(hex), FIELD_PEAK_ALPHA[theme], qa) })).toBeGreaterThanOrEqual(MIN - 0.02);
    }
  });

  it('are the prototype set: splash, onboarding, age, age blocked, sign in, email, connect, consent', () => {
    const entry = (['splash', 'onboarding', 'age', 'ageBlocked', 'signIn', 'emailForm', 'connect', 'consent'] as const).every(isEntryScreen);
    expect(entry).toBe(true);
    expect(isEntryScreen('session')).toBe(false);
    expect(isEntryScreen('vault')).toBe(false);
  });
});

// Mid-screen text sits on glass tiles, where the quiet bands do not reach (qaAt is 0 between 30% and 66%). A tile is the blurred,
// saturated backdrop with its base colour and its sheen laid over it (glassSpec), or the fallback fill when the device does not
// blur. Each look is composited over the brightest ink the field can show there, for every palette, and every text role is held
// to 4.5:1. The gradient is checked at both ends (a linear sheen is worst at one of them).
describe.each(['night', 'day'] as Theme[])('%s: text on a glass tile over the brightest ink', (theme) => {
  const t = PEBBLE.themes[theme];
  const unitHex = (rgb: readonly number[]) => srgbToHex(rgb as [number, number, number]);
  const sat = (rgb: readonly number[]) => {
    const m = saturateMatrix(PEBBLE.elevation.glassBlur.saturate);
    return [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * 5] * rgb[0] + m[r * 5 + 1] * rgb[1] + m[r * 5 + 2] * rgb[2])));
  };
  type Layered = { base?: { hex: string; alpha?: number }; gradient?: { from: { hex: string; alpha?: number }; to: { hex: string; alpha?: number } } };
  // The layers, bottom to top: the backdrop (blurred and saturated, or the raw ink), the ground scrim, the base, the sheen.
  const worstOn = (fill: Layered, saturate: boolean, scrim?: { hex: string; alpha?: number }) => {
    let worst = Infinity;
    for (const p of palettes(theme)) {
      for (const hex of [p.p, p.s, p.a]) {
        const ink = unit(shown(theme, unit(hex), FIELD_PEAK_ALPHA[theme], 0));
        const backdrop = saturate ? sat(ink) : ink;
        let under = { hex: unitHex(backdrop) };
        if (scrim) under = { hex: unitHex(compositeOver(scrim, under)) };
        if (fill.base) under = { hex: unitHex(compositeOver(fill.base, under)) };
        for (const end of fill.gradient ? [fill.gradient.from, fill.gradient.to] : [null]) {
          const top = end ? { hex: unitHex(compositeOver(end, under)) } : under;
          for (const k of [1, 2, 3] as const) worst = Math.min(worst, contrastOn(t.text[k], top));
        }
      }
    }
    return worst;
  };

  it('the blur look holds 4.5:1 for text.1, text.2 and text.3', () => {
    const spec = glassSpec({ t, blur: true }, 'tiles');
    expect(spec.kind).toBe('blur');
    expect(worstOn(spec.fill as Layered, true, spec.scrim)).toBeGreaterThanOrEqual(MIN - 0.02);
  });

  it('the fallback look holds 4.5:1 for text.1, text.2 and text.3', () => {
    const spec = glassSpec({ t, blur: false }, 'tiles');
    expect(spec.kind).toBe('fallback');
    expect(worstOn(spec.fill as Layered, false, spec.scrim)).toBeGreaterThanOrEqual(MIN - 0.02);
  });

  it('the ground scrim is the least that holds the line: any less and the faintest text fails, and a look that needs none draws none', () => {
    for (const blur of [true, false]) {
      const spec = glassSpec({ t, blur }, 'tiles');
      const alpha = spec.scrim.alpha ?? 0;
      expect(spec.scrim.hex).toBe(t.ground.hex);
      if (alpha > 0) expect(worstOn(spec.fill as Layered, blur, { hex: t.ground.hex, alpha: Math.max(0, alpha - 0.01) })).toBeLessThan(MIN);
    }
  });

  it.each([true, false])('the plain View a panel paints itself (glassLook, blur %s) holds the same line over the raw ink, scrim included', (blur) => {
    const look = glassLook({ t, blur }, 20) as unknown as { backgroundColor: string; experimental_backgroundImage: { colorStops: { color: string }[] }[] };
    const parse = (css: string) => { const [r, g, b, a] = css.replace(/rgba\(|\)/g, '').split(',').map(Number); return { hex: srgbToHex([r / 255, g / 255, b / 255]), alpha: a }; };
    const base = look.backgroundColor === 'transparent' ? { hex: t.ground.hex, alpha: 0 } : parse(look.backgroundColor);
    const ends = look.experimental_backgroundImage[0].colorStops.map((s) => parse(s.color));
    expect(ends).toHaveLength(2);
    let worst = Infinity;
    for (const p of palettes(theme)) {
      for (const hex of [p.p, p.s, p.a]) {
        const ink = { hex: shown(theme, unit(hex), FIELD_PEAK_ALPHA[theme], 0) };
        const under = { hex: srgbToHex(compositeOver(base, ink)) };
        for (const end of ends) {
          const bg = { hex: srgbToHex(compositeOver(end, under)) };
          for (const k of [1, 2, 3] as const) worst = Math.min(worst, contrastOn(t.text[k], bg));
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(MIN - 0.02);
  });
});
