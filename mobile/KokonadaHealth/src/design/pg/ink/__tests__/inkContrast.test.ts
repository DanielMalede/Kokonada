// Text on the ink stays readable (T-10) because of the quiet zones, not because the whole field is capped: the field is drawn
// as bright as the prototype draws it, and the top and bottom bands, where text sits on the raw ink, are dimmed toward the
// ground by as much as the faintest text needs. Checked under each text box: the reference field is sampled over the title
// box and the footer box of the 390 by 844 frame, for every palette the ink can wear, both themes.
import { contrastOn, hexToRgb255 } from '../../color/colour';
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
// y 200 at the top and from y 620 to the edge at the bottom, and ramps to nothing by 30% and by 66% of the height.
describe('the drawn quiet profile (qaAt)', () => {
  const qa = 0.5;
  it('holds the full strength across both text boxes, edge to edge', () => {
    for (let y = 0; y <= 200; y += 5) expect(qaAt(y, H, qa)).toBe(qa);
    for (let y = 620; y <= H; y += 5) expect(qaAt(y, H, qa)).toBe(qa);
  });
  it('is gone by 30% from the top and by 66%, and nothing dims the middle', () => {
    expect(qaAt(H * 0.3, H, qa)).toBe(0);
    expect(qaAt(H * 0.66, H, qa)).toBe(0);
    for (let y = H * 0.3; y <= H * 0.66; y += 5) expect(qaAt(y, H, qa)).toBe(0);
  });
  it('ramps down linearly between the hold and the end, and back up at the bottom', () => {
    const topEnd = H * 0.3;
    expect(qaAt((200 + topEnd) / 2, H, qa)).toBeCloseTo(qa / 2, 8);
    const botStart = H * 0.66;
    expect(qaAt((botStart + 620) / 2, H, qa)).toBeCloseTo(qa / 2, 8);
    let prev = qa;
    for (let y = 200; y <= topEnd; y += 1) { const v = qaAt(y, H, qa); expect(v).toBeLessThanOrEqual(prev + 1e-12); prev = v; }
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
