// The v3 layers move as the prototype's do (docs/build-plan/prototype.html :79-81, :96, :166, :368, :695): one rise per opening, a
// fall after the store has let the sheet go, a pop, a pull on the handle, a toast in its place, and none of it under reduced motion.
import React from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { PGProvider } from '../../../design/pg/theme/PGProvider';
import { Toast } from '../../../design/pg/components/Toast';
import { LayerExitHost, LayerExitProvider } from '../../../design/pg/components/layers';
import { toastPlace } from '../../../navigation/v3/PebbleRoot';
import { ErasureDialog, Sheet, UiProvider } from '../primitives';

const act = (fn: () => unknown) => ReactTestRenderer.act(async () => { await fn(); });
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => { for (const r of mounted.splice(0)) await act(() => r.unmount()); });
const ui = (el: React.ReactNode) => <UiProvider theme="night" lang="he">{el}<LayerExitHost /></UiProvider>;
async function mount(el: React.ReactNode, wrap = ui) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(() => { r = ReactTestRenderer.create(wrap(el)); });
  mounted.push(r);
  return { r, again: (next: React.ReactNode) => act(() => r.update(wrap(next))) };
}
const layOut = (r: ReactTestRenderer.ReactTestRenderer) => act(() => r.root.findAll((n) => n.props.testID === 'sheet-body' && typeof n.type === 'string')[0].props.onLayout({ nativeEvent: { layout: { height: 240 } } }));
const leaving = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll((n) => n.props.testID === 'sheet-leaving' && typeof n.type === 'string');

