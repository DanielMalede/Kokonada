// UI-719: the words that stand on the bare field or on the pebble itself, between the quiet bands, with no glass behind them (the
// prototype draws them so): the word in the pebble and its count, the words round the rim, the genesis lines, the body lines. Each
// is read over the brightest the canvas can put behind it, for every mood and body word.
//
// By day every one of them holds 4.5:1. At night the coloured ones do not, and what would make them hold is seen (the field
// darkened by up to half behind them, or another ink on the pebble), so it waits for a decision: those cases are written here with
// the number they stand at. A number that falls fails, and so does one that comes to hold, so that its line moves up.
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette, type Theme } from '../../color/mood';
import { pebbleInk } from '../../components/pebbleInk';
import { placementFor } from '../../surface/screens';
import { PEBBLE } from '../../tokens/pebble.generated';
import { onBody, onField, onLens, reads, type Scene } from './__fixtures__/underText';

const TEXT = 4.5;
/** The word in the pebble is 32 sp: large text. */
const LARGE = 3;
const WORD_SUB = 0.92; // boardWords.ts WORD_SUB_OPACITY, on the count line

const range = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
const PHASES = range(0, 1, 30);
const BODY = BODY_WORDS.map((w) => w as string);
const paletteOf = (id: string, theme: Theme): Palette => {
  if (id === 'clear') return neutralPalette(theme);
  const anchor = MOOD_ANCHORS.find((a) => a.id === id);
  return anchor ? moodPalette(anchor.valence, anchor.arousal, 1, theme) : bodyPalette(id as (typeof BODY_WORDS)[number], theme);
};
const COLOURED = [...MOOD_ANCHORS.map((a) => a.id), ...BODY];

type Worst = { at: string; ratio: number };
type Case = (theme: Theme, id: string) => number;
const worstOf = (theme: Theme, ids: readonly string[], of: Case): Worst => ids.map((id) => ({ at: id, ratio: of(theme, id) })).reduce((a, b) => (b.ratio < a.ratio ? b : a));

const sceneOf = (screen: 'session' | 'genesis' | 'body', theme: Theme, id: string, more: Partial<Scene> = {}): Scene => {
  const p = placementFor(screen, 390, 844);
  return { theme, palette: paletteOf(id, theme), pebbleR: p.r, ink: p.opacity, mk: id === 'clear' ? 0 : 1, ...more };
};
/** Text of the theme's tone on the field, `from`..`to` dp from the pebble's centre. */
const bare = (screen: 'session' | 'genesis' | 'body', tone: 1 | 2, from: number, to: number, more: Partial<Scene> = {}): Case => (theme, id) => {
  const s = sceneOf(screen, theme, id, more);
  const text = PEBBLE.themes[theme].text[tone];
  return Math.min(...range(from, to, 10).flatMap((r) => PHASES.map((f) => reads(text, onField(s, r, f)))));
};
/** The words inside the coloured pebble, in the pebble's own ink; the box is in radii from its centre. */
const inPebble = (halfWidth: number, top: number, bottom: number, opacity = 1): Case => (theme, id) => {
  const s = sceneOf('session', theme, id);
  const ink = { hex: pebbleInk(s.palette, theme === 'day', true) as string };
  return Math.min(...range(-halfWidth, halfWidth, 16).flatMap((x) => range(top, bottom, 6).flatMap((y) => [0, 0.33, 0.66].map((f) => reads(ink, onBody(s, x, y, f), opacity)))));
};
/** "Touch here" on the clear lens. */
const onClear = (halfWidth: number, half: number): Case => (theme, id) => {
  const s = sceneOf('session', theme, id);
  const text = PEBBLE.themes[theme].text[2];
  return Math.min(...range(-halfWidth, halfWidth, 16).flatMap((x) => range(-half, half, 6).flatMap((y) => PHASES.map((f) => reads(text, onLens(s, x, y, f))))));
};

const CASES = {
  'the word in the pebble': { of: inPebble(0.4, -0.22, 0.08), ids: COLOURED, least: LARGE },
  'the word in the pebble at 200% text': { of: inPebble(0.8, -0.3, 0.12), ids: COLOURED, least: LARGE },
  'the count under it': { of: inPebble(0.4, 0.1, 0.24, WORD_SUB), ids: COLOURED, least: TEXT },
  'the count at 200% text': { of: inPebble(0.8, 0.12, 0.36, WORD_SUB), ids: COLOURED, least: TEXT },
  'the rim words': { of: bare('session', 2, 140, 200), ids: COLOURED, least: TEXT },
  'the rim words under a bloom': { of: bare('session', 2, 140, 200, { blooms: 1 }), ids: COLOURED, least: TEXT },
  'the rim words under three blooms': { of: bare('session', 2, 140, 200, { blooms: 3 }), ids: COLOURED, least: TEXT },
  'the genesis line, the halo at its swell and a bloom over it': { of: bare('genesis', 1, 160, 300, { glow: 1.8, blooms: 1 }), ids: COLOURED, least: TEXT },
  'the line under it when it failed or is ready': { of: bare('genesis', 2, 160, 300), ids: COLOURED, least: TEXT },
  'the body sentence': { of: bare('body', 1, 70, 360), ids: BODY, least: TEXT },
  'the body lines': { of: bare('body', 2, 70, 360), ids: BODY, least: TEXT },
} as const;
type Name = keyof typeof CASES;

/** What does not hold yet, and the least it stands at today (rounded down). */
const OPEN: Readonly<Record<Theme, Partial<Record<Name, number>>>> = {
  day: { 'the rim words under three blooms': 4.2 },
  night: {
    'the word in the pebble': 1.33,
    'the word in the pebble at 200% text': 1.28,
    'the count under it': 1.93,
    'the count at 200% text': 1.97,
    'the rim words': 1.75,
    'the rim words under a bloom': 1.41,
    'the rim words under three blooms': 1,
    'the genesis line, the halo at its swell and a bloom over it': 1.35,
    'the line under it when it failed or is ready': 1.78,
    'the body sentence': 3.13,
    'the body lines': 2.68,
  },
};

describe.each(['day', 'night'] as Theme[])('%s: the words with no glass behind them', (theme) => {
  const names = Object.keys(CASES) as Name[];
  const open = OPEN[theme];
  it.each(names.filter((n) => open[n] === undefined))('%s holds its line over the brightest ink, in every mood', (name) => {
    const { of, ids, least } = CASES[name];
    const w = worstOf(theme, ids, of);
    expect({ at: w.at, holds: w.ratio >= least ? least : w.ratio }).toEqual({ at: w.at, holds: least });
  });
  it.each(names.filter((n) => open[n] !== undefined))('UI-719 open, %s: under its line, and no worse than it stands today', (name) => {
    const { of, ids, least } = CASES[name];
    const { ratio } = worstOf(theme, ids, of);
    expect(ratio).toBeGreaterThanOrEqual(open[name] as number);
    expect(ratio).toBeLessThan(least);
  });

  it.each([['the rim words', bare('session', 2, 140, 200)], ['the genesis line', bare('genesis', 1, 160, 300)], ['the line under it', bare('genesis', 2, 160, 300)], ['the body lines', bare('body', 2, 70, 360)], ['"touch here" on the clear lens', onClear(0.4, 0.1)], ['and at 200% text', onClear(0.7, 0.25)]] as [string, Case][])('before any colour: %s holds 4.5:1', (_name, of) => {
    expect(of(theme, 'clear')).toBeGreaterThanOrEqual(TEXT);
  });
});
