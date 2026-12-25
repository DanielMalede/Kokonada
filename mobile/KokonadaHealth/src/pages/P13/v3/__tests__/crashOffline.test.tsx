// UI-1111 (SC-crash-13): the crash screen draws the prototype's offline bar (.offl L86, L693, the entry wording "אין חיבור.
// כדי להמשיך צריך אינטרנט."), and the block under it moves down 52 (.isoff .ab L44). The screen is what the app shows when the
// app itself failed, so the connection is read straight from the native module through react-native alone, in a way that cannot
// throw: unknown (no module, a failed or odd answer) means no line.
import * as fs from 'fs';
import * as path from 'path';
import { DeviceEventEmitter, NativeModules, StyleSheet, Text } from 'react-native';
import { act, pressables, render, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { CrashScreen } from '../CrashScreen';
import { watchOnline } from '../crashOffline';
import { OFFLINE, PLAIN, blockTop, offlineTop } from '../plainMetrics';

const NM = NativeModules as Record<string, unknown>;
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
const FRAME = { width: 390, height: 844 };
const noop = () => undefined;
const find = (root: Node, id: string) => root.findAll((n) => n.props.testID === id)[0];
const style = (n: Node) => StyleSheet.flatten(n.props.style) as Record<string, number | string>;
const offs: Array<() => void> = [];
const watch = (tell: (online: boolean) => void) => { const off = watchOnline(tell); offs.push(off); return off; };
afterEach(() => { offs.splice(0).forEach((off) => off()); delete NM.KokonadaConnectivity; });

describe('watchOnline (react-native alone, never throws)', () => {
  it('with no module nothing is told', async () => {
    const seen: boolean[] = [];
    const off = watch((v) => seen.push(v));
    await settle();
    off();
    expect(seen).toEqual([]);
  });

  it('tells the state now, then each change, until it is let go', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const seen: boolean[] = [];
    const off = watch((v) => seen.push(v));
    await settle();
    DeviceEventEmitter.emit('connectivityChanged', { online: true });
    off();
    DeviceEventEmitter.emit('connectivityChanged', { online: false });
    expect(seen).toEqual([false, true]);
  });

  it('a change that came before the first answer wins; a rejection, a throw and a non-boolean tell nothing', async () => {
    let answer!: (v: unknown) => void;
    NM.KokonadaConnectivity = { isOnline: () => new Promise((r) => { answer = r; }) };
    const seen: boolean[] = [];
    watch((v) => seen.push(v));
    await settle();
    DeviceEventEmitter.emit('connectivityChanged', { online: true });
    answer(false);
    await settle();
    expect(seen).toEqual([true]);
    for (const isOnline of [async () => { throw new Error('x'); }, () => { throw new Error('y'); }, async () => 'yes', async () => null]) {
      NM.KokonadaConnectivity = { isOnline };
      expect(() => watch((v) => seen.push(v))).not.toThrow();
    }
    NM.KokonadaConnectivity = { isOnline: 7 }; // a module that is not what it should be
    expect(() => watch((v) => seen.push(v))).not.toThrow();
    await settle();
    expect(seen).toEqual([true]);
  });

  it('a listener that throws does not break the watcher', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const off = watch(() => { throw new Error('listener'); });
    await expect(settle()).resolves.toBeUndefined();
    expect(() => DeviceEventEmitter.emit('connectivityChanged', { online: true })).not.toThrow();
    off();
  });
});