describe('v3 layer motion', () => {
  let timing: jest.SpyInstance;
  // The first mount loads React Native's own modules, which takes seconds on a busy machine: it is not a test's time.
  beforeAll(async () => { await mount(<Sheet onClose={() => {}}><Text>a</Text></Sheet>); }, 60_000);
  beforeEach(() => { timing = jest.spyOn(Animated, 'timing'); });
  afterEach(() => timing.mockRestore());
  const durations = () => timing.mock.calls.map((c) => (c[1] as { duration: number }).duration).sort();

  it('a sheet rises in .38 s under a scrim that fades in .3 s, once: a re-render of the open sheet replays nothing (.still)', async () => {
    const sheet = (n: number) => <Sheet onClose={() => {}}><Text>{`שורה ${n}`}</Text></Sheet>;
    const { r, again } = await mount(sheet(1));
    await layOut(r);
    expect(durations()).toEqual([300, 380]);
    for (const c of timing.mock.calls) expect((c[1] as { useNativeDriver: boolean }).useNativeDriver).toBe(true);
    timing.mockClear();
    await again(sheet(2));
    expect(timing).not.toHaveBeenCalled();
  });

  // T-7 (phone, 30 Dec): a closed sheet's picture is a tree of its own, and putting it on the screen held the UI thread for 100 to 143 ms.
  // The fall's clock ran meanwhile, so its first drawn frame stood 95 % down. It starts once the picture has been drawn.
  describe.each([
    ['sheet', 'sheet-leaving', () => <Sheet onClose={() => {}}><Text>a</Text></Sheet>],
    ['dialog', 'dialog-leaving', () => <ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />],
  ] as const)('the way out of a %s', (_kind, id, layer) => {
    const shown = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
    async function closing() {
      const m = await mount(layer());
      timing.mockClear();
      let queued: ((t: number) => void)[] = [];
      const frames = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => { queued.push(cb); return queued.length; });
      await m.again(null);
      return { ...m, frame: () => act(() => { const now = queued; queued = []; now.forEach((cb) => cb(0)); }), done: () => frames.mockRestore() };
    }

    it('waits for the display to draw it, however long that takes, then the scrim and the layer go on one value in .24 s', async () => {
      const s = await closing();
      await act(() => new Promise<void>((ok) => { setTimeout(() => ok(), 150); })); // the UI thread is busy: no frame of the display
      expect(shown(s.r)).toHaveLength(1);
      expect(timing).not.toHaveBeenCalled();
      await s.frame();
      await s.frame();
      expect(timing).not.toHaveBeenCalled();
      await s.frame();
      s.done();
      expect(durations()).toEqual([240]);
    });

    it('dropped before it was drawn (a lock, a new layer): it never starts', async () => {
      const s = await closing();
      await s.again(<Text>x</Text>);
      await act(() => s.r.update(<UiProvider theme="night" lang="he"><LayerExitHost enabled={false} /></UiProvider>));
      await s.frame();
      await s.frame();
      await s.frame();
      s.done();
      expect(timing).not.toHaveBeenCalled();
    });
  });

  it('a sheet the store has let go still falls: its last words, untouchable and unread, in .24 s', async () => {
    const { r, again } = await mount(<Sheet onClose={() => {}}><Text>הסט הבא</Text></Sheet>);
    timing.mockClear();
    await again(null);
    expect(leaving(r)).toHaveLength(1);
    expect(leaving(r)[0].props).toMatchObject({ importantForAccessibility: 'no-hide-descendants' });
    expect(r.root.findAll((n) => n.props.testID === 'sheet-leaving-picture' && typeof n.type === 'string')[0].props.pointerEvents).toBe('none');
    await act(() => new Promise<void>((ok) => { setTimeout(() => ok(), 500); }));
    expect(durations()).toEqual([240]);
    expect(leaving(r)).toHaveLength(0);
  });

  it('a dialog goes the way it came, in .24 s, untouchable and unread', async () => {
    const { r, again } = await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />);
    timing.mockClear();
    await again(null);
    const gone = () => r.root.findAll((n) => n.props.testID === 'dialog-leaving' && typeof n.type === 'string');
    expect(gone()).toHaveLength(1);
    expect(gone()[0].props).toMatchObject({ importantForAccessibility: 'no-hide-descendants' });
    expect(r.root.findAll((n) => n.props.testID === 'dialog-leaving-picture' && typeof n.type === 'string')[0].props.pointerEvents).toBe('none');
    await act(() => new Promise<void>((ok) => { setTimeout(() => ok(), 500); }));
    expect(durations()).toEqual([240]);
    expect(gone()).toHaveLength(0);
  });

  it('a dialog closed on its way in goes from where it had come, not from full strength (UI-1170)', async () => {
    const { r, again } = await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />);
    const HALF_WAY = 0.4;
    await act(() => timing.mock.calls.forEach(([value]) => (value as Animated.Value).setValue(HALF_WAY)));
    await again(null);
    const going = r.root.findAll((n) => n.props.testID === 'dialog-leaving' && typeof n.type === 'string')[0];
    const at = going.findAll((n) => typeof n.type === 'string').map((n) => StyleSheet.flatten(n.props.style)?.opacity as unknown).filter((o) => o !== undefined)
      .map((o) => (typeof o === 'number' ? o : (o as { __getValue(): number }).__getValue()));
    expect(at.length).toBeGreaterThanOrEqual(2); // the scrim and the card
    expect(Math.max(...at)).toBeLessThanOrEqual(HALF_WAY);
    expect(Math.max(...at)).toBeGreaterThan(0);
  });

  it('a toast pops in .3 s and, when its time is up, leaves in .24 s and says so once', async () => {
    const onGone = jest.fn();
    const toast = (leaving: boolean) => <Toast text="נשמר" place={{ bottom: 166 }} leaving={leaving} onGone={onGone} />;
    const { again } = await mount(toast(false));
    expect(durations()).toEqual([300]);
    timing.mockClear();
    await again(toast(true));
    expect(durations()).toEqual([240]);
    await act(() => new Promise<void>((ok) => { setTimeout(() => ok(), 400); }));
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it('nothing falls when another layer took its place, when the host is off, or where no host is mounted', async () => {
    const one = await mount(<Sheet key="a" onClose={() => {}}><Text>a</Text></Sheet>);
    await one.again(<Sheet key="b" onClose={() => {}}><Text>b</Text></Sheet>);
    expect(leaving(one.r)).toHaveLength(0);
    const off = (el: React.ReactNode) => <UiProvider theme="night" lang="he">{el}<LayerExitHost enabled={false} /></UiProvider>;
    const two = await mount(<Sheet onClose={() => {}}><Text>a</Text></Sheet>, off);
    await two.again(null);
    expect(leaving(two.r)).toHaveLength(0);
  });

  it('a dialog pops in .3 s and its scrim fades in .3 s', async () => {
    await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />);
    expect(durations()).toEqual([300, 300]);
  });

  it('reduced motion: a sheet and a dialog are simply there, and simply gone', async () => {
    const still = (el: React.ReactNode) => <UiProvider theme="night" lang="he"><PGProvider theme="night" direction="rtl" reducedMotion><LayerExitProvider>{el}<LayerExitHost /></LayerExitProvider></PGProvider></UiProvider>;
    const { r, again } = await mount(<Sheet onClose={() => {}}><Text>a</Text></Sheet>, still);
    await again(null);
    expect(leaving(r)).toHaveLength(0);
    expect(timing).not.toHaveBeenCalled();
  });

  it('the toast stands where the prototype puts it on each screen (:695)', () => {
    expect(toastPlace('archive', false, false)).toEqual({ bottom: 166 });
    expect(toastPlace('session', false, false)).toEqual({ bottom: 236 });
    expect(toastPlace('genesis', false, false)).toEqual({ bottom: 236 });
    expect(toastPlace('playing', false, false)).toEqual({ top: 104 });
    expect(toastPlace('session', true, false)).toEqual({ top: 64 });
    expect(toastPlace('session', true, true)).toEqual({ top: 104 });
  });
});
