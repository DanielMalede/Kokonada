// Every state of the parity walk mounts through the real v3 root with no error and says what its row says, in both languages.
import React from 'react';
import { Text } from 'react-native';
import { render, act, texts, byTestId, pressables, type Node } from '../../../../src/app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../src/i18n/v3/t';
import { installClock, PROTOTYPE_NOW } from '../clock';
import { MOVES, SHOW, STATES, MOTIONS, worldFor } from '../states';
import { Stage } from '../Stage';
import type { World } from '../world';

// On the phone the window tells its edges; here nothing does.
jest.mock('react-native-safe-area-context', () => {
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  const insets = { top: 24, left: 0, right: 0, bottom: 24 };
  return {
    initialWindowMetrics: { frame, insets },
    SafeAreaProvider: ({ children }: { children: unknown }) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
  };
});

jest.setTimeout(60_000); // the first state loads the whole app on its way
const LANGS = ['he', 'en'] as const;
let worlds: World[] = [];
let uninstall = () => {};
let errors: string[] = [];
beforeAll(() => { uninstall = installClock(); });
afterAll(() => uninstall());
beforeEach(() => {
  errors = [];
  jest.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.map(String).join(' ').slice(0, 300)); });
});
afterEach(() => { worlds.forEach((w) => w.dispose()); worlds = []; jest.restoreAllMocks(); });

const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => { setTimeout(r, 0); }); });
/** The fixed parts of a sentence: what is between its variables. */
const parts = (key: StrKey, lang: 'he' | 'en') => t(key, lang).split(/\{\w+\}/).map((p) => p.trim()).filter((p) => p.length > 1);
const says = (seen: string, row: { text: string[] }, lang: 'he' | 'en') => {
  for (const keys of row.text) {
    const lines = keys.split('|').map((k) => parts(k as StrKey, lang).map((p) => p.replace(/\s+/g, ' ')));
    if (!lines.some((l) => l.every((p) => seen.includes(p)))) expect(seen).toContain(lines[0].join(' … '));
  }
};
const press = async (root: Node, what: string, lang: 'he' | 'en') => {
  const label = what.startsWith('@') ? t(what.slice(1) as StrKey, lang) : null;
  const [b] = label === null ? byTestId(root, what) : pressables(root).filter((p) => p.props.accessibilityLabel === label || p.findAllByType(Text).some((n) => n.props.children === label));
  if (!b) throw new Error(`nothing to press for ${what}`);
  await act(() => b.props.onPress?.());
};

async function show(id: string, lang: 'he' | 'en') {
  const look = { theme: 'night' as const, lang };
  const w = await worldFor(id, look);
  worlds.push(w);
  // Still: with motion on, the ink asks for a new frame every few milliseconds, and act() waits for ever on a slow machine.
  const r = await render(<Stage world={w} theme="night" lang={lang} fontScale={1} reducedMotion />);
  await settle();
  for (const p of STATES.find((s) => s.id === id)!.press ?? []) await press(r.root, p, lang);
  await settle();
  return { w, r };
}

it('the table and the app hold the same states, each named once', () => {
  const ids = STATES.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.slice().sort()).toEqual(Object.keys(SHOW).sort());
  for (const m of MOTIONS) for (const id of [m.from, m.to]) if (id !== undefined) expect(ids).toContain(id);
});

describe.each(LANGS)('every state, %s', (lang) => {
  it.each(STATES.map((s) => [s.id, s] as const))('%s', async (id, row) => {
    const { r } = await show(id, lang);
    const seen = texts(r.root).replace(/\s+/g, ' ');
    says(seen, row, lang);
    expect(errors).toEqual([]);
  });
});

it.each(MOTIONS.filter((m) => m.kind !== 'press').map((m) => [m.id, m] as const))('the move %s goes from its first state to its second in the same root', async (id, m) => {
  const { w, r } = await show(m.from, 'he');
  await act(() => MOVES[id](w));
  await settle();
  const seen = texts(r.root).replace(/\s+/g, ' ');
  says(seen, STATES.find((s) => s.id === m.to)!, 'he');
  expect(errors).toEqual([]);
});
it('a press motion names something the state has', async () => {
  for (const m of MOTIONS.filter((x) => x.kind === 'press')) {
    const { r } = await show(m.from, 'he');
    const label = t(m.press!.slice(1) as StrKey, 'he');
    expect(pressables(r.root).some((p) => p.props.accessibilityLabel === label || p.findAllByType(Text).some((n) => n.props.children === label))).toBe(true);
  }
});

it('the clock is the prototype\'s: 14:20 on Thursday, 10 December, and dates given still parse', () => {
  expect(Math.abs(Date.now() - PROTOTYPE_NOW)).toBeLessThan(10 * 60_000);
  expect([new Date().getFullYear(), new Date().getMonth(), new Date().getDate(), new Date().getDay()]).toEqual([2026, 11, 10, 4]);
  expect(new Date(0).toISOString()).toBe('1970-01-01T00:00:00.000Z');
  expect(new Date()).toBeInstanceOf(Date);
});