describe('the crash screen offline', () => {
  const crash = (onReport?: () => void) => <CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} onReport={onReport} frame={FRAME} />;
  const barText = (root: Node) => root.findAllByType(Text).filter((n) => n.props.testID === 'crash-offline-text');

  it('no line while the connection is unknown (no module at all)', async () => {
    const r = await render(crash());
    await settle();
    expect(find(r.root, 'crash-offline')).toBeUndefined();
    expect(style(find(r.root, 'crash-block')).top).toBe(blockTop(FRAME.height));
  });

  it('no line while online, and the block stays where it was', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => true };
    const r = await render(crash());
    await settle();
    expect(find(r.root, 'crash-offline')).toBeUndefined();
    expect(style(find(r.root, 'crash-block')).top).toBe(blockTop(FRAME.height));
  });

  it('no line for an answer that is not a boolean', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => 'maybe' };
    const r = await render(crash());
    await settle();
    expect(find(r.root, 'crash-offline')).toBeUndefined();
  });

  it('offline: the line says what the prototype says, in both languages, and the block moves down 52', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const r = await render(crash());
    await settle();
    expect(find(r.root, 'crash-offline')).toBeDefined();
    expect(barText(r.root).map((n) => ([] as unknown[]).concat(n.props.children).join(''))).toEqual([t('banner.entryOffline', 'he')]);
    expect(t('banner.entryOffline', 'he')).toBe('אין חיבור. כדי להמשיך צריך אינטרנט.');
    expect(style(find(r.root, 'crash-block')).top).toBe(blockTop(FRAME.height, true));
    expect(blockTop(FRAME.height, true) - blockTop(FRAME.height)).toBe(OFFLINE.shift);
  });

  it('and in English', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const r = await render(<CrashScreen theme="night" lang="en" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    await settle();
    expect(barText(r.root).map((n) => ([] as unknown[]).concat(n.props.children).join(''))).toEqual([t('banner.entryOffline', 'en')]);
  });

  it('the bar has the prototype\'s measures: 46 from the top, 16 in from each side, radius 16, 9 and 14 of padding, 12 type', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const r = await render(crash());
    await settle();
    expect(style(find(r.root, 'crash-offline'))).toMatchObject({
      position: 'absolute', top: offlineTop(FRAME.height), left: OFFLINE.inset, right: OFFLINE.inset, borderRadius: OFFLINE.radius,
      paddingVertical: OFFLINE.padY, paddingHorizontal: OFFLINE.padX, gap: OFFLINE.between,
    });
    expect(OFFLINE).toMatchObject({ top: 46, inset: 16, radius: 16, padY: 9, padX: 14, between: 8, shift: 52, text: 12 });
    expect(style(barText(r.root)[0])).toMatchObject({ fontSize: OFFLINE.text });
    expect(find(r.root, 'crash-offline').props.accessibilityLiveRegion).toBe('polite');
  });

  it('comes and goes with the connection, and the block follows', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => true };
    const r = await render(crash());
    await settle();
    await act(() => { DeviceEventEmitter.emit('connectivityChanged', { online: false }); });
    expect(find(r.root, 'crash-offline')).toBeDefined();
    expect(style(find(r.root, 'crash-block')).top).toBe(blockTop(FRAME.height, true));
    await act(() => { DeviceEventEmitter.emit('connectivityChanged', { online: true }); });
    expect(find(r.root, 'crash-offline')).toBeUndefined();
    expect(style(find(r.root, 'crash-block')).top).toBe(blockTop(FRAME.height));
  });

  it('the buttons work from the first frame, offline too', async () => {
    NM.KokonadaConnectivity = { isOnline: async () => false };
    const onReport = jest.fn();
    const reopen = jest.fn();
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={reopen} onReport={onReport} frame={FRAME} />);
    await settle();
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-report')!.props.onPress());
    await act(() => pressables(r.root).find((p) => p.props.testID === 'crash-reopen')!.props.onPress());
    expect(onReport).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it('the connection reader and the screen import nothing but react-native, tokens and their own plain files', () => {
    for (const file of ['crashOffline.ts', 'CrashScreen.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
      const from = src.split('\n').filter((l) => /^\s*import\b.*\bfrom\b/.test(l)).map((l) => /from '([^']+)'/.exec(l)?.[1] ?? '');
      for (const m of from) expect(m === 'react' || m === 'react-native' || m.startsWith('./') || /design\/pg\/(tokens|color)\//.test(m) || /design\/v2\/typeface\//.test(m) || /app\/theme\/pebble$/.test(m) || /i18n\/v3\/t$/.test(m)).toBe(true);
      expect(src).not.toMatch(/native\/connectivity|nativeModule/);
    }
  });
});
