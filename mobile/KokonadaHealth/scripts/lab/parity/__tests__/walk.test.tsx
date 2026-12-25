// The walk itself against a stateful driver: orders in, reports out, the app never mounted while it runs and back when it ends.
import React from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { render, act, texts, byTestId } from '../../../../src/app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../src/i18n/v3/t';
import { CONTROL, driverIsThere, pcControl, type Command, type Control, type Report } from '../control';
import { withParityWalk, PARITY_WALK_MENU_ITEM } from '../devRoot';
import { ParityWalk } from '../ParityWalk';
import { installTextScale, scaledSp, scaleTextProps, setTextScale } from '../textScale';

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

// Still: with motion on, the ink asks for a new frame every few milliseconds, and act() waits for ever on a slow machine.
const look = { theme: 'night' as const, lang: 'he' as const, fontScale: 1, reducedMotion: true };

/** The PC's side: hands out what it was given, one at a time, and keeps what came back. */
class Driver implements Control {
  reports: Report[] = [];
  private seq = 0;
  private waiting: ((c: Command | null) => void) | null = null;
  next() { return new Promise<Command | null>((r) => { this.waiting = r; }); }
  async report(r: Report) { this.reports.push(r); }
  async give(c: Record<string, unknown> | null) {
    await until(() => this.waiting !== null, () => `the ask for order ${this.seq + 1}`);
    const w = this.waiting!; this.waiting = null; this.seq += 1;
    await act(() => w(c === null ? null : ({ seq: this.seq, ...c } as Command)));
  }
  async done(n: number) { await until(() => this.reports.length >= n, () => `report ${n} (after ${JSON.stringify(this.reports)})`); return this.reports[n - 1]; }
}
const tick = () => act(() => new Promise((r) => { setTimeout(r, 5); }));
async function until(ok: () => boolean, what: () => string = () => 'it') {
  for (const end = performance.now() + 20_000; performance.now() < end; await tick()) if (ok()) return;
  throw new Error(`${what()} never came`);
}

jest.setTimeout(120_000); // six stages of the real root in one test
const RealDate = Date;
afterEach(() => { expect(globalThis.Date).toBe(RealDate); });

it('shows what the driver asks for, says what to press, films a move, and gives the clock back when it leaves', async () => {
  const d = new Driver();
  const left = jest.fn();
  const r = await render(<ParityWalk control={d} onLeave={left} />);
  await d.give({ cmd: 'show', id: 'you', settleMs: 0, ...look });
  expect(await d.done(1)).toMatchObject({ id: 'you', ok: true, press: [] });
  expect(texts(r.root)).toContain(t('you.about', 'he'));

  await d.give({ cmd: 'show', id: 'archive-week', settleMs: 0, ...look, lang: 'en' });
  expect(await d.done(2)).toMatchObject({ ok: true, press: [`text:${t('archive.tab.week', 'en')}`] });

  await d.give({ cmd: 'show', id: 'vault', settleMs: 0, then: 'dialog-pop', ...look });
  await d.done(3);
  expect(r.root.findAllByProps({ testID: 'parity-clapper' })).toHaveLength(0);
  await d.give({ cmd: 'fire' });
  expect(await d.done(4)).toMatchObject({ id: 'dialog-pop', ok: true });
  expect(texts(r.root)).toContain(t('del.title', 'he'));
  expect(r.root.findAllByProps({ testID: 'parity-clapper' }).length).toBeGreaterThan(0);

  await d.give({ cmd: 'show', id: 'no-such-state', settleMs: 0, ...look });
  expect(await d.done(5)).toMatchObject({ ok: false, error: 'no state "no-such-state"' });
  await d.give({ cmd: 'leave' });
  await until(() => left.mock.calls.length > 0);
  await act(() => r.unmount());
});

it('with a driver the app is never mounted; when it goes, the app is', async () => {
  const mounted = jest.fn();
  const App = () => { mounted(); return <Text>the app</Text>; };
  const menu: Record<string, () => void> = {};
  const d = new Driver();
  const Root = withParityWalk(App, { addMenuItem: (k, f) => { menu[k] = f; } }, { there: async () => true, control: () => d });
  const r = await render(<Root />);
  await d.give({ cmd: 'show', id: 'about', settleMs: 0, ...look });
  await d.done(1);
  expect(mounted).not.toHaveBeenCalled();
  await d.give(null);
  await until(() => mounted.mock.calls.length > 0);
  expect(texts(r.root)).toContain('the app');
  await act(() => menu[PARITY_WALK_MENU_ITEM]());
  await until(() => byTestId(r.root, 'x').length === 0 && !texts(r.root).includes('the app'));
  await act(() => r.unmount());
});

it('without a driver the app mounts and nothing of the walk does', async () => {
  const App = () => <Text>the app</Text>;
  const Root = withParityWalk(App, { addMenuItem: () => undefined }, { there: async () => false, control: () => { throw new Error('asked'); } });
  const r = await render(<Root />);
  await until(() => texts(r.root).includes('the app'));
});

it('asks only this phone\'s own loopback, and takes silence or a refusal for "no driver"', async () => {
  expect(CONTROL).toBe('http://127.0.0.1:8099');
  expect(await driverIsThere((async () => { throw new Error('refused'); }) as unknown as typeof fetch)).toBe(false);
  expect(await driverIsThere((() => new Promise(() => undefined)) as unknown as typeof fetch, 5)).toBe(false);
  expect(await driverIsThere((async () => ({ ok: true })) as unknown as typeof fetch)).toBe(true);
  expect(await pcControl((async () => ({ ok: false })) as unknown as typeof fetch).next(0)).toBeNull();
  expect(await pcControl((() => new Promise(() => undefined)) as unknown as typeof fetch, 5).next(0)).toBeNull();
});

it('large text follows Android\'s own tables, keeps a text\'s cap, and leaves everything else alone', () => {
  expect(scaledSp(14, 2)).toBe(26);
  expect(scaledSp(30, 1.3)).toBe(30);
  expect(scaledSp(13, 1.3)).toBeCloseTo(17.2);
  const props = { style: [{ fontSize: 14 }, { lineHeight: 20 }] };
  expect(scaleTextProps(props, 1)).toBe(props);
  expect(scaleTextProps(props, 2).style).toEqual({ fontSize: 26, lineHeight: 34 });
  expect(StyleSheet.flatten(scaleTextProps({ style: { fontSize: 20 }, maxFontSizeMultiplier: 1.2 }, 2).style)).toEqual({ fontSize: 24 });
  expect(scaleTextProps({ style: { fontSize: 14 }, allowFontScaling: false }, 2).style).toEqual({ fontSize: 14 });
  const seen: unknown[] = [];
  const jsx = (type: unknown, p: unknown) => { seen.push([type, p]); };
  const rt: Record<string, unknown> = { jsx };
  const undo = installTextScale([rt]);
  setTextScale(2);
  const call = rt.jsx as (type: unknown, p: unknown) => void;
  call(Text, { style: { fontSize: 14 } }); call(TextInput, { style: { fontSize: 14 } }); call('View', { style: { fontSize: 14 } });
  undo();
  expect(seen.map((s) => ((s as [unknown, { style: { fontSize: number } }])[1]).style.fontSize)).toEqual([26, 26, 14]);
  expect(rt.jsx).toBe(jsx);
});
